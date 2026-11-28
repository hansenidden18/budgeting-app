import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { ExpenseFilterError, parseExpenseQuery } from "@/lib/expense-filters"

export async function GET(request: Request) {
  try {
    const { where, orderBy, page, limit, skip } = parseExpenseQuery(new URL(request.url).searchParams)
    const [summary, expenses] = await prisma.$transaction([
      prisma.expense.aggregate({ where, _count: { _all: true }, _sum: { amount: true } }),
      prisma.expense.findMany({ where, include: { category: true }, orderBy, skip, take: limit }),
    ])
    const total = summary._count._all
    return NextResponse.json({
      expenses,
      total,
      totalAmount: summary._sum.amount ?? 0,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    })
  } catch (error) {
    if (error instanceof ExpenseFilterError) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    console.error("Unable to load expenses", error)
    return NextResponse.json({ error: "Unable to load expenses" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Request body must be an object" }, { status: 400 })
  }
  const { date, amount, description, categoryId } = body as Record<string, unknown>
  if (date == null || description == null || categoryId == null || amount == null) {
    return NextResponse.json({ error: "Missing required fields: date, amount, description, categoryId" }, { status: 400 })
  }
  if (typeof date !== "string" || !date.trim() || Number.isNaN(new Date(date).getTime())) {
    return NextResponse.json({ error: "Invalid date" }, { status: 400 })
  }
  if ((typeof amount !== "number" && typeof amount !== "string") || String(amount).trim() === "" ||
      !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(String(amount).trim()) || !Number.isFinite(Number(amount))) {
    return NextResponse.json({ error: "Amount must be a finite number" }, { status: 400 })
  }
  if ((typeof categoryId !== "number" && typeof categoryId !== "string") || !/^\d+$/.test(String(categoryId)) ||
      !Number.isSafeInteger(Number(categoryId)) || Number(categoryId) < 1 || Number(categoryId) > 2_147_483_647) {
    return NextResponse.json({ error: "categoryId must be a positive integer" }, { status: 400 })
  }
  if (typeof description !== "string" || !description.trim()) {
    return NextResponse.json({ error: "Description must be a non-empty string" }, { status: 400 })
  }
  try {
    const expense = await prisma.expense.create({
      data: { date: new Date(date), amount: Number(amount), description: description.trim(), categoryId: Number(categoryId) },
      include: { category: true },
    })
    return NextResponse.json(expense, { status: 201 })
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2003") {
      return NextResponse.json({ error: "The selected category does not exist" }, { status: 400 })
    }
    console.error("Unable to create expense", error)
    return NextResponse.json({ error: "Unable to create expense" }, { status: 500 })
  }
}
