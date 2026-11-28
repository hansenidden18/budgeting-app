import assert from "node:assert/strict"
import test from "node:test"
import {
  getOverviewCategories,
  getOverviewMonthBounds,
  getOverviewPeriod,
  getOverviewSpending,
  getUpcomingBills,
  getUpcomingWindow,
  parseOverviewPeriod,
  type OverviewSubscription,
} from "../src/lib/overview"

// Synthetic inputs only. Importing the helpers never creates a database client.
const now = new Date("2026-10-08T16:00:00Z")

function subscription(overrides: Partial<OverviewSubscription> = {}): OverviewSubscription {
  return {
    id: 1,
    name: "Example bill",
    amount: 12,
    frequency: "MONTHLY",
    dayOfMonth: 8,
    startDate: new Date("2020-01-01T00:00:00Z"),
    endDate: null,
    active: true,
    category: { name: "Example category", color: "#08519c" },
    expenses: [],
    ...overrides,
  }
}

test("strict period parsing rejects missing, repeated and noncanonical parameters", () => {
  assert.deepEqual(parseOverviewPeriod(new URLSearchParams("year=2026&month=10")), { year: 2026, month: 10 })
  assert.deepEqual(parseOverviewPeriod(new URLSearchParams("year=1000&month=1")), { year: 1000, month: 1 })
  assert.deepEqual(parseOverviewPeriod(new URLSearchParams("year=9999&month=12")), { year: 9999, month: 12 })
  for (const query of [
    "", "year=2026", "month=10", "year=&month=10", "year=2026&month=",
    "year=2026&year=2027&month=10", "year=2026&month=10&month=11",
    "year=026&month=10", "year=0000&month=10", "year=0999&month=10",
    "year=10000&month=10", "year=2026x&month=10", "year=2026.0&month=10",
    "year=2e3&month=10", "year=%2B2026&month=10", "year=%202026&month=10",
    "year=2026&month=01", "year=2026&month=0", "year=2026&month=13",
    "year=2026&month=-1", "year=2026&month=1.0", "year=2026&month=1x",
  ]) {
    assert.equal(parseOverviewPeriod(new URLSearchParams(query)), null, query)
  }
})

test("month bounds cover leap years and December without timezone conversion", () => {
  const february = getOverviewMonthBounds(2024, 2)
  assert.equal(february.start.toISOString(), "2024-02-01T00:00:00.000Z")
  assert.equal(february.endExclusive.toISOString(), "2024-03-01T00:00:00.000Z")
  assert.equal(getOverviewPeriod(2024, 2, now).daysInMonth, 29)
  assert.equal(getOverviewPeriod(2100, 2, now).daysInMonth, 28)
  assert.equal(getOverviewMonthBounds(2026, 12).endExclusive.toISOString(), "2027-01-01T00:00:00.000Z")
  assert.throws(() => getOverviewMonthBounds(2026, 13), RangeError)
  assert.throws(() => getOverviewMonthBounds(26, 1), RangeError)
})

test("current month projection uses elapsed calendar days and preserves budget rollover", () => {
  const period = getOverviewPeriod(2026, 10, now)
  assert.deepEqual(period, {
    year: 2026, month: 10, daysInMonth: 31, elapsedDays: 8,
    isCurrentMonth: true, isFutureMonth: false,
  })
  assert.deepEqual(getOverviewSpending(period, 80, { remaining: 230, effectiveLimit: 310 }), {
    spent: 80, dailyAverage: 10, projectedTotal: 310,
    dailyAllowance: 230 / 24, remaining: 230, effectiveLimit: 310,
  })
})

test("historical months return actuals and future months do not extrapolate", () => {
  const historical = getOverviewPeriod(2026, 9, now)
  assert.equal(historical.elapsedDays, 30)
  assert.equal(historical.isCurrentMonth, false)
  assert.equal(historical.isFutureMonth, false)
  assert.deepEqual(getOverviewSpending(historical, 60, null), {
    spent: 60, dailyAverage: 2, projectedTotal: 60,
    dailyAllowance: null, remaining: null, effectiveLimit: null,
  })
  const future = getOverviewPeriod(2027, 1, now)
  assert.equal(future.elapsedDays, 0)
  assert.equal(future.isFutureMonth, true)
  assert.deepEqual(getOverviewSpending(future, 60, { remaining: 40, effectiveLimit: 100 }), {
    spent: 60, dailyAverage: 0, projectedTotal: null,
    dailyAllowance: null, remaining: 40, effectiveLimit: 100,
  })
})

test("negative reimbursements remain in net spending and projections", () => {
  const period = getOverviewPeriod(2026, 10, now)
  const result = getOverviewSpending(period, -80, null)
  assert.equal(result.spent, -80)
  assert.equal(result.dailyAverage, -10)
  assert.equal(result.projectedTotal, -310)
  assert.equal(result.dailyAllowance, null)
})

