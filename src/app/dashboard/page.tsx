"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Plus,
  Settings2,
  TrendingUp,
  Wallet,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { PageHeader } from "@/components/ui/page-header"
import { PeriodFilter } from "@/components/dashboard/PeriodFilter"
import { BudgetDialog } from "@/components/dashboard/BudgetDialog"
import { PageState } from "@/components/ui/page-state"
import { formatCurrency, formatDate, formatDateInput, pluralize } from "@/lib/utils"
import type { DashboardData } from "@/lib/types"
import type { OverviewData } from "@/lib/overview-types"

const MonthlyBarChart = dynamic(() =>
  import("@/components/dashboard/MonthlyBarChart").then((module) => module.MonthlyBarChart)
)
const TrendLineChart = dynamic(() =>
  import("@/components/dashboard/TrendLineChart").then((module) => module.TrendLineChart)
)
const YtdSummaryTable = dynamic(() =>
  import("@/components/dashboard/YtdSummaryTable").then((module) => module.YtdSummaryTable)
)

interface Snapshot {
  dashboard: DashboardData
  overview: OverviewData
}

function expenseLink(year: number, month: number, categoryId?: number) {
  const params = new URLSearchParams({ year: String(year), month: String(month) })
  if (categoryId !== undefined) params.set("categoryIds", String(categoryId))
  return `/expenses?${params}`
}

