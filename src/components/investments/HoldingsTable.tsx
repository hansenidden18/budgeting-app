"use client"

import { useState } from "react"
import { Pencil, Plus, Trash2, TrendingUp } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { CategoryBadge } from "@/components/ui/category-badge"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { EmptyState } from "@/components/ui/empty-state"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatCurrency } from "@/lib/utils"
import type { Investment } from "@/lib/types"
import { ASSET_TYPE_LABELS } from "@/lib/types"

const ASSET_COLORS: Record<string, string> = {
  STOCK: "#3b82f6",
  CRYPTO: "#d97706",
  ETF: "#16a34a",
  BOND: "#6366f1",
  PRIVATE_EQUITY: "#db2777",
  OTHER: "#64748b",
}

interface HoldingsTableProps {
  investments: Investment[]
  onEdit: (inv: Investment) => void
  onAdd?: () => void
  onRefresh: () => void
}

export function HoldingsTable({ investments, onEdit, onAdd, onRefresh }: HoldingsTableProps) {
  const [deleting, setDeleting] = useState<Investment | null>(null)
  const [deletePending, setDeletePending] = useState(false)

  async function confirmDeleteHolding() {
    if (!deleting || deletePending) return
    setDeletePending(true)
    try {
      const res = await fetch(`/api/investments/${deleting.id}`, { method: "DELETE" })
      if (res.ok) {
        toast.success("Holding deleted")
        setDeleting(null)
        onRefresh()
      } else {
        toast.error("Delete failed")
      }
    } finally {
      setDeletePending(false)
    }
  }

  if (investments.length === 0) {
    return (
      <EmptyState
        icon={<TrendingUp className="size-5" />}
        title="No holdings yet"
        description="Add a stock, ETF, crypto, or private asset to track your portfolio."
        action={
          onAdd && (
            <Button className="h-11 rounded-xl" onClick={onAdd}>
              <Plus className="size-4" />
              Add holding
            </Button>
          )
        }
      />
    )
  }

  return (
    <>
      <div className="space-y-3 lg:hidden">
        {investments.map((inv) => {
          const color = ASSET_COLORS[inv.assetType] ?? "#64748b"
          const pct = inv.gainLossPercent
          const gl = inv.gainLossDollar ?? 0
          return (
            <div key={inv.id} className="rounded-2xl border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{inv.name}</p>
                  {inv.ticker && <p className="text-xs text-muted-foreground">{inv.ticker}</p>}
                </div>
                <CategoryBadge
                  label={ASSET_TYPE_LABELS[inv.assetType as keyof typeof ASSET_TYPE_LABELS]}
                  color={color}
                />
              </div>

              <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Market value</p>
                  <p className="font-semibold tabular-nums">
                    {formatCurrency(inv.marketValue ?? 0)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Gain/Loss</p>
                  <p
                    className={`font-medium tabular-nums ${
                      gl >= 0 ? "text-positive" : "text-destructive"
                    }`}
                  >
                    {gl >= 0 ? "+" : ""}
                    {formatCurrency(gl)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Return</p>
                  <p
                    className={`font-medium tabular-nums ${
                      pct == null
                        ? "text-muted-foreground"
                        : pct >= 0
                          ? "text-positive"
                          : "text-destructive"
                    }`}
                  >
                    {pct == null ? "N/A" : `${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`}
                  </p>
                </div>
              </div>

              <p className="mt-3 text-xs text-muted-foreground tabular-nums">
                Avg buy {formatCurrency(inv.avgBuyPrice)} · Current{" "}
                {formatCurrency(inv.currentPrice)}
                {inv.quantity != null && ` · Qty ${inv.quantity}`}
              </p>

              <div className="mt-4 flex justify-end gap-1 border-t pt-2.5">
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-10 rounded-xl"
                  onClick={() => onEdit(inv)}
                  aria-label={`Edit ${inv.name}`}
                >
                  <Pencil className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-10 rounded-xl text-destructive hover:text-destructive"
                  onClick={() => setDeleting(inv)}
                  aria-label={`Delete ${inv.name}`}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
          )
        })}
      </div>

      <div className="hidden overflow-hidden rounded-2xl border bg-card lg:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/35 hover:bg-muted/35">
              <TableHead className="px-5">Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Avg buy</TableHead>
              <TableHead className="text-right">Current</TableHead>
              <TableHead className="text-right">Qty</TableHead>
              <TableHead className="text-right">Market value</TableHead>
              <TableHead className="text-right">Gain/Loss</TableHead>
              <TableHead className="text-right">Return</TableHead>
              <TableHead className="w-28 pr-4 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {investments.map((inv) => {
              const pct = inv.gainLossPercent
              const gl = inv.gainLossDollar ?? 0
              return (
                <TableRow key={inv.id}>
                  <TableCell className="px-5 font-medium">
                    <div>{inv.name}</div>
                    {inv.ticker && (
                      <div className="text-xs text-muted-foreground">{inv.ticker}</div>
                    )}
                  </TableCell>
                  <TableCell>
                    <CategoryBadge
                      label={ASSET_TYPE_LABELS[inv.assetType as keyof typeof ASSET_TYPE_LABELS]}
                      color={ASSET_COLORS[inv.assetType] ?? "#64748b"}
                    />
                  </TableCell>
                  <TableCell className="text-right text-sm tabular-nums text-muted-foreground">
                    {formatCurrency(inv.avgBuyPrice)}
                  </TableCell>
                  <TableCell className="text-right text-sm tabular-nums text-muted-foreground">
                    {formatCurrency(inv.currentPrice)}
                  </TableCell>
                  <TableCell className="text-right text-sm tabular-nums text-muted-foreground">
                    {inv.quantity != null ? inv.quantity : "—"}
                  </TableCell>
                  <TableCell className="text-right text-sm font-semibold tabular-nums">
                    {formatCurrency(inv.marketValue ?? 0)}
                  </TableCell>
                  <TableCell
                    className={`text-right text-sm font-medium tabular-nums ${
                      gl >= 0 ? "text-positive" : "text-destructive"
                    }`}
                  >
                    {gl >= 0 ? "+" : ""}
                    {formatCurrency(gl)}
                  </TableCell>
                  <TableCell
                    className={`text-right text-sm font-medium tabular-nums ${
                      pct == null
                        ? "text-muted-foreground"
                        : pct >= 0
                          ? "text-positive"
                          : "text-destructive"
                    }`}
                  >
                    {pct == null ? "N/A" : `${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`}
                  </TableCell>
                  <TableCell className="pr-4">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-10 rounded-xl"
                        onClick={() => onEdit(inv)}
                        aria-label={`Edit ${inv.name}`}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-10 rounded-xl text-destructive hover:text-destructive"
                        onClick={() => setDeleting(inv)}
                        aria-label={`Delete ${inv.name}`}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete holding?"
        description={
          deleting
            ? `This will permanently remove "${deleting.name}" from your portfolio.`
            : ""
        }
        confirmLabel="Delete"
        destructive
        loading={deletePending}
        onConfirm={confirmDeleteHolding}
      />
    </>
  )
}
