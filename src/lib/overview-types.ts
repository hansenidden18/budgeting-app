export interface OverviewData {
  period: {
    year: number
    month: number
    daysInMonth: number
    /** Includes today for the current month; zero for a future month. */
    elapsedDays: number
    isCurrentMonth: boolean
    isFutureMonth: boolean
  }
  spending: {
    /** Net spending, including negative reimbursements. */
    spent: number
    dailyAverage: number
    /** Current month: spending estimate. Historical month: actual. Future: null. */
    projectedTotal: number | null
    /** Current month only, over the days remaining including today; never negative. */
    dailyAllowance: number | null
    remaining: number | null
    effectiveLimit: number | null
  }
  upcoming: {
    /** UTC calendar dates, independent of the selected month. */
    from: string
    /** Inclusive final date: today plus 29 days. Day 30 is excluded. */
    through: string
    total: number
    bills: Array<{
      id: string
      subscriptionId: number
      name: string
      amount: number
      date: string
      categoryName: string
      categoryColor: string
      daysUntil: number
    }>
  }
  categories: Array<{
    categoryId: number
    name: string
    color: string
    spent: number
    /** This category's budget for the selected month, without rollover. */
    limit: number | null
    remaining: number | null
  }>
}
