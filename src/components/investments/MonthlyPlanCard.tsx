"use client"

import { useMemo, useState } from "react"
import { ArrowRight, Settings2, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  computeMonthlyRecommendation,
  getMonthlyContributionForYear,
} from "@/lib/investment-plan"
import { formatCurrency } from "@/lib/utils"
import type { Investment, InvestmentPlanConfig } from "@/lib/types"

const TARGET_COLORS = ["#0f766e", "#2563eb", "#d97706", "#7c3aed", "#db2777", "#16a34a"]

interface MonthlyPlanCardProps {
  plan: InvestmentPlanConfig
  investments: Investment[]
  onEditPlan: () => void
}

function formatUnits(units: number): string {
  if (units >= 10) return units.toFixed(2)
  if (units >= 1) return units.toFixed(3)
  return units.toFixed(5)
}

export function MonthlyPlanCard({ plan, investments, onEditPlan }: MonthlyPlanCardProps) {
  const currentYear = new Date().getFullYear()
  const [selectedYear, setSelectedYear] = useState<number>(currentYear)

  const yearOptions = useMemo(() => {
    const start = Math.min(plan.baseYear, currentYear)
    const end = Math.max(plan.baseYear + 4, currentYear + 3)
    const list: number[] = []
    for (let y = start; y <= end; y++) list.push(y)
    return list
  }, [plan.baseYear, currentYear])

  const recommendation = useMemo(
    () => computeMonthlyRecommendation(plan, investments, selectedYear),
    [plan, investments, selectedYear]
  )

  const stepPreviewYears = [selectedYear, selectedYear + 1, selectedYear + 2]

  return (
    <section
      className="overflow-hidden rounded-2xl border bg-card"
      aria-labelledby="monthly-plan-heading"
    >
      <div className="flex flex-col gap-3 border-b px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="eyebrow flex items-center gap-1.5 text-primary">
            <Sparkles className="size-3.5" aria-hidden="true" />
            Monthly investment plan
          </p>
          <h2 id="monthly-plan-heading" className="mt-1 font-semibold tracking-tight">
            Suggested split for {selectedYear}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {formatCurrency(plan.baseMonthlyAmount)}/mo in {plan.baseYear} with +
            {plan.annualIncreaseRate}% yearly step-up.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Select
            value={String(selectedYear)}
            onValueChange={(value) => setSelectedYear(Number(value))}
          >
            <SelectTrigger className="h-10 w-24 rounded-xl" aria-label="Projection year">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {yearOptions.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant="outline"
            className="h-10 rounded-xl"
            onClick={onEditPlan}
          >
            <Settings2 className="size-4" aria-hidden="true" />
            Edit plan
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-4 border-b bg-muted/35 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="text-xs text-muted-foreground">Monthly target ({selectedYear})</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">
            {formatCurrency(recommendation.monthlyAmount)}
            <span className="ml-1.5 text-sm font-normal text-muted-foreground">/ month</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {stepPreviewYears.map((y, idx) => (
            <button
              key={y}
              type="button"
              onClick={() => setSelectedYear(y)}
              className={`rounded-xl border px-3 py-1.5 text-left transition-colors ${
                y === selectedYear
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              <span className="block text-[10px] font-semibold uppercase tracking-wider">
                {y}
                {idx === 0 ? " · active" : ""}
              </span>
              <span className="text-xs font-semibold tabular-nums">
                {formatCurrency(getMonthlyContributionForYear(plan, y))}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y px-5 sm:px-6">
        {recommendation.items.map((item, index) => {
          const color = TARGET_COLORS[index % TARGET_COLORS.length]
          const hasHoldings = recommendation.trackedTotal > 0
          const overweight = hasHoldings && item.driftPercent > 0.5
          const underweight = hasHoldings && item.driftPercent < -0.5

          return (
            <div
              key={`${item.label}-${index}`}
              className="grid gap-3 py-4 sm:grid-cols-[1.1fr_1.4fr_auto] sm:items-center sm:gap-5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: color }}
                    aria-hidden="true"
                  />
                  <span className="truncate text-sm font-semibold">{item.label}</span>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                    Target {item.targetPercent}%
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                  {item.matchedHoldingsCount > 0
                    ? `Current: ${formatCurrency(item.currentValue)}`
                    : "No matching holding yet ($0.00)"}
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                  <span className="inline-flex items-center gap-1 text-muted-foreground">
                    <span>{item.currentPercent.toFixed(1)}%</span>
                    <ArrowRight className="size-3" aria-hidden="true" />
                    <span className="font-medium text-foreground">
                      {item.projectedPercent.toFixed(1)}%
                    </span>
                  </span>
                  {hasHoldings && (
                    <span
                      className={`text-[11px] font-medium ${
                        overweight
                          ? "text-warning"
                          : underweight
                            ? "text-primary"
                            : "text-positive"
                      }`}
                    >
                      {overweight
                        ? `+${item.driftPercent.toFixed(1)}% overweight`
                        : underweight
                          ? `${item.driftPercent.toFixed(1)}% underweight`
                          : "On target"}
                    </span>
                  )}
                </div>

                <div className="relative h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, item.projectedPercent)}%`,
                      backgroundColor: color,
                      opacity: 0.35,
                    }}
                  />
                  <div
                    className="absolute inset-y-0 left-0 rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, item.currentPercent)}%`,
                      backgroundColor: color,
                    }}
                  />
                  <div
                    className="absolute inset-y-0 w-0.5 bg-foreground/60"
                    style={{ left: `${Math.min(99, item.targetPercent)}%` }}
                    title={`Target ${item.targetPercent}%`}
                  />
                </div>
              </div>

              <div className="flex items-baseline justify-between gap-2 sm:block sm:min-w-28 sm:text-right">
                <p className="text-xs text-muted-foreground sm:hidden">Put this month</p>
                <div>
                  <p
                    className={`text-base font-semibold tabular-nums ${
                      item.recommendedAmount > 0 ? "text-primary" : "text-muted-foreground"
                    }`}
                  >
                    {formatCurrency(item.recommendedAmount)}
                  </p>
                  {item.estimatedUnits !== null ? (
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      ≈ {formatUnits(item.estimatedUnits)} units
                    </p>
                  ) : item.recommendedAmount === 0 && overweight ? (
                    <p className="text-[11px] text-muted-foreground">Hold (overweight)</p>
                  ) : null}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <div className="border-t bg-muted/20 px-5 py-3 text-xs text-muted-foreground sm:px-6">
        {recommendation.untrackedTotal > 0 ? (
          <span>
            Buy-only rebalancing across tracked focus holdings (
            {formatCurrency(recommendation.trackedTotal)}). Other holdings (
            {formatCurrency(recommendation.untrackedTotal)}) are excluded.
          </span>
        ) : (
          <span>
            Buy-only rebalancing directs this month&apos;s{" "}
            {formatCurrency(recommendation.monthlyAmount)} toward underweight targets without
            selling.
          </span>
        )}
      </div>
    </section>
  )
}
