import { NextResponse } from "next/server"
import { computeBudgetStatus } from "@/lib/budget"
import { prisma } from "@/lib/db"
import {
  getOverviewCategories,
  getOverviewMonthBounds,
  getOverviewPeriod,
  getOverviewSpending,
  getUpcomingBills,
  getUpcomingWindow,
  parseOverviewPeriod,
} from "@/lib/overview"
import type { OverviewData } from "@/lib/overview-types"

export const dynamic = "force-dynamic"

const headers = { "Cache-Control": "no-store" }

export async function GET(request: Request) {
  const selected = parseOverviewPeriod(new URL(request.url).searchParams)
  if (!selected) {
    return NextResponse.json(
      { error: "Provide year (1000-9999) and month (1-12), once each, as unpadded integers" },
      { status: 400, headers }
    )
  }

  const { year, month } = selected
  const now = new Date()
  const period = getOverviewPeriod(year, month, now)
  const selectedWindow = getOverviewMonthBounds(year, month)
  const upcomingWindow = getUpcomingWindow(now)

  try {
    const [budget, spending, subscriptions] = await Promise.all([
      // Existing rollover behavior, with its own January-to-selected-month bound.
      computeBudgetStatus(year, month),
      prisma.expense.groupBy({
        by: ["categoryId"],
        where: { date: { gte: selectedWindow.start, lt: selectedWindow.endExclusive } },
        _sum: { amount: true },
      }),
      prisma.subscription.findMany({
        where: {
          active: true,
          startDate: { lt: upcomingWindow.endExclusive },
          OR: [{ endDate: null }, { endDate: { gte: upcomingWindow.start } }],
        },
        // Do not truncate subscriptions or occurrences. The 30-day time window
        // bounds recurrence work and linked-expense reads, without hiding bills.
        select: {
          id: true,
          name: true,
          amount: true,
          frequency: true,
          dayOfMonth: true,
          startDate: true,
          endDate: true,
          active: true,
          category: { select: { name: true, color: true } },
          expenses: {
            where: { date: { gte: upcomingWindow.start, lt: upcomingWindow.endExclusive } },
            select: { date: true },
          },
        },
      }),
    ])

    const spentByCategory = new Map(
      spending.map((group) => [group.categoryId, group._sum.amount ?? 0])
    )
    // Fetch only categories with activity or an explicit selected-month budget.
    // No expense descriptions or individual expense amounts are loaded here.
    const categories = await prisma.category.findMany({
      where: {
        OR: [
          { id: { in: Array.from(spentByCategory.keys()) } },
          { budgets: { some: { year, month } } },
        ],
      },
      select: {
        id: true,
        name: true,
        color: true,
        budgets: { where: { year, month }, select: { amount: true } },
      },
    })
    const spent = Array.from(spentByCategory.values()).reduce((sum, amount) => sum + amount, 0)
    const data: OverviewData = {
      period,
      spending: getOverviewSpending(period, spent, budget),
      upcoming: getUpcomingBills(subscriptions, now),
      categories: getOverviewCategories(categories, spentByCategory),
    }
    return NextResponse.json(data, { headers })
  } catch {
    // Do not expose database errors or financial records in responses or logs.
    return NextResponse.json({ error: "Unable to load overview" }, { status: 500, headers })
  }
}
