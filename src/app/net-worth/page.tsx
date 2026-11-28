"use client"

import { useEffect, useState, useCallback } from "react"
import Link from "next/link"
import { ArrowRight, Landmark, Pencil, Plus, Trash2, TrendingUp, Wallet } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { CategoryBadge } from "@/components/ui/category-badge"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { PageState } from "@/components/ui/page-state"
import { StatCard } from "@/components/ui/stat-card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { AccountForm } from "@/components/net-worth/AccountForm"
import { formatCurrency, pluralize } from "@/lib/utils"
import type { Account, Investment } from "@/lib/types"

const TYPE_LABELS: Record<string, string> = {
  CHECKING: "Checking",
  SAVINGS: "Savings",
  CASH: "Cash",
}

const TYPE_COLORS: Record<string, string> = {
  CHECKING: "#3b82f6",
  SAVINGS: "#16a34a",
  CASH: "#d97706",
}

export default function NetWorthPage() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [investments, setInvestments] = useState<Investment[]>([])
  const [showAdd, setShowAdd] = useState(false)
  const [editing, setEditing] = useState<Account | undefined>()
  const [deleting, setDeleting] = useState<Account | null>(null)
  const [deletePending, setDeletePending] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [accountsRes, investmentsRes] = await Promise.all([
        fetch("/api/accounts"),
        fetch("/api/investments"),
      ])
      if (!accountsRes.ok || !investmentsRes.ok) throw new Error("Net worth request failed")
      const [accountsData, investmentsData] = await Promise.all([
        accountsRes.json(),
        investmentsRes.json(),
      ])
      setAccounts(accountsData)
      setInvestments(investmentsData)
    } catch {
      setError("Unable to load net worth data.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchData()
  }, [fetchData])

  async function confirmDeleteAccount() {
    if (!deleting || deletePending) return
    setDeletePending(true)
    try {
      const res = await fetch(`/api/accounts/${deleting.id}`, { method: "DELETE" })
      if (res.ok) {
        toast.success("Account deleted")
        setDeleting(null)
        void fetchData()
      } else {
        toast.error("Delete failed")
      }
    } finally {
      setDeletePending(false)
    }
  }

  const cashTotal = accounts.reduce((sum, a) => sum + a.balance, 0)
  const investmentTotal = investments.reduce((sum, inv) => sum + (inv.marketValue ?? 0), 0)
  const netWorth = cashTotal + investmentTotal
  const positiveAssets = Math.max(0, cashTotal) + Math.max(0, investmentTotal)
  const cashPct = positiveAssets > 0 ? (Math.max(0, cashTotal) / positiveAssets) * 100 : 0
  const investPct = positiveAssets > 0 ? (Math.max(0, investmentTotal) / positiveAssets) * 100 : 0

  return (
    <div className="page-enter space-y-6">
      <PageHeader
        eyebrow="Balances"
        title="Net worth"
        description="Your cash, bank accounts, and investments in one place."
        actions={
          <Button className="h-11 w-full rounded-xl sm:w-auto" onClick={() => setShowAdd(true)}>
            <Plus className="size-4" />
            Add account
          </Button>
        }
      />

      <PageState loading={loading} error={error} variant="cards-table" onRetry={fetchData} />

      {!loading && !error && (
        <>
          <section className="grid gap-4 sm:grid-cols-3" aria-label="Net worth summary">
            <StatCard
              label="Total net worth"
              value={formatCurrency(netWorth)}
              valueClassName={netWorth >= 0 ? "text-positive" : "text-destructive"}
              subtitle="Cash & bank plus current portfolio value."
              icon={<Wallet className="size-4" />}
            />
            <StatCard
              label="Cash & bank"
              value={formatCurrency(cashTotal)}
              subtitle={pluralize(accounts.length, "account")}
              icon={<Landmark className="size-4" />}
            />
            <StatCard
              label="Investments"
              value={formatCurrency(investmentTotal)}
              subtitle={pluralize(investments.length, "holding")}
              icon={<TrendingUp className="size-4" />}
              footer={
                <Link
                  href="/investments"
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  View portfolio
                  <ArrowRight className="size-3" />
                </Link>
              }
            />
          </section>

          {positiveAssets > 0 && (
            <section className="rounded-2xl border bg-card p-5 sm:p-6" aria-label="Asset allocation">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold tracking-tight">Asset allocation</h2>
                <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-primary" />
                    Cash & bank ({cashPct.toFixed(0)}%)
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-primary/35" />
                    Investments ({investPct.toFixed(0)}%)
                  </span>
                </div>
              </div>
              <div className="flex h-2.5 overflow-hidden rounded-full bg-muted">
                {cashPct > 0 && (
                  <div className="h-full bg-primary transition-all" style={{ width: `${cashPct}%` }} />
                )}
                {investPct > 0 && (
                  <div
                    className="h-full bg-primary/35 transition-all"
                    style={{ width: `${investPct}%` }}
                  />
                )}
              </div>
            </section>
          )}

          <section className="overflow-hidden rounded-2xl border bg-card" aria-labelledby="accounts-heading">
            <div className="flex items-center justify-between border-b px-5 py-4 sm:px-6">
              <div>
                <h2 id="accounts-heading" className="font-semibold tracking-tight">
                  Bank accounts
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Checking, savings, and cash balances.
                </p>
              </div>
            </div>

            {accounts.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Landmark className="size-5" />}
                  title="No accounts yet"
                  description="Add a checking, savings, or cash account to track your net worth."
                  action={
                    <Button className="h-11 rounded-xl" onClick={() => setShowAdd(true)}>
                      <Plus className="size-4" />
                      Add account
                    </Button>
                  }
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/35 hover:bg-muted/35">
                    <TableHead className="px-5 sm:px-6">Account</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                    <TableHead className="w-28 pr-4 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {accounts.map((account) => (
                    <TableRow key={account.id}>
                      <TableCell className="px-5 font-medium sm:px-6">{account.name}</TableCell>
                      <TableCell>
                        <CategoryBadge
                          label={TYPE_LABELS[account.type] ?? account.type}
                          color={TYPE_COLORS[account.type] ?? "#64748b"}
                        />
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatCurrency(account.balance)}
                      </TableCell>
                      <TableCell className="pr-4">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-10 rounded-xl"
                            onClick={() => setEditing(account)}
                            aria-label={`Edit ${account.name}`}
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-10 rounded-xl text-destructive hover:text-destructive"
                            onClick={() => setDeleting(account)}
                            aria-label={`Delete ${account.name}`}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </section>
        </>
      )}

      <AccountForm open={showAdd} onOpenChange={setShowAdd} onSuccess={fetchData} />

      {editing && (
        <AccountForm
          account={editing}
          open={!!editing}
          onOpenChange={(open) => !open && setEditing(undefined)}
          onSuccess={fetchData}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete account?"
        description={
          deleting
            ? `This will remove "${deleting.name}" from your net worth calculation.`
            : ""
        }
        confirmLabel="Delete"
        destructive
        loading={deletePending}
        onConfirm={confirmDeleteAccount}
      />
    </div>
  )
}