test("first and last days are safe and an exhausted budget has zero allowance", () => {
  const first = getOverviewPeriod(2026, 10, new Date("2026-10-01T00:00:00Z"))
  assert.equal(getOverviewSpending(first, 10, null).projectedTotal, 310)
  const last = getOverviewPeriod(2026, 2, new Date("2026-02-28T23:59:59Z"))
  assert.equal(getOverviewSpending(last, 280, { remaining: 20, effectiveLimit: 300 }).dailyAllowance, 20)
  const over = getOverviewSpending(last, 320, { remaining: -20, effectiveLimit: 300 })
  assert.equal(over.projectedTotal, 320)
  assert.equal(over.remaining, -20)
  assert.equal(over.dailyAllowance, 0)
})

test("the next 30 days include today and day 29, but exclude day 30", () => {
  const result = getUpcomingBills([
    subscription(),
    subscription({ id: 2, dayOfMonth: 6 }),
    subscription({ id: 3, dayOfMonth: 7 }),
  ], now)
  assert.equal(result.from, "2026-10-08")
  assert.equal(result.through, "2026-11-06")
  assert.deepEqual(result.bills.map((bill) => [bill.subscriptionId, bill.date, bill.daysUntil]), [
    [1, "2026-10-08", 0], [2, "2026-11-06", 29],
  ])
  assert.equal(result.total, 24)
  assert.equal(getUpcomingWindow(now).endExclusive.toISOString(), "2026-11-07T00:00:00.000Z")
})

test("a 30-day window may include two monthly occurrences and must return both", () => {
  const result = getUpcomingBills([subscription({ dayOfMonth: 1 })], new Date("2026-02-01T00:00:00Z"))
  assert.deepEqual(result.bills.map((bill) => bill.date), ["2026-02-01", "2026-03-01"])
  assert.equal(result.total, 24)
})

test("monthly schedules clamp to leap February, common February and a 30-day month", () => {
  for (const [today, expected] of [
    ["2024-02-01", "2024-02-29"],
    ["2026-02-01", "2026-02-28"],
    ["2026-04-01", "2026-04-30"],
  ]) {
    const result = getUpcomingBills([subscription({ dayOfMonth: 31 })], new Date(today))
    assert.deepEqual(result.bills.map((bill) => bill.date), [expected])
  }
})

test("weekly schedules use the startDate anchor, ignore dayOfMonth, and cross months", () => {
  const result = getUpcomingBills([subscription({
    frequency: " weekly ",
    startDate: new Date("2020-01-03T17:00:00Z"),
    dayOfMonth: 31,
  })], now)
  assert.deepEqual(result.bills.map((bill) => bill.date), [
    "2026-10-09", "2026-10-16", "2026-10-23", "2026-10-30", "2026-11-06",
  ])
  assert.equal(result.total, 60)
})

test("yearly schedules use start month and configured day, including leap-day clamping", () => {
  const yearly = subscription({
    frequency: "YEARLY",
    startDate: new Date("2020-02-10T00:00:00Z"),
    dayOfMonth: 29,
  })
  assert.deepEqual(getUpcomingBills([yearly], new Date("2026-02-01")).bills.map((bill) => bill.date), ["2026-02-28"])
  assert.deepEqual(getUpcomingBills([yearly], new Date("2024-02-01")).bills.map((bill) => bill.date), ["2024-02-29"])
  assert.equal(getUpcomingBills([yearly], now).bills.length, 0)
})

test("yearly schedules cross December into their anniversary month", () => {
  const result = getUpcomingBills([subscription({
    frequency: "YEARLY", startDate: new Date("2020-01-20"), dayOfMonth: 5,
  })], new Date("2026-12-20"))
  assert.deepEqual(result.bills.map((bill) => bill.date), ["2027-01-05"])
})

test("inactive, expired, not-yet-started and unsupported schedules are excluded", () => {
  const result = getUpcomingBills([
    subscription({ id: 1, active: false }),
    subscription({ id: 2, endDate: new Date("2026-10-07T23:59:59Z") }),
    subscription({ id: 3, startDate: new Date("2026-11-07") }),
    subscription({ id: 4, frequency: "DAILY" }),
    subscription({ id: 5, startDate: new Date("2026-10-10"), dayOfMonth: 8 }),
    subscription({ id: 6, startDate: new Date("invalid") }),
    subscription({ id: 7, endDate: new Date("invalid") }),
  ], now)
  assert.deepEqual(result.bills, [])
})

test("start and end bounds apply to each occurrence and include their calendar day", () => {
  const result = getUpcomingBills([subscription({
    frequency: "WEEKLY",
    startDate: new Date("2026-10-08T23:00:00Z"),
    endDate: new Date("2026-10-15T01:00:00Z"),
  })], now)
  assert.deepEqual(result.bills.map((bill) => bill.date), ["2026-10-08", "2026-10-15"])
  assert.deepEqual(getUpcomingBills([subscription({
    startDate: new Date("2026-10-09"), endDate: new Date("2026-10-08"),
  })], now).bills, [])
})

