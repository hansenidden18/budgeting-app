"use client"

import { Briefcase, Percent, TrendingUp } from "lucide-react"
import { StatCard } from "@/components/ui/stat-card"
import { formatCurrency, pluralize } from "@/lib/utils"
import type { Investment } from "@/lib/types"

interface PortfolioSummaryProps {
  investments: Investment[]
}

export function PortfolioSummary({ investments }: PortfolioSummaryProps) {
  const totalValue = investments.reduce((sum, inv) => sum + (inv.marketValue ?? 0), 0)
  const totalGainLoss = investments.reduce((sum, inv) => sum + (inv.gainLossDollar ?? 0), 0)
  const totalCost = investments.reduce((sum, inv) => {
    if (inv.quantity != null) return sum + inv.quantity * inv.avgBuyPrice
    return sum + inv.avgBuyPrice
  }, 0)
  const totalPct = totalCost > 0 ? (totalGainLoss / totalCost) * 100 : 0

  return (
    <section className="grid gap-4 sm:grid-cols-3" aria-label="Portfolio summary">
      <StatCard
        label="Portfolio value"
        value={formatCurrency(totalValue)}
        subtitle={pluralize(investments.length, "holding")}
        icon={<Briefcase className="size-4" />}
      />
      <StatCard
        label="Total gain / loss"
        value={`${totalGainLoss >= 0 ? "+" : ""}${formatCurrency(totalGainLoss)}`}
        valueClassName={totalGainLoss >= 0 ? "text-positive" : "text-destructive"}
        subtitle="Compared to cost basis."
        icon={<TrendingUp className="size-4" />}
      />
      <StatCard
        label="Overall return"
        value={`${totalPct >= 0 ? "+" : ""}${totalPct.toFixed(2)}%`}
        valueClassName={totalPct >= 0 ? "text-positive" : "text-destructive"}
        subtitle={`Cost basis ${formatCurrency(totalCost)}`}
        icon={<Percent className="size-4" />}
      />
    </section>
  )
}
