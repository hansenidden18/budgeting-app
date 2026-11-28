import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { ALLOWED_FREQUENCIES } from "@/lib/subscription"
import { hasPrismaCode } from "@/lib/prisma-errors"

function clampDay(year: number, month: number, day: number): number {
  const lastDay = new Date(year, month, 0).getDate()
  return Math.max(1, Math.min(day, lastDay))
}

export async function POST(request: Request) {
  let body: { year: unknown; month: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
  }

  const { year, month } = body
  if (year == null || month == null) {
    return NextResponse.json({ error: "year and month required" }, { status: 400 })
  }

  const y = Number(year)
  const m = Number(month)
  if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12) {
    return NextResponse.json(
      { error: "year and month must be valid integers" },
      { status: 400 }
    )
  }

  const startOfMonth = new Date(y, m - 1, 1)
  const endOfMonth = new Date(y, m, 1)

  const subscriptions = await prisma.subscription.findMany({
    where: {
      active: true,
      startDate: { lt: endOfMonth },
      OR: [
        { endDate: null },
        { endDate: { gte: startOfMonth } },
      ],
    },
  })

  let generated = 0
  let skipped = 0

  await prisma.$transaction(async (tx) => {
    for (const sub of subscriptions) {
      const frequency = sub.frequency.trim().toUpperCase()
      if (!ALLOWED_FREQUENCIES.includes(frequency)) {
        skipped++
        continue
      }

      const subStart = new Date(sub.startDate)

      const createExpense = async (expenseDate: Date) => {
        try {
          await tx.expense.create({
            data: {
              date: expenseDate,
              description: sub.name,
              amount: sub.amount,
              categoryId: sub.categoryId,
              subscriptionId: sub.id,
            },
          })
          generated++
        } catch (error) {
          if (hasPrismaCode(error, "P2002")) {
            skipped++
            return
          }
          throw error
        }
      }

      if (frequency === "YEARLY" && subStart.getMonth() !== m - 1) {
        skipped++
        continue
      }

      if (frequency === "WEEKLY") {
        const dayOfWeek = subStart.getDay()
        let current = new Date(y, m - 1, 1)
        while (current.getDay() !== dayOfWeek) {
          current.setDate(current.getDate() + 1)
        }
        while (current < endOfMonth) {
          await createExpense(new Date(current))
          current = new Date(current)
          current.setDate(current.getDate() + 7)
        }
        continue
      }

      const day = clampDay(y, m, sub.dayOfMonth)
      const expenseDate = new Date(y, m - 1, day)
      await createExpense(expenseDate)
    }
  })

  return NextResponse.json({ generated, skipped })
}
