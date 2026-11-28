import assert from "node:assert/strict"
import { after, before, test } from "node:test"
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3"
import { PrismaClient } from "../src/generated/prisma/client"
import { analyzeCsv } from "../src/lib/csv"
import { defaultExpenseFilters, expenseSearchParams, parseExpenseQuery, restoreExpenseFilters } from "../src/lib/expense-filters"

// All API requests below use this isolated in-memory database, never DATABASE_URL.
const client = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: "file::memory:" }) })
const cache = globalThis as unknown as { prisma?: PrismaClient }
const previousClient = cache.prisma
let getExpense: (request: Request, context: { params: Promise<{ id: string }> }) => Promise<Response>
let listExpenses: (request: Request) => Promise<Response>
let exportExpenses: (request: Request) => Promise<Response>
let createExpense: (request: Request) => Promise<Response>
const fixtures = Array.from({ length: 630 }, (_, index) => ({
  id: index + 1,
  date: new Date(2026, 9, index % 28 + 1, 12),
  description: `${index % 2 === 0 ? "Lunch, special" : "TRAIN"} ${String(index).padStart(4, "0")}`,
  amount: (index % 5 === 0 ? -1 : 1) * (index % 23 + 1),
  categoryId: index % 3 + 1,
}))
fixtures.push(
  { id: 631, date: new Date(2026, 9, 31, 23, 59, 59, 999), description: "Month-end zero", amount: 0, categoryId: 1 },
  { id: 632, date: new Date(2026, 10, 1), description: "Next month", amount: 99, categoryId: 2 },
)

before(async () => {
  cache.prisma = client
  await client.$executeRawUnsafe("CREATE TABLE Category (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, color TEXT NOT NULL, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL)")
  await client.$executeRawUnsafe("CREATE TABLE Expense (id INTEGER PRIMARY KEY AUTOINCREMENT, date DATETIME NOT NULL, description TEXT NOT NULL, amount REAL NOT NULL, categoryId INTEGER NOT NULL REFERENCES Category(id), subscriptionId INTEGER, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL)")
  await client.category.createMany({ data: [1, 2, 3].map((id) => ({ id, name: `Category ${id}`, color: "#0d9488" })) })
  await client.expense.createMany({ data: fixtures })
  getExpense = (await import("../src/app/api/expenses/[id]/route")).GET
  const routes = await import("../src/app/api/expenses/route")
  listExpenses = routes.GET
  createExpense = routes.POST
  exportExpenses = (await import("../src/app/api/expenses/export/route")).GET
})

after(async () => {
  cache.prisma = previousClient
  await client.$disconnect()
})

function request(query: string) { return new Request(`http://localhost/api/expenses?${query}`) }

test("current-month defaults and corrupted session data are safe", () => {
  const now = new Date(2026, 9, 8)
  for (const raw of [null, "{broken", "null", "[]", "42"]) {
    assert.deepEqual(restoreExpenseFilters(raw, new URLSearchParams(), now), defaultExpenseFilters(now))
  }
  const restored = restoreExpenseFilters(JSON.stringify({ year: "no", month: "15", selectedCategoryIds: ["2", "2", false, "oops"], search: {}, minAmount: "Infinity", maxAmount: "-4", startDate: "2026-02-30", sortBy: "id" }), new URLSearchParams(), now)
  assert.equal(restored.year, "2026")
  assert.equal(restored.month, "10")
  assert.deepEqual(restored.selectedCategoryIds, ["2"])
  assert.equal(restored.search, "")
  assert.equal(restored.minAmount, "")
  assert.equal(restored.maxAmount, "-4")
  assert.equal(restored.startDate, "")
  assert.equal(restored.sortBy, "date")
})

test("dashboard links override saved filters and all-time views round-trip", () => {
  const saved = JSON.stringify({ ...defaultExpenseFilters(), year: "2025", month: "1", search: "old search", selectedCategoryIds: ["3"], minAmount: "999" })
  const linked = restoreExpenseFilters(saved, new URLSearchParams("year=2026&month=10&categoryId=2"))
  assert.equal(linked.year, "2026")
  assert.equal(linked.month, "10")
  assert.deepEqual(linked.selectedCategoryIds, ["2"])
  assert.equal(linked.search, "")
  assert.equal(linked.minAmount, "")
  const allTime = restoreExpenseFilters(saved, new URLSearchParams("year=&month=0&categoryIds=1,3&sortBy=amount&sortOrder=asc"))
  assert.equal(allTime.year, "")
  assert.equal(allTime.month, "0")
  assert.deepEqual(allTime.selectedCategoryIds, ["1", "3"])
  assert.deepEqual(restoreExpenseFilters(JSON.stringify(allTime)), allTime)
  const dates = restoreExpenseFilters(saved, new URLSearchParams("startDate=2026-10-01&endDate=2026-10-31"))
  assert.equal(dates.year, "")
  assert.equal(dates.month, "0")
})

