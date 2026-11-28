import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { analyzeCsv } from "@/lib/csv"

const CATEGORY_COLORS = ["#0f766e", "#d97706", "#0284c7", "#be123c", "#15803d", "#c2410c"]
const MAX_FILE_SIZE = 5 * 1024 * 1024

type ImportRule = { match: string; categoryId: number }
type RowStatus = "ready" | "duplicate" | "unknown"

function expenseKey(date: Date, description: string, amount: number) {
  return `${date.toISOString().slice(0, 10)}|${description.trim().toLowerCase().replace(/\s+/g, " ")}|${amount.toFixed(2)}`
}

function parseRules(value: FormDataEntryValue | null, validCategoryIds: Set<number>): ImportRule[] {
  if (typeof value !== "string") return []
  try {
    const parsed = JSON.parse(value) as Array<{ match?: unknown; categoryId?: unknown }>
    if (!Array.isArray(parsed)) return []
    return parsed.flatMap((rule) => {
      const match = typeof rule.match === "string" ? rule.match.trim().toLowerCase() : ""
      const categoryId = Number(rule.categoryId)
      return match && validCategoryIds.has(categoryId) ? [{ match, categoryId }] : []
    })
  } catch {
    return []
  }
}

export async function POST(request: Request) {
  const { searchParams } = new URL(request.url)
  const createMissing = searchParams.get("createMissing") === "true"
  const previewOnly = searchParams.get("preview") === "true"

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ error: "Invalid form submission" }, { status: 400 })
  }

  const file = formData.get("file")
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 })
  }
  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: "CSV file must be smaller than 5 MB" }, { status: 400 })
  }

  const analysis = analyzeCsv(await file.text())
  const categories = await prisma.category.findMany({ orderBy: { name: "asc" } })
  const categoryMap = new Map(categories.map((category) => [category.name.toLowerCase(), category]))
  const categoryById = new Map(categories.map((category) => [category.id, category]))
  const rules = parseRules(formData.get("rules"), new Set(categoryById.keys()))

  const dates = analysis.rows.map((row) => row.date.getTime())
  const existingExpenses = dates.length > 0
    ? await prisma.expense.findMany({
        where: {
          date: {
            gte: new Date(Math.min(...dates)),
            lte: new Date(Math.max(...dates)),
          },
        },
        select: { date: true, description: true, amount: true },
      })
    : []
  const existingKeys = new Set(existingExpenses.map((expense) => expenseKey(expense.date, expense.description, expense.amount)))
  const fileKeys = new Set<string>()

  const preparedRows = analysis.rows.map((row) => {
    const matchingRule = rules.find((rule) => row.description.toLowerCase().includes(rule.match))
    const ruledCategory = matchingRule ? categoryById.get(matchingRule.categoryId) : undefined
    const csvCategory = categoryMap.get(row.category.toLowerCase())
    const category = ruledCategory ?? csvCategory
    const key = expenseKey(row.date, row.description, row.amount)
    const duplicate = existingKeys.has(key) || fileKeys.has(key)
    fileKeys.add(key)

    let status: RowStatus = "ready"
    if (duplicate) status = "duplicate"
    else if (!category && (!row.category || !createMissing)) status = "unknown"

    return {
      ...row,
      categoryId: category?.id ?? null,
      categoryName: category?.name ?? row.category,
      newCategory: !category && Boolean(row.category) && createMissing,
      status,
    }
  })

  const ready = preparedRows.filter((row) => row.status === "ready").length
  const duplicates = preparedRows.filter((row) => row.status === "duplicate").length
  const unknown = preparedRows.filter((row) => row.status === "unknown").length
  const unknownCategories = [...new Set(preparedRows
    .filter((row) => row.status === "unknown" && row.categoryName)
    .map((row) => row.categoryName))]

  const preview = {
    ready,
    duplicates,
    unknown,
    invalid: analysis.invalidRows.length,
    total: analysis.rows.length + analysis.invalidRows.length,
    rows: preparedRows.slice(0, 20).map((row) => ({
      rowNumber: row.rowNumber,
      date: row.date.toISOString(),
      description: row.description,
      amount: row.amount,
      category: row.categoryName || "Uncategorized",
      status: row.status,
      newCategory: row.newCategory,
    })),
    invalidRows: analysis.invalidRows.slice(0, 10),
    unknownCategories,
  }

  if (previewOnly) return NextResponse.json(preview)
  if (ready === 0) {
    return NextResponse.json({ ...preview, imported: 0, skipped: duplicates + unknown + analysis.invalidRows.length })
  }

  const imported = await prisma.$transaction(async (tx) => {
    const txCategoryMap = new Map(categories.map((category) => [category.name.toLowerCase(), category.id]))
    let colorIndex = 0

    for (const row of preparedRows) {
      if (row.status !== "ready" || row.categoryId || !row.categoryName) continue
      const lowerName = row.categoryName.toLowerCase()
      if (txCategoryMap.has(lowerName)) continue
      const category = await tx.category.create({
        data: { name: row.categoryName, color: CATEGORY_COLORS[colorIndex++ % CATEGORY_COLORS.length] },
      })
      txCategoryMap.set(lowerName, category.id)
    }

    const data = preparedRows.flatMap((row) => {
      if (row.status !== "ready") return []
      const categoryId = row.categoryId ?? txCategoryMap.get(row.categoryName.toLowerCase())
      return categoryId ? [{
        date: row.date,
        description: row.description,
        amount: row.amount,
        categoryId,
      }] : []
    })
    if (data.length === 0) return 0
    return (await tx.expense.createMany({ data })).count
  })

  return NextResponse.json({
    ...preview,
    imported,
    skipped: duplicates + unknown + analysis.invalidRows.length,
  })
}