export default function DashboardPage() {
  const now = new Date()
  const [month, setMonth] = useState(String(now.getMonth() + 1))
  const [year, setYear] = useState(String(now.getFullYear()))
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)
  const [budgetOpen, setBudgetOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [allBills, setAllBills] = useState(false)
  const refresh = () => setRevision((value) => value + 1)

  function addExpense() {
    const today = new Date()
    const selectedDate =
      Number(year) === today.getFullYear() && Number(month) === today.getMonth() + 1
        ? today
        : new Date(Number(year), Number(month) - 1, 1)
    window.dispatchEvent(
      new CustomEvent("budget:quick-add", { detail: { date: formatDateInput(selectedDate) } })
    )
  }

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    async function load() {
      try {
        const [dashboardResponse, overviewResponse] = await Promise.all([
          fetch(`/api/dashboard?year=${year}&month=${month}`, { signal: controller.signal }),
          fetch(`/api/overview?year=${year}&month=${month}`, { signal: controller.signal }),
        ])
        if (!dashboardResponse.ok || !overviewResponse.ok) {
          throw new Error("Unable to load your overview. Please try again.")
        }
        const [dashboard, overview] = await Promise.all([
          dashboardResponse.json(),
          overviewResponse.json(),
        ])
        if (!controller.signal.aborted) setSnapshot({ dashboard, overview })
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Unable to load your overview.")
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [year, month, revision])

  useEffect(() => {
    const onUpdate = () => setRevision((value) => value + 1)
    window.addEventListener("budget:updated", onUpdate)
    return () => window.removeEventListener("budget:updated", onUpdate)
  }, [])

  const overview = snapshot?.overview
  const dashboard = snapshot?.dashboard
  const spending = overview?.spending
  const remaining = spending?.remaining ?? null
  const hasBudget = remaining !== null
  const isOverBudget = hasBudget && remaining! < 0
  const monthLabel = new Date(Number(year), Number(month) - 1, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  })
  const current = overview?.period.isCurrentMonth ?? false
  const percent =
    spending?.effectiveLimit && spending.effectiveLimit > 0
      ? Math.max(0, Math.min(100, (spending.spent / spending.effectiveLimit) * 100))
      : spending && spending.spent > 0 && hasBudget
        ? 100
        : 0
  const change =
    dashboard && dashboard.previousMonthTotal > 0 ? dashboard.monthOverMonthChange : null
  const bills = allBills
    ? (overview?.upcoming.bills ?? [])
    : (overview?.upcoming.bills ?? []).slice(0, 5)
  const highestCategory = Math.max(
    1,
    ...(overview?.categories.map((category) => Math.max(0, category.spent)) ?? [])
  )
  const hasUnlimitedCategories = (overview?.categories ?? []).some(
    (category) => category.limit === null
  )

  return (
    <div className="page-enter space-y-6 lg:space-y-8">
      <PageHeader
        eyebrow="A clearer picture"
        title="Your money at a glance."
        description={`${monthLabel}. A little planning goes a long way.`}
        actions={
          <>
            <PeriodFilter
              month={month}
              year={year}
              onMonthChange={setMonth}
              onYearChange={setYear}
            />
            <Button className="hidden h-11 rounded-xl sm:inline-flex" onClick={addExpense}>
              <Plus className="size-4" />
              Add expense
            </Button>
          </>
        }
      />

      {loading && (
        <div className="grid gap-4 lg:grid-cols-3" role="status" aria-label="Loading overview">
          <span className="sr-only">Loading your overview</span>
          {[0, 1, 2].map((index) => (
            <div key={index} className="h-56 animate-pulse rounded-2xl border bg-card/70" />
          ))}
        </div>
      )}
      {!loading && error && <PageState loading={false} error={error} onRetry={refresh} />}

      {!loading && !error && overview && dashboard && spending && (
        <>
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Monthly summary">
            <div
              className={`${
                isOverBudget ? "budget-hero-over" : "budget-hero"
              } relative flex min-h-56 flex-col justify-between overflow-hidden rounded-2xl p-6 sm:p-7 md:col-span-2 xl:col-span-1`}
            >
              <div className="pointer-events-none absolute -right-12 -top-12 size-52 rounded-full border-[28px] border-white/[0.06]" />
              <div className="relative flex items-center justify-between">
                <p className="eyebrow text-white/80">
                  {hasBudget
                    ? isOverBudget
                      ? "Over your budget"
                      : "Left in your budget"
                    : "Make room for what matters"}
                </p>
                <button
                  type="button"
                  onClick={() => setBudgetOpen(true)}
                  aria-label="Edit monthly budget"
                  className="flex size-10 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20"
                >
                  <Settings2 className="size-4" />
                </button>
              </div>
              {hasBudget ? (
                <>
                  <p className="relative my-4 text-4xl font-semibold leading-none tracking-tight sm:text-[2.75rem] xl:text-4xl">
                    {formatCurrency(Math.abs(remaining!))}
                  </p>
                  <div className="relative space-y-2">
                    <div
                      className="h-1.5 overflow-hidden rounded-full bg-white/20"
                      role="progressbar"
                      aria-label="Monthly budget used"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(percent)}
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isOverBudget ? "bg-amber-200" : "bg-emerald-200"
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <p className="flex flex-wrap justify-between gap-1 text-xs text-white/85">
                      <span>{formatCurrency(spending.spent)} spent</span>
                      <span>{formatCurrency(spending.effectiveLimit ?? 0)} available budget</span>
                    </p>
                    {dashboard.budgetStatus?.rolloverAmount !== 0 &&
                      dashboard.budgetStatus?.rolloverAmount != null && (
                        <p className="text-[11px] text-white/75">
                          Includes {formatCurrency(dashboard.budgetStatus.rolloverAmount)} carried
                          from previous months.
                        </p>
                      )}
                  </div>
                </>
              ) : (
                <>
                  <p className="relative my-4 max-w-xs text-2xl font-medium leading-snug tracking-tight">
                    Give this month a spending plan.
                  </p>
                  <button
                    type="button"
                    onClick={() => setBudgetOpen(true)}
                    className="relative flex min-h-11 w-fit items-center gap-2 text-sm font-medium text-white underline-offset-4 hover:underline"
                  >
                    Set a monthly budget
                    <ArrowRight className="size-4" />
                  </button>
                </>
              )}
            </div>

            <div className="flex min-h-56 flex-col justify-between rounded-2xl border bg-card p-6 sm:p-7">
              <div className="flex items-center justify-between">
                <p className="eyebrow text-muted-foreground">
                  {current ? "Spent this month" : `Spent in ${monthLabel}`}
                </p>
                <span className="flex size-10 items-center justify-center rounded-full bg-muted">
                  <ArrowUpRight className="size-4 text-primary" />
                </span>
              </div>
              <div className="my-4">
                <p className="text-3xl font-semibold tracking-tight sm:text-4xl">
                  {formatCurrency(spending.spent)}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Net expenses, after refunds.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs">
                <span className="text-muted-foreground">
                  {change == null
                    ? "No previous-month comparison"
                    : change === 0
                      ? "Same charges as previous month"
                      : `${Math.abs(change).toFixed(0)}% ${change > 0 ? "more" : "less"} vs previous month`}
                </span>
                <Link
                  href={expenseLink(Number(year), Number(month))}
                  className="flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  View activity
                  <ArrowRight className="size-3" />
                </Link>
              </div>
            </div>

            <div className="flex min-h-56 flex-col justify-between rounded-2xl border bg-card p-6 sm:p-7">
              <div className="flex items-center justify-between">
                <p className="eyebrow text-muted-foreground">
                  {current ? "At your current pace" : "Spending outlook"}
                </p>
                <span className="flex size-10 items-center justify-center rounded-full bg-warning/15">
                  <TrendingUp className="size-4 text-warning" />
                </span>
              </div>
              <div className="my-4">
                {spending.projectedTotal == null ? (
                  <p className="text-xl font-medium tracking-tight text-muted-foreground">
                    Not yet available
                  </p>
                ) : (
                  <p className="text-3xl font-semibold tracking-tight sm:text-4xl">
                    {formatCurrency(spending.projectedTotal)}
                  </p>
                )}
                <p className="mt-2 text-xs text-muted-foreground">
                  {current
                    ? `Estimated month-end total based on ${pluralize(overview.period.elapsedDays, "day")} so far.`
                    : overview.period.isFutureMonth
                      ? "A projection is available once the month starts."
                      : "Recorded total for this completed month."}
                </p>
              </div>
              <div className="border-t pt-3 text-xs text-muted-foreground">
                {current && spending.dailyAllowance !== null ? (
                  <>
                    <span className="font-semibold text-primary">
                      {formatCurrency(Math.max(0, spending.dailyAllowance))} / day
                    </span>{" "}
                    left in your budget, before upcoming bills.
                  </>
                ) : (
                  <>
                    {formatCurrency(spending.dailyAverage)} daily average
                    {current ? " so far" : ""}.
                  </>
                )}
              </div>
            </div>
          </section>

          {current && (
            <p className="-mt-2 flex items-center gap-2 text-xs text-muted-foreground">
              <span className="size-1.5 shrink-0 rounded-full bg-primary" />
              Forecast follows spending recorded so far. Upcoming bills are shown separately.
            </p>
          )}

          <div className="grid items-start gap-6 xl:grid-cols-[1.35fr_1fr]">
            <section className="rounded-2xl border bg-card" aria-labelledby="category-heading">
              <div className="flex items-center justify-between gap-3 border-b px-5 py-4 sm:px-6">
                <div>
                  <h2 id="category-heading" className="font-semibold tracking-tight">
                    Where your money goes
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Select a category to explore its expenses.
                    {hasUnlimitedCategories && " Uncapped bars scale to your highest category."}
                  </p>
                </div>
                <Link
                  href="/categories"
                  className="shrink-0 text-xs font-medium text-primary hover:underline"
                >
                  Set limits
                </Link>
              </div>
              <div className="space-y-1 p-3 sm:p-4">
                {overview.categories.length === 0 ? (
                  <div className="py-12 text-center">
                    <Wallet className="mx-auto mb-3 size-7 text-muted-foreground" />
                    <p className="text-sm font-medium">A fresh start for this month.</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Add an expense to see your spending take shape.
                    </p>
                  </div>
                ) : (
                  overview.categories.map((category) => {
                    const over = category.remaining !== null && category.remaining < 0
                    const near =
                      category.limit !== null &&
                      category.spent >= category.limit * 0.8 &&
                      !over
                    const width = Math.max(
                      0,
                      Math.min(
                        100,
                        category.limit !== null && category.limit > 0
                          ? (category.spent / category.limit) * 100
                          : (category.spent / highestCategory) * 100
                      )
                    )
                    return (
                      <Link
                        key={category.categoryId}
                        href={expenseLink(Number(year), Number(month), category.categoryId)}
                        className="group block rounded-xl p-3 transition-colors hover:bg-muted/60"
                      >
                        <div className="mb-2 flex items-center justify-between gap-3">
                          <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                            <span
                              className="size-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: category.color }}
                            />
                            <span className="truncate">{category.name}</span>
                          </span>
                          <span className="shrink-0 text-sm font-semibold">
                            {formatCurrency(category.spent)}
                            <ArrowUpRight className="ml-1.5 inline size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                          </span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                          <div
                            className={`h-full rounded-full ${
                              over
                                ? "bg-destructive"
                                : near
                                  ? "bg-warning"
                                  : "bg-primary/70"
                            }`}
                            style={{ width: `${width}%` }}
                          />
                        </div>
                        {category.limit !== null && (
                          <div className="mt-1.5 flex justify-between gap-2 text-[11px]">
                            <span className="text-muted-foreground">
                              {formatCurrency(category.limit)} limit
                            </span>
                            <span
                              className={
                                over
                                  ? "font-medium text-destructive"
                                  : near
                                    ? "font-medium text-warning"
                                    : "text-muted-foreground"
                              }
                            >
                              {over
                                ? `${formatCurrency(Math.abs(category.remaining ?? 0))} over limit`
                                : `${formatCurrency(category.remaining ?? 0)} left${
                                    near ? " · nearing limit" : ""
                                  }`}
                            </span>
                          </div>
                        )}
                      </Link>
                    )
                  })
                )}
              </div>
            </section>

            <section className="rounded-2xl border bg-card" aria-labelledby="bills-heading">
              <div className="flex items-center justify-between gap-3 border-b px-5 py-4 sm:px-6">
                <div>
                  <h2 id="bills-heading" className="font-semibold tracking-tight">
                    Coming up
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Unrecorded recurring bills in the next 30 days.
                  </p>
                </div>
                <CalendarDays className="size-5 shrink-0 text-muted-foreground" />
              </div>
              <div className="px-5 pb-5 sm:px-6">
                <div className="flex items-baseline justify-between gap-3 py-4">
                  <p className="text-2xl font-semibold tracking-tight">
                    {formatCurrency(overview.upcoming.total)}
                  </p>
                  <span className="text-xs text-muted-foreground">
                    {pluralize(overview.upcoming.bills.length, "upcoming bill")}
                  </span>
                </div>
                <div className="divide-y">
                  {bills.map((bill) => (
                    <Link
                      href="/subscriptions"
                      key={bill.id}
                      className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-muted/50"
                    >
                      <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-muted text-xs">
                        <span className="text-[9px] font-semibold uppercase text-muted-foreground">
                          {new Date(bill.date).toLocaleDateString("en-US", {
                            month: "short",
                            timeZone: "UTC",
                          })}
                        </span>
                        <span className="text-sm font-semibold">
                          {new Date(bill.date).getUTCDate()}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{bill.name}</p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {bill.categoryName}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-semibold">{formatCurrency(bill.amount)}</p>
                        <p
                          className={`mt-0.5 text-[11px] ${
                            bill.daysUntil <= 3
                              ? "font-medium text-warning"
                              : "text-muted-foreground"
                          }`}
                        >
                          {bill.daysUntil === 0
                            ? "Today"
                            : bill.daysUntil === 1
                              ? "Tomorrow"
                              : `In ${bill.daysUntil} days`}
                        </p>
                      </div>
                    </Link>
                  ))}
                  {bills.length === 0 && (
                    <div className="py-6 text-center">
                      <p className="text-sm font-medium">Nothing scheduled here.</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Add recurring bills to plan ahead.
                      </p>
                    </div>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                  <Link
                    href="/subscriptions"
                    className="flex min-h-8 items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                  >
                    Manage recurring bills
                    <ArrowRight className="size-3" />
                  </Link>
                  {overview.upcoming.bills.length > 5 && (
                    <button
                      type="button"
                      className="min-h-8 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
                      onClick={() => setAllBills((value) => !value)}
                    >
                      {allBills ? "Show fewer" : "Show all bills"}
                    </button>
                  )}
                </div>
              </div>
            </section>
          </div>

          <section className="rounded-2xl border bg-card" aria-labelledby="recent-heading">
            <div className="flex items-center justify-between gap-3 border-b px-5 py-4 sm:px-6">
              <div>
                <h2 id="recent-heading" className="font-semibold tracking-tight">
                  Recent activity
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Your latest entries in {monthLabel}.
                </p>
              </div>
              <Link
                href={expenseLink(Number(year), Number(month))}
                className="flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
              >
                View all
                <ArrowRight className="size-3" />
              </Link>
            </div>
            <div className="divide-y px-3 sm:px-4">
              {dashboard.recentExpenses.map((expense) => (
                <Link
                  key={expense.id}
                  href={`${expenseLink(Number(year), Number(month))}&expense=${expense.id}`}
                  className="flex min-h-16 items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-muted/50 sm:gap-4"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted">
                    {expense.amount < 0 ? (
                      <ArrowDownLeft className="size-4 text-positive" />
                    ) : (
                      <ArrowUpRight className="size-4 text-muted-foreground" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {expense.description}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {expense.category.name}
                      <span className="sm:hidden"> · {formatDate(expense.date)}</span>
                    </span>
                  </span>
                  <span className="hidden text-xs text-muted-foreground sm:block">
                    {formatDate(expense.date)}
                  </span>
                  <span
                    className={`shrink-0 text-right text-sm font-semibold sm:w-28 ${
                      expense.amount < 0 ? "text-positive" : ""
                    }`}
                  >
                    {formatCurrency(expense.amount)}
                  </span>
                </Link>
              ))}
              {dashboard.recentExpenses.length === 0 && (
                <div className="py-10 text-center">
                  <p className="text-sm text-muted-foreground">
                    No activity for this month yet.
                  </p>
                  <Button variant="link" className="mt-1" onClick={addExpense}>
                    Add your first expense
                    <Plus className="size-3" />
                  </Button>
                </div>
              )}
            </div>
          </section>

          <section aria-label="Spending history">
            <button
              type="button"
              className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border bg-card px-5 py-3.5 text-left transition-colors hover:bg-muted/40"
              aria-expanded={historyOpen}
              aria-controls="spending-history"
              onClick={() => setHistoryOpen((value) => !value)}
            >
              <span>
                <span className="block text-sm font-semibold tracking-tight">
                  Look at the bigger picture
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  Monthly trends, category history, and your year in review.
                </span>
              </span>
              <ChevronDown
                className={`size-4 shrink-0 text-muted-foreground transition-transform ${
                  historyOpen ? "rotate-180" : ""
                }`}
              />
            </button>
            {historyOpen && (
              <div id="spending-history" className="mt-5 space-y-5">
                <div className="grid gap-5 xl:grid-cols-2">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Monthly spending trend</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <TrendLineChart
                        data={dashboard.monthlyTotals}
                        budgetLimit={dashboard.budgetStatus?.baseLimit}
                      />
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Spending by category</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <MonthlyBarChart
                        data={dashboard.monthlyByCategory}
                        categoryNames={dashboard.categoryNames}
                        categoryColors={dashboard.categoryColors}
                      />
                    </CardContent>
                  </Card>
                </div>
                <Card className="overflow-hidden py-0">
                  <CardHeader className="border-b py-5">
                    <CardTitle className="text-base">Year to date · {year}</CardTitle>
                  </CardHeader>
                  <CardContent className="overflow-x-auto p-0">
                    <YtdSummaryTable ytdTable={dashboard.ytdTable} />
                  </CardContent>
                </Card>
              </div>
            )}
          </section>
        </>
      )}

      <BudgetDialog
        open={budgetOpen}
        onOpenChange={setBudgetOpen}
        year={Number(year)}
        month={Number(month)}
        currentBudget={dashboard?.budgetStatus ?? null}
        onSave={refresh}
      />
    </div>
  )
}