test("query serialization preserves signed bounds, multi-category filters, dates, and sorting", () => {
  const filters = { ...defaultExpenseFilters(), year: "", month: "0", search: " LUNCH ", selectedCategoryIds: ["3", "1"], minAmount: "-20", maxAmount: "0", startDate: "2026-10-10", endDate: "2026-10-20", sortBy: "amount" as const, sortOrder: "asc" as const }
  const params = expenseSearchParams(filters)
  assert.equal(params.get("categoryIds"), "1,3")
  const parsed = parseExpenseQuery(params)
  assert.deepEqual(parsed.where.description, { contains: "LUNCH" })
  assert.deepEqual(parsed.where.categoryId, { in: [1, 3] })
  assert.deepEqual(parsed.where.amount, { gte: -20, lte: 0 })
  assert.deepEqual(parsed.where.date, { gte: new Date(2026, 9, 10), lt: new Date(2026, 9, 21) })
  assert.deepEqual(parsed.orderBy, [{ amount: "asc" }, { id: "asc" }])
})

test("server pagination reaches every match beyond 500 with stable ordering and full totals", async () => {
  const october = fixtures.filter((expense) => expense.date.getMonth() === 9)
  const ids: number[] = []
  for (let page = 1; page <= 13; page++) {
    const response = await listExpenses(request(`year=2026&month=10&limit=50&page=${page}`))
    assert.equal(response.status, 200)
    const data = await response.json()
    assert.equal(data.total, 631)
    assert.equal(data.totalAmount, october.reduce((sum, expense) => sum + expense.amount, 0))
    assert.equal(data.totalPages, 13)
    assert.equal(data.expenses.length, page === 13 ? 31 : 50)
    ids.push(...data.expenses.map((expense: { id: number }) => expense.id))
  }
  const expected = [...october].sort((a, b) => b.date.getTime() - a.date.getTime() || b.id - a.id).map((expense) => expense.id)
  assert.deepEqual(ids, expected)
  assert.equal(new Set(ids).size, 631)
})

test("SQLite search, signed amounts, multiple categories, dates and export return the same matches", async () => {
  const query = "search=LUNCH&categoryIds=1,3&minAmount=-20&maxAmount=-5&startDate=2026-10-10&endDate=2026-10-20&sortBy=amount&sortOrder=asc"
  const expected = fixtures.filter((expense) => expense.description.toLowerCase().includes("lunch") && [1, 3].includes(expense.categoryId) && expense.amount >= -20 && expense.amount <= -5 && expense.date >= new Date(2026, 9, 10) && expense.date < new Date(2026, 9, 21)).sort((a, b) => a.amount - b.amount || a.id - b.id)
  assert.ok(expected.length > 1)
  const response = await listExpenses(request(`${query}&limit=1&page=1`))
  assert.equal(response.status, 200)
  const data = await response.json()
  assert.equal(data.total, expected.length)
  assert.equal(data.totalAmount, expected.reduce((sum, expense) => sum + expense.amount, 0))
  assert.deepEqual(data.expenses.map((expense: { id: number }) => expense.id), [expected[0].id])
  const exported = await exportExpenses(request(`${query}&limit=1&page=2`))
  assert.equal(exported.status, 200)
  const csv = analyzeCsv(await exported.text())
  assert.deepEqual(csv.invalidRows, [])
  assert.deepEqual(csv.rows.map((row) => row.description), expected.map((expense) => expense.description))
  assert.equal(csv.rows.reduce((sum, row) => sum + row.amount, 0), data.totalAmount)
})

test("export includes more than 500 matches, zero values, and the entire final day", async () => {
  const response = await exportExpenses(request("year=2026&month=10&startDate=2026-10-01&endDate=2026-10-31"))
  assert.equal(response.status, 200)
  assert.match(response.headers.get("Content-Disposition") ?? "", /expenses-2026-10\.csv/)
  const csv = await response.text()
  assert.equal(csv.split("\n").length - 1, 631)
  assert.ok(csv.includes("Month-end zero"))
  assert.ok(!csv.includes("Next month"))
})

