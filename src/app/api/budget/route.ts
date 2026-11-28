import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { computeBudgetStatus } from "@/lib/budget"

function parseSafeInteger(value: string | null, fallback: number) {
  if (value == null || value.trim() === "") return fallback
  const parsed = Number.parseInt(value, 10)
  return Number.isInteger(parsed) ? parsed : NaN
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const now = new Date()
  const year = parseSafeInteger(searchParams.get("year"), now.getFullYear())
  const month = parseSafeInteger(searchParams.get("month"), now.getMonth() + 1)

  if (!Number.isInteger(year) || year < 1900 || year > 9999 || !Number.isInteger(month) || month < 1 || month > 12) {
    return NextResponse.json({ error: "Invalid year or month" }, { status: 400 })
  }

  const status = await computeBudgetStatus(year, month)
  if (!status) {
    return NextResponse.json({ hasBudget: false })
  }
  return NextResponse.json(status)
}

export async function POST(request: Request) {
  let body: {
    year: unknown
    month: unknown
    amount: unknown
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const year = typeof body.year === "number" ? body.year : Number(body.year)
  const month = typeof body.month === "number" ? body.month : Number(body.month)
  const amount = typeof body.amount === "number" ? body.amount : Number(body.amount)

  const isDefault = year === 0 && month === 0
  if (!Number.isInteger(year) || !Number.isInteger(month) || (!isDefault && (year < 1900 || year > 9999 || month < 1 || month > 12))) {
    return NextResponse.json({ error: "year and month must be valid integers" }, { status: 400 })
  }
  if (body.amount == null || body.amount === "" || !Number.isFinite(amount) || amount < 0) {
    return NextResponse.json(
      { error: "Amount must be a non-negative number" },
      { status: 400 }
    )
  }

  const budget = await prisma.monthlyBudget.upsert({
    where: { year_month: { year, month } },
    update: { amount },
    create: { year, month, amount },
  })

  return NextResponse.json(budget)
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url)
  const rawYear = searchParams.get("year")
  const rawMonth = searchParams.get("month")
  const year = rawYear ? Number.parseInt(rawYear, 10) : NaN
  const month = rawMonth ? Number.parseInt(rawMonth, 10) : NaN

  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return NextResponse.json({ error: "year and month are required" }, { status: 400 })
  }

  try {
    await prisma.monthlyBudget.delete({
      where: { year_month: { year, month } },
    })
  } catch {
    return NextResponse.json({ error: "Budget not found" }, { status: 404 })
  }

  return NextResponse.json({ success: true })
}
