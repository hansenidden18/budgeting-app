"use client"

import { useEffect, useState, useCallback } from "react"
import { Plus, RefreshCw } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/ui/page-header"
import { PageState } from "@/components/ui/page-state"
import { PortfolioSummary } from "@/components/investments/PortfolioSummary"
import { MonthlyPlanCard } from "@/components/investments/MonthlyPlanCard"
import { InvestmentPlanDialog } from "@/components/investments/InvestmentPlanDialog"
import { HoldingsTable } from "@/components/investments/HoldingsTable"
import { InvestmentForm } from "@/components/investments/InvestmentForm"
import { DEFAULT_INVESTMENT_PLAN } from "@/lib/investment-plan"
import { pluralize } from "@/lib/utils"
import type { Investment, InvestmentPlanConfig } from "@/lib/types"

export default function InvestmentsPage() {
  const [investments, setInvestments] = useState<Investment[]>([])
  const [plan, setPlan] = useState<InvestmentPlanConfig>(DEFAULT_INVESTMENT_PLAN)
  const [showAdd, setShowAdd] = useState(false)
  const [showPlanDialog, setShowPlanDialog] = useState(false)
  const [editing, setEditing] = useState<Investment | undefined>()
  const [refreshing, setRefreshing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchInvestments = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [invRes, planRes] = await Promise.all([
        fetch("/api/investments"),
        fetch("/api/investments/plan"),
      ])
      if (!invRes.ok) throw new Error("Investments request failed")
      setInvestments(await invRes.json())
      if (planRes.ok) {
        setPlan(await planRes.json())
      }
    } catch {
      setError("Unable to load investments.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchInvestments()
  }, [fetchInvestments])

  async function handleRefreshPrices() {
    setRefreshing(true)
    try {
      const res = await fetch("/api/investments/refresh-prices", { method: "POST" })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Price refresh failed")
      if (data.updated > 0) {
        toast.success(`Updated ${pluralize(data.updated, "price")}`)
      }
      if (data.errors?.length > 0) {
        for (const err of data.errors) {
          toast.error(`${err.ticker}: ${err.error}`)
        }
      }
      if (data.updated === 0 && (!data.errors || data.errors.length === 0)) {
        toast.info("No investments with tickers to refresh")
      }
      await fetchInvestments()
    } catch {
      toast.error("Failed to refresh prices")
    } finally {
      setRefreshing(false)
    }
  }

  const latestUpdate = investments
    .filter((inv) => inv.priceUpdatedAt)
    .map((inv) => new Date(inv.priceUpdatedAt!).getTime())
    .sort((a, b) => b - a)[0]

  return (
    <div className="page-enter space-y-6">
      <PageHeader
        eyebrow="Portfolio"
        title="Investments"
        description={
          latestUpdate
            ? `Track holdings and returns · Prices updated ${new Date(latestUpdate).toLocaleString()}`
            : "Track holdings, cost basis, and live market returns."
        }
        actions={
          <>
            <Button
              className="h-11 flex-1 rounded-xl sm:flex-none"
              variant="outline"
              onClick={handleRefreshPrices}
              disabled={refreshing}
            >
              <RefreshCw className={`size-4 ${refreshing ? "animate-spin" : ""}`} />
              {refreshing ? "Refreshing..." : "Refresh prices"}
            </Button>
            <Button
              className="h-11 flex-1 rounded-xl sm:flex-none"
              onClick={() => setShowAdd(true)}
            >
              <Plus className="size-4" />
              Add holding
            </Button>
          </>
        }
      />

      <PageState
        loading={loading}
        error={error}
        variant="cards-table"
        onRetry={fetchInvestments}
      />

      {!loading && !error && <PortfolioSummary investments={investments} />}

      {!loading && !error && (
        <MonthlyPlanCard
          plan={plan}
          investments={investments}
          onEditPlan={() => setShowPlanDialog(true)}
        />
      )}

      {!loading && !error && (
        <HoldingsTable
          investments={investments}
          onEdit={(inv) => setEditing(inv)}
          onAdd={() => setShowAdd(true)}
          onRefresh={fetchInvestments}
        />
      )}

      <InvestmentForm
        open={showAdd}
        onOpenChange={setShowAdd}
        onSuccess={fetchInvestments}
      />

      {editing && (
        <InvestmentForm
          investment={editing}
          open={!!editing}
          onOpenChange={(open) => !open && setEditing(undefined)}
          onSuccess={fetchInvestments}
        />
      )}

      <InvestmentPlanDialog
        plan={plan}
        open={showPlanDialog}
        onOpenChange={setShowPlanDialog}
        onSaved={setPlan}
      />
    </div>
  )
}