test("all supported server sorts order the complete matching set", async () => {
  for (const sortBy of ["date", "amount", "description"] as const) {
    for (const sortOrder of ["asc", "desc"] as const) {
      const direction = sortOrder === "asc" ? 1 : -1
      const expected = [...fixtures].sort((a, b) => {
        const left = sortBy === "date" ? a.date.getTime() : a[sortBy]
        const right = sortBy === "date" ? b.date.getTime() : b[sortBy]
        return direction * ((left < right ? -1 : left > right ? 1 : 0) || a.id - b.id)
      })
      const response = await listExpenses(request(`sortBy=${sortBy}&sortOrder=${sortOrder}&limit=25&page=2`))
      assert.equal(response.status, 200)
      const data = await response.json()
      assert.deepEqual(data.expenses.map((expense: { id: number }) => expense.id), expected.slice(25, 50).map((expense) => expense.id))
    }
  }
})

test("empty results have zero totals and a valid header-only export", async () => {
  const response = await listExpenses(request("search=no-matching-description"))
  const data = await response.json()
  assert.equal(response.status, 200)
  assert.deepEqual(data.expenses, [])
  assert.equal(data.total, 0)
  assert.equal(data.totalAmount, 0)
  assert.equal(data.totalPages, 1)
  const exported = await exportExpenses(request("search=no-matching-description"))
  assert.equal(exported.status, 200)
  assert.equal(await exported.text(), "Date,Description,Category,Amount")
})

test("both endpoints reject invalid filters with the same precise 400 response", async () => {
  const invalid = [
    ["year=2026junk", "year"], ["year=2026&month=13", "month"], ["month=10", "year"],
    ["categoryIds=1,nope", "categoryId"], ["categoryIds=1,", "categoryId"], ["categoryId=0", "categoryId"],
    ["minAmount=NaN", "minAmount"], ["maxAmount=Infinity", "maxAmount"], ["minAmount=5&maxAmount=-5", "minAmount"],
    ["startDate=2026-02-30", "startDate"], ["endDate=tomorrow", "endDate"], ["startDate=2026-10-20&endDate=2026-10-01", "startDate"],
    ["sortBy=category", "sortBy"], ["sortOrder=down", "sortOrder"],
  ]
  for (const [query, field] of invalid) {
    const listed = await listExpenses(request(query))
    const exported = await exportExpenses(request(query))
    assert.equal(listed.status, 400, query)
    assert.equal(exported.status, 400, query)
    const error = await listed.json()
    assert.ok(error.error.includes(field), query)
    assert.deepEqual(await exported.json(), error)
  }
})

test("invalid pagination never silently truncates or coerces a page number", async () => {
  for (const query of ["page=0", "page=1.5", "page=2nope", "limit=0", "limit=501", "limit=50junk", "page=2147483647&limit=500"]) {
    const response = await listExpenses(request(query))
    assert.equal(response.status, 400, query)
  }
})

test("legacy and repeated category filters remain supported", async () => {
  for (const query of ["categoryId=2", "categoryIds=2&categoryIds=3", "categoryId=2&categoryIds=3,2"]) {
    const response = await listExpenses(request(`${query}&limit=500`))
    assert.equal(response.status, 200)
    const data = await response.json()
    const ids = query === "categoryId=2" ? [2] : [2, 3]
    assert.equal(data.total, fixtures.filter((expense) => ids.includes(expense.categoryId)).length)
    assert.ok(data.expenses.every((expense: { categoryId: number }) => ids.includes(expense.categoryId)))
  }
})

test("creation rejects malformed bodies and misleading coercions without writing data", async () => {
  const count = await client.expense.count()
  for (const body of [null, [], { date: "2026-10-08", amount: false, description: "Invalid", categoryId: 1 }, { date: "bad-date", amount: 2, description: "Invalid", categoryId: 1 }, { date: "2026-10-08", amount: 2, description: {}, categoryId: 1 }, { date: "2026-10-08", amount: 2, description: "Invalid", categoryId: "1junk" }]) {
    const response = await createExpense(new Request("http://localhost/api/expenses", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }))
    assert.equal(response.status, 400)
  }
  assert.equal(await client.expense.count(), count)
})


test("a direct expense link returns the exact expense or a clear error", async () => {
  const get = (id: string) => getExpense(new Request("http://localhost/api/expenses/" + id), { params: Promise.resolve({ id }) })
  const response = await get("42")
  assert.equal(response.status, 200)
  const expense = await response.json()
  assert.equal(expense.id, 42)
  assert.equal(expense.description, fixtures[41].description)
  assert.equal(expense.category.id, fixtures[41].categoryId)
  assert.equal((await get("999999")).status, 404)
  for (const id of ["0", "1abc", "1.5"]) assert.equal((await get(id)).status, 400)
})
