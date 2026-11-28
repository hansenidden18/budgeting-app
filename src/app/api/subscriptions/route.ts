import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { ALLOWED_FREQUENCIES } from "@/lib/subscription"

export async function GET() {
  const subscriptions = await prisma.subscription.findMany({
    include: { category: true },
    orderBy: { name: "asc" },
  })
  return NextResponse.json(subscriptions)
}

export async function POST(request: Request) {
  let body: {
    name: unknown
    amount: unknown
    categoryId: unknown
    frequency: unknown
    dayOfMonth: unknown
    startDate: unknown
    endDate: unknown
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const {
    name,
    amount,
    categoryId,
    frequency,
    dayOfMonth,
    startDate,
    endDate,
  } = body

  const trimmedName = typeof name === "string" ? name.trim() : ""
  if (!trimmedName) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 })
  }

  const parsedAmount = Number(amount)
  if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
    return NextResponse.json({ error: "Amount must be a non-negative number" }, { status: 400 })
  }

  const parsedCategoryId = Number(categoryId)
  if (!Number.isInteger(parsedCategoryId) || parsedCategoryId < 1) {
    return NextResponse.json({ error: "Invalid categoryId" }, { status: 400 })
  }

  const parsedFrequency = typeof frequency === "string" ? frequency.toUpperCase().trim() : ""
  if (!ALLOWED_FREQUENCIES.includes(parsedFrequency)) {
    return NextResponse.json({ error: "Invalid frequency" }, { status: 400 })
  }

  const parsedStart = new Date(String(startDate))
  if (Number.isNaN(parsedStart.getTime())) {
    return NextResponse.json({ error: "Invalid startDate" }, { status: 400 })
  }

  const parsedEnd = endDate == null ? null : new Date(String(endDate))
  if (parsedEnd && Number.isNaN(parsedEnd.getTime())) {
    return NextResponse.json({ error: "Invalid endDate" }, { status: 400 })
  }

  if (parsedEnd && parsedEnd < parsedStart) {
    return NextResponse.json({ error: "endDate must be on or after startDate" }, { status: 400 })
  }

  const parsedDay =
    Number(dayOfMonth ?? 1)
  if (
    Number.isNaN(parsedDay) ||
    !Number.isInteger(parsedDay) ||
    parsedDay < 1 ||
    parsedDay > 31
  ) {
    return NextResponse.json({ error: "dayOfMonth must be an integer 1-31" }, { status: 400 })
  }

  const subscription = await prisma.subscription.create({
    data: {
      name: trimmedName,
      amount: parsedAmount,
      categoryId: parsedCategoryId,
      frequency: parsedFrequency,
      dayOfMonth: parsedDay,
      startDate: parsedStart,
      endDate: parsedEnd,
    },
    include: { category: true },
  })
  return NextResponse.json(subscription, { status: 201 })
}
