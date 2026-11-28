import type { OverviewData } from "./overview-types"
import type { BudgetStatus } from "./types"

const DAY_MS = 24 * 60 * 60 * 1000

/** The only schedule horizon: [today, today + 30 days), with no row cap. */
export const UPCOMING_DAYS = 30

export interface OverviewSubscription {
  id: number
  name: string
  amount: number
  frequency: string
  dayOfMonth: number
  startDate: Date
  endDate: Date | null
  active: boolean
  category: { name: string; color: string }
  expenses: ReadonlyArray<{ date: Date }>
}

export interface OverviewCategory {
  id: number
  name: string
  color: string
  budgets: ReadonlyArray<{ amount: number }>
}

function isValidPeriod(year: number, month: number): boolean {
  return (
    Number.isInteger(year) && year >= 1000 && year <= 9999 &&
    Number.isInteger(month) && month >= 1 && month <= 12
  )
}

/** Require one canonical four-digit year (1000-9999) and month (1-12). */
export function parseOverviewPeriod(
  params: URLSearchParams
): { year: number; month: number } | null {
  const years = params.getAll("year")
  const months = params.getAll("month")
  if (years.length !== 1 || months.length !== 1) return null
  if (!/^[1-9]\d{3}$/.test(years[0]) || !/^(?:[1-9]|1[0-2])$/.test(months[0])) {
    return null
  }
  return { year: Number(years[0]), month: Number(months[0]) }
}

// Calendar arithmetic always uses UTC. Adding a day must not depend on DST or
// the server's TZ setting. Date inputs represent instants, including DB dates.
function calendarDay(date: Date): number {
  const timestamp = date.getTime()
  if (!Number.isFinite(timestamp)) throw new RangeError("Invalid calendar date")
  return Math.floor(timestamp / DAY_MS) * DAY_MS
}

function dateKey(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10)
}

export function getOverviewMonthBounds(year: number, month: number) {
  if (!isValidPeriod(year, month)) throw new RangeError("Invalid overview period")
  return {
    start: new Date(Date.UTC(year, month - 1, 1)),
    endExclusive: new Date(Date.UTC(year, month, 1)),
  }
}

export function getUpcomingWindow(now: Date = new Date()) {
  const start = calendarDay(now)
  return {
    start: new Date(start),
    endExclusive: new Date(start + UPCOMING_DAYS * DAY_MS),
  }
}

export function getOverviewPeriod(
  year: number,
  month: number,
  now: Date = new Date()
): OverviewData["period"] {
  const { start, endExclusive } = getOverviewMonthBounds(year, month)
  const today = calendarDay(now)
  const daysInMonth = (endExclusive.getTime() - start.getTime()) / DAY_MS
  const isCurrentMonth = today >= start.getTime() && today < endExclusive.getTime()
  const isFutureMonth = start.getTime() > today
  return {
    year,
    month,
    daysInMonth,
    elapsedDays: isFutureMonth ? 0 : isCurrentMonth ? now.getUTCDate() : daysInMonth,
    isCurrentMonth,
    isFutureMonth,
  }
}

/** A net-spending estimate only; this does not predict an account balance. */
export function getOverviewSpending(
  period: OverviewData["period"],
  spent: number,
  budget: Pick<BudgetStatus, "remaining" | "effectiveLimit"> | null
): OverviewData["spending"] {
  const dailyAverage = period.elapsedDays > 0 ? spent / period.elapsedDays : 0
  const remaining = budget?.remaining ?? null
  return {
    spent,
    dailyAverage,
    projectedTotal: period.isFutureMonth
      ? null
      : period.isCurrentMonth ? dailyAverage * period.daysInMonth : spent,
    dailyAllowance: period.isCurrentMonth && remaining !== null
      ? Math.max(0, remaining) / (period.daysInMonth - period.elapsedDays + 1)
      : null,
    remaining,
    effectiveLimit: budget?.effectiveLimit ?? null,
  }
}

export function getOverviewCategories(
  categories: ReadonlyArray<OverviewCategory>,
  spentByCategory: ReadonlyMap<number, number>
): OverviewData["categories"] {
  return categories
    .filter((category) => category.budgets.length > 0 || spentByCategory.has(category.id))
    .map((category) => {
      const spent = spentByCategory.get(category.id) ?? 0
      const limit = category.budgets[0]?.amount ?? null
      return {
        categoryId: category.id,
        name: category.name,
        color: category.color,
        spent,
        limit,
        remaining: limit === null ? null : limit - spent,
      }
    })
    .sort((a, b) => b.spent - a.spent || a.categoryId - b.categoryId)
}

export function getUpcomingBills(
  subscriptions: ReadonlyArray<OverviewSubscription>,
  now: Date = new Date()
): OverviewData["upcoming"] {
  const window = getUpcomingWindow(now)
  const from = window.start.getTime()
  const until = window.endExclusive.getTime()
  const bills: OverviewData["upcoming"]["bills"] = []

  for (const subscription of subscriptions) {
    if (!subscription.active) continue
    const frequency = subscription.frequency.trim().toUpperCase()
    if (frequency !== "MONTHLY" && frequency !== "WEEKLY" && frequency !== "YEARLY") continue
    if (!Number.isFinite(subscription.startDate.getTime())) continue
    if (subscription.endDate && !Number.isFinite(subscription.endDate.getTime())) continue
    if (frequency !== "WEEKLY" && !Number.isInteger(subscription.dayOfMonth)) continue

    const starts = calendarDay(subscription.startDate)
    const ends = subscription.endDate ? calendarDay(subscription.endDate) : Infinity
    const recordedDays = new Set(
      subscription.expenses
        .filter((expense) => Number.isFinite(expense.date.getTime()))
        .map((expense) => calendarDay(expense.date))
    )

    // At most 30 iterations per schedule, even when its anchor is decades old.
    // Start and end bounds are inclusive calendar days, not times of day.
    for (let day = Math.max(from, starts); day < until && day <= ends; day += DAY_MS) {
      if (recordedDays.has(day)) continue

      if (frequency === "WEEKLY") {
        if (((day - starts) / DAY_MS) % 7 !== 0) continue
      } else {
        const date = new Date(day)
        // The generator uses the start month and dayOfMonth for yearly bills.
        if (frequency === "YEARLY" && date.getUTCMonth() !== subscription.startDate.getUTCMonth()) {
          continue
        }
        const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate()
        const dueDay = Math.max(1, Math.min(subscription.dayOfMonth, lastDay))
        if (date.getUTCDate() !== dueDay) continue
      }

      const date = dateKey(day)
      bills.push({
        id: `${subscription.id}:${date}`,
        subscriptionId: subscription.id,
        name: subscription.name,
        amount: subscription.amount,
        date,
        categoryName: subscription.category.name,
        categoryColor: subscription.category.color,
        daysUntil: (day - from) / DAY_MS,
      })
    }
  }

  bills.sort((a, b) => a.date.localeCompare(b.date) || a.subscriptionId - b.subscriptionId)
  return {
    from: dateKey(from),
    through: dateKey(until - DAY_MS),
    total: bills.reduce((sum, bill) => sum + bill.amount, 0),
    bills,
  }
}
