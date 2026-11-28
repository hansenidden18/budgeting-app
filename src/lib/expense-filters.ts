import type { Prisma } from "@/generated/prisma/client"

export type ExpenseSortField = "date" | "amount" | "description"
export type ExpenseSortOrder = "asc" | "desc"

export interface ExpenseFilterState {
  month: string
  year: string
  selectedCategoryIds: string[]
  search: string
  minAmount: string
  maxAmount: string
  startDate: string
  endDate: string
  sortBy: ExpenseSortField
  sortOrder: ExpenseSortOrder
}

export const EXPENSE_FILTERS_STORAGE_KEY = "expenses.filters.v1"
export const EXPENSE_FILTER_QUERY_KEYS = [
  "month", "year", "categoryId", "categoryIds", "search", "minAmount",
  "maxAmount", "startDate", "endDate", "sortBy", "sortOrder",
] as const

export class ExpenseFilterError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "ExpenseFilterError"
  }
}

export function defaultExpenseFilters(now = new Date()): ExpenseFilterState {
  return {
    month: String(now.getMonth() + 1),
    year: String(now.getFullYear()),
    selectedCategoryIds: [],
    search: "",
    minAmount: "",
    maxAmount: "",
    startDate: "",
    endDate: "",
    sortBy: "date",
    sortOrder: "desc",
  }
}

function integer(value: string, name: string, minimum: number, maximum: number): number {
  const parsed = Number(value)
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw new ExpenseFilterError(`${name} must be an integer between ${minimum} and ${maximum}`)
  }
  return parsed
}

function amount(value: string | null, name: string): number | undefined {
  if (value === null || value.trim() === "") return undefined
  const trimmed = value.trim()
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(trimmed) || !Number.isFinite(Number(trimmed))) {
    throw new ExpenseFilterError(`${name} must be a finite signed number`)
  }
  return Number(trimmed)
}

function calendarDate(value: string, name: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new ExpenseFilterError(`${name} must be a valid date in YYYY-MM-DD format`)
  }
  const [year, month, day] = value.split("-").map(Number)
  const parsed = new Date(year, month - 1, day)
  if (year < 1000 || parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day) {
    throw new ExpenseFilterError(`${name} must be a valid date in YYYY-MM-DD format`)
  }
  return parsed
}

function categoryIds(params: URLSearchParams): number[] {
  const values = [...params.getAll("categoryIds").flatMap((value) => value.split(",")), ...params.getAll("categoryId")]
  return [...new Set(values.map((value) => integer(value.trim(), "categoryId", 1, 2_147_483_647)))].sort((a, b) => a - b)
}

/** Both endpoints use this predicate and stable ordering. Export ignores pagination. */
export function parseExpenseQuery(params: URLSearchParams, paginate = true) {
  const yearValue = params.get("year")?.trim()
  const monthValue = params.get("month")?.trim()
  const year = yearValue ? integer(yearValue, "year", 1000, 9999) : undefined
  const month = monthValue && monthValue !== "0" ? integer(monthValue, "month", 1, 12) : undefined
  if (month !== undefined && year === undefined) {
    throw new ExpenseFilterError("year is required when month is provided")
  }

  let from = year === undefined ? undefined : new Date(year, month === undefined ? 0 : month - 1, 1)
  let until = year === undefined ? undefined : new Date(month === undefined ? year + 1 : year, month ?? 0, 1)
  const startValue = params.get("startDate")?.trim()
  const endValue = params.get("endDate")?.trim()
  const start = startValue ? calendarDate(startValue, "startDate") : undefined
  const end = endValue ? calendarDate(endValue, "endDate") : undefined
  if (start && end && start > end) {
    throw new ExpenseFilterError("startDate cannot be after endDate")
  }
  if (start && (!from || start > from)) from = start
  if (end) {
    const afterEnd = new Date(end)
    afterEnd.setDate(afterEnd.getDate() + 1)
    if (!until || afterEnd < until) until = afterEnd
  }

  const where: Prisma.ExpenseWhereInput = {}
  if (from || until) where.date = { ...(from ? { gte: from } : {}), ...(until ? { lt: until } : {}) }
  const ids = categoryIds(params)
  if (ids.length) where.categoryId = { in: ids }
  const search = params.get("search")?.trim()
  // SQLite supports contains directly; Prisma's mode option is not available here.
  if (search) where.description = { contains: search }
  const minimum = amount(params.get("minAmount"), "minAmount")
  const maximum = amount(params.get("maxAmount"), "maxAmount")
  if (minimum !== undefined && maximum !== undefined && minimum > maximum) {
    throw new ExpenseFilterError("minAmount cannot exceed maxAmount")
  }
  if (minimum !== undefined || maximum !== undefined) {
    where.amount = { ...(minimum !== undefined ? { gte: minimum } : {}), ...(maximum !== undefined ? { lte: maximum } : {}) }
  }

  const sortBy = params.get("sortBy") ?? "date"
  const sortOrder = params.get("sortOrder") ?? "desc"
  if (sortBy !== "date" && sortBy !== "amount" && sortBy !== "description") {
    throw new ExpenseFilterError("sortBy must be date, amount, or description")
  }
  if (sortOrder !== "asc" && sortOrder !== "desc") {
    throw new ExpenseFilterError("sortOrder must be asc or desc")
  }
  const orderBy: Prisma.ExpenseOrderByWithRelationInput[] = [{ [sortBy]: sortOrder }, { id: sortOrder }]
  const page = paginate ? integer(params.get("page") ?? "1", "page", 1, 2_147_483_647) : 1
  const limit = paginate ? integer(params.get("limit") ?? "50", "limit", 1, 500) : 50
  const skip = (page - 1) * limit
  if (!Number.isSafeInteger(skip) || skip > 2_147_483_647) {
    throw new ExpenseFilterError("page and limit exceed the supported pagination range")
  }
  return { where, orderBy, page, limit, skip, year, month }
}

