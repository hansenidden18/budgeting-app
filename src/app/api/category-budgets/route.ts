import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"

function parsePeriod(searchParams: URLSearchParams) {
  const now = new Date()
  const year = Number(searchParams.get("year") ?? now.getFullYear())
  const month = Number(searchParams.get("month") ?? now.getMonth() + 1)
  return Number.isInteger(year) && Number.isInteger(month) && month >= 1 && month <= 12
    ? { year, month }
    : null
}

export async function GET(request: Request) {
  const period = parsePeriod(new URL(request.url).searchParams)
  if (!period) {
    return NextResponse.json({ error: "Invalid year or month" }, { status: 400 })
  }

  const { year, month } = period
  const [categories, budgets, spending] = await Promise.all([
    prisma.category.findMany({ orderBy: { name: "asc" } }),
    prisma.categoryBudget.findMany({ where: { year, month } }),
    prisma.expense.groupBy({
      by: ["categoryId"],
      where: {
        date: {
          gte: new Date(year, month - 1, 1),
          lt: new Date(year, month, 1),
        },
      },
      _sum: { amount: true },
    }),
  ])

  const budgetMap = new Map(budgets.map((budget) => [budget.categoryId, budget.amount]))
  const spendingMap = new Map(spending.map((item) => [item.categoryId, item._sum.amount ?? 0]))

  return NextResponse.json(categories.map((category) => {
    const budget = budgetMap.get(category.id) ?? null
    const spent = spendingMap.get(category.id) ?? 0
    return {
      categoryId: category.id,
      name: category.name,
      color: category.color,
      budget,
      spent,
      remaining: budget === null ? null : budget - spent,
      percentUsed: budget === null ? null : budget > 0 ? (spent / budget) * 100 : spent > 0 ? 100 : 0,
      isOverBudget: budget !== null && spent > budget,
    }
  }))
}

export async function POST(request: Request) {
  let body: { categoryId?: unknown; year?: unknown; month?: unknown; amount?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const categoryId = Number(body.categoryId)
  const year = Number(body.year)
  const month = Number(body.month)
  const amount = Number(body.amount)
  if (!Number.isInteger(categoryId) || categoryId < 1 || !Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return NextResponse.json({ error: "Invalid category or period" }, { status: 400 })
  }
  if (!Number.isFinite(amount) || amount < 0) {
    return NextResponse.json({ error: "Amount must be a non-negative number" }, { status: 400 })
  }

  const category = await prisma.category.findUnique({ where: { id: categoryId }, select: { id: true } })
  if (!category) {
    return NextResponse.json({ error: "Category not found" }, { status: 404 })
  }

  const budget = await prisma.categoryBudget.upsert({
    where: { categoryId_year_month: { categoryId, year, month } },
    update: { amount },
    create: { categoryId, year, month, amount },
  })
  return NextResponse.json(budget)
}

export async function DELETE(request: Request) {
  const searchParams = new URL(request.url).searchParams
  const period = parsePeriod(searchParams)
  const categoryId = Number(searchParams.get("categoryId"))
  if (!period || !Number.isInteger(categoryId) || categoryId < 1) {
    return NextResponse.json({ error: "Invalid category or period" }, { status: 400 })
  }

  await prisma.categoryBudget.deleteMany({
    where: { categoryId, year: period.year, month: period.month },
  })
  return NextResponse.json({ success: true })
}