test("monthly and yearly occurrences cannot precede startDate or follow endDate", () => {
  for (const frequency of ["MONTHLY", "YEARLY"]) {
    const result = getUpcomingBills([
      subscription({ id: 1, frequency, startDate: new Date("2026-10-10"), dayOfMonth: 8 }),
      subscription({ id: 2, frequency, startDate: new Date("2020-10-01"), endDate: new Date("2026-10-09"), dayOfMonth: 10 }),
    ], now)
    assert.deepEqual(result.bills, [])
  }
})

test("a linked expense suppresses only its subscription on the same calendar day", () => {
  const result = getUpcomingBills([
    subscription({ id: 1, expenses: [{ date: new Date("2026-10-08T23:59:59Z") }] }),
    subscription({ id: 2, expenses: [{ date: new Date("2026-10-07T23:59:59Z") }] }),
    subscription({ id: 3 }),
  ], now)
  assert.deepEqual(result.bills.map((bill) => bill.id), ["2:2026-10-08", "3:2026-10-08"])
  assert.equal(result.total, 24)
})

test("recorded weekly occurrences do not suppress later unpaid occurrences", () => {
  const result = getUpcomingBills([subscription({
    frequency: "WEEKLY", startDate: new Date("2026-10-08"),
    expenses: [{ date: new Date("2026-10-08T06:00:00Z") }],
  })], now)
  assert.deepEqual(result.bills.map((bill) => bill.date), ["2026-10-15", "2026-10-22", "2026-10-29", "2026-11-05"])
})

test("upcoming bills have no row cap and are ordered chronologically", () => {
  const schedules = Array.from({ length: 250 }, (_, index) => subscription({ id: index + 1, dayOfMonth: index % 2 ? 9 : 8 }))
  const result = getUpcomingBills(schedules, now)
  assert.equal(result.bills.length, 250)
  assert.equal(result.total, 3000)
  assert.equal(result.bills[0].date, "2026-10-08")
  assert.equal(result.bills[result.bills.length - 1].date, "2026-10-09")
})

test("categories include budgets or activity, keep net-zero activity, and sort by net spending", () => {
  const categories = [
    { id: 1, name: "Budgeted", color: "#111111", budgets: [{ amount: 100 }] },
    { id: 2, name: "Activity", color: "#222222", budgets: [] },
    { id: 3, name: "Refund", color: "#333333", budgets: [{ amount: 20 }] },
    { id: 4, name: "Unused", color: "#444444", budgets: [] },
    { id: 5, name: "Net zero", color: "#555555", budgets: [] },
    { id: 6, name: "Zero budget", color: "#666666", budgets: [{ amount: 0 }] },
  ]
  const result = getOverviewCategories(categories, new Map([[2, 50], [3, -10], [5, 0]]))
  assert.deepEqual(result.map((category) => category.categoryId), [2, 1, 5, 6, 3])
  assert.deepEqual(result.map((category) => [category.limit, category.remaining]), [
    [null, null], [100, 100], [null, null], [0, 0], [20, 30],
  ])
})

test("calendar results stay identical across server timezones and DST transitions", () => {
  const originalTZ = process.env.TZ
  try {
    for (const timezone of ["UTC", "America/New_York", "Pacific/Honolulu", "Pacific/Kiritimati"]) {
      process.env.TZ = timezone
      const instant = new Date("2026-03-01T00:30:00Z")
      const period = getOverviewPeriod(2026, 3, instant)
      assert.equal(period.elapsedDays, 1, timezone)
      assert.equal(period.isCurrentMonth, true, timezone)
      const result = getUpcomingBills([subscription({
        frequency: "WEEKLY", startDate: new Date("2026-03-01T23:30:00Z"),
      })], instant)
      assert.equal(result.from, "2026-03-01", timezone)
      assert.equal(result.through, "2026-03-30", timezone)
      assert.deepEqual(result.bills.map((bill) => [bill.date, bill.daysUntil]), [
        ["2026-03-01", 0], ["2026-03-08", 7], ["2026-03-15", 14], ["2026-03-22", 21], ["2026-03-29", 28],
      ], timezone)
      assert.equal(getOverviewMonthBounds(2026, 3).start.toISOString(), "2026-03-01T00:00:00.000Z", timezone)
    }
  } finally {
    if (originalTZ === undefined) delete process.env.TZ
    else process.env.TZ = originalTZ
  }
})

test("upcoming dates depend on today rather than the selected reporting period", () => {
  for (const [year, month] of [[2024, 2], [2026, 10], [2027, 1]]) {
    getOverviewPeriod(year, month, now)
    const upcoming = getUpcomingBills([subscription()], now)
    assert.equal(upcoming.from, "2026-10-08")
    assert.equal(upcoming.through, "2026-11-06")
    assert.equal(upcoming.bills[0].date, "2026-10-08")
  }
})