export function expenseSearchParams(filters: ExpenseFilterState): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.year) params.set("year", filters.year)
  if (filters.month && filters.month !== "0") params.set("month", filters.month)
  if (filters.selectedCategoryIds.length) params.set("categoryIds", [...filters.selectedCategoryIds].sort((a, b) => Number(a) - Number(b)).join(","))
  for (const key of ["search", "minAmount", "maxAmount", "startDate", "endDate"] as const) {
    if (filters[key].trim()) params.set(key, filters[key].trim())
  }
  params.set("sortBy", filters.sortBy)
  params.set("sortOrder", filters.sortOrder)
  return params
}

/** A linked view replaces cached criteria, so an old search cannot hide dashboard matches. */
export function restoreExpenseFilters(raw: string | null, params = new URLSearchParams(), now = new Date()): ExpenseFilterState {
  const defaults = defaultExpenseFilters(now)
  let source: Record<string, unknown> = {}
  try {
    const saved: unknown = raw ? JSON.parse(raw) : null
    if (saved && typeof saved === "object" && !Array.isArray(saved)) source = saved as Record<string, unknown>
  } catch {
    // Storage can be cleared, corrupted, or written by an older version.
  }
  if (EXPENSE_FILTER_QUERY_KEYS.some((key) => params.has(key))) {
    source = {}
    for (const key of EXPENSE_FILTER_QUERY_KEYS) {
      if (params.has(key)) source[key] = params.get(key)
    }
    if (params.has("year") && !params.has("month")) source.month = "0"
    if ((params.has("startDate") || params.has("endDate")) && !params.has("year") && !params.has("month")) {
      source.year = ""
      source.month = "0"
    }
    try {
      source.selectedCategoryIds = categoryIds(params).map(String)
    } catch {
      source.selectedCategoryIds = []
    }
  }
  const string = (key: keyof ExpenseFilterState) => typeof source[key] === "string" ? source[key] as string : ""
  const safeAmount = (key: "minAmount" | "maxAmount") => {
    try { amount(string(key), key); return string(key).trim() } catch { return "" }
  }
  const safeDate = (key: "startDate" | "endDate") => {
    try { calendarDate(string(key), key); return string(key) } catch { return "" }
  }
  const filters: ExpenseFilterState = {
    ...defaults,
    year: source.year === "" || /^[1-9]\d{3}$/.test(string("year")) ? string("year") : defaults.year,
    month: /^(?:[0-9]|1[0-2])$/.test(string("month")) ? string("month") : defaults.month,
    selectedCategoryIds: Array.isArray(source.selectedCategoryIds)
      ? [...new Set(source.selectedCategoryIds.filter((id): id is string => typeof id === "string" && /^\d+$/.test(id) && Number(id) > 0 && Number(id) <= 2_147_483_647))]
      : [],
    search: string("search"),
    minAmount: safeAmount("minAmount"),
    maxAmount: safeAmount("maxAmount"),
    startDate: safeDate("startDate"),
    endDate: safeDate("endDate"),
    sortBy: source.sortBy === "amount" || source.sortBy === "description" ? source.sortBy : "date",
    sortOrder: source.sortOrder === "asc" ? "asc" : "desc",
  }
  if (!filters.year) filters.month = "0"
  if (filters.minAmount && filters.maxAmount && Number(filters.minAmount) > Number(filters.maxAmount)) {
    filters.minAmount = ""
    filters.maxAmount = ""
  }
  if (filters.startDate && filters.endDate && filters.startDate > filters.endDate) {
    filters.startDate = ""
    filters.endDate = ""
  }
  return filters
}
