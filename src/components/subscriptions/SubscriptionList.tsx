"use client"

import { useRef, useState } from "react"
import { Pencil, Plus, Repeat, Trash2 } from "lucide-react"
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
import type { Subscription } from "@/lib/types"

const FREQ_LABELS: Record<string, string> = {
  MONTHLY: "Monthly",
  YEARLY: "Yearly",
  WEEKLY: "Weekly",
}

interface SubscriptionListProps {
  subscriptions: Subscription[]
  onEdit: (sub: Subscription) => void
  onAdd?: () => void
  onRefresh: () => void
}

export function SubscriptionList({
  subscriptions,
  onEdit,
  onAdd,
  onRefresh,
}: SubscriptionListProps) {
  const [pendingIds, setPendingIds] = useState<Set<number>>(new Set())
  const [deleting, setDeleting] = useState<Subscription | null>(null)
  const pendingRef = useRef(new Set<number>())

  async function update(sub: Subscription, action: "delete" | "toggle") {
    if (pendingRef.current.has(sub.id)) return
    pendingRef.current.add(sub.id)
    setPendingIds(new Set(pendingRef.current))
    try {
      const res = await fetch(
        `/api/subscriptions/${sub.id}`,
        action === "delete"
          ? { method: "DELETE" }
          : {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ active: !sub.active }),
            }
      )
      if (!res.ok) throw new Error("Request failed")
      if (action === "delete") setDeleting(null)
      toast.success(
        action === "delete"
          ? "Subscription deleted"
          : sub.active
            ? "Subscription paused"
            : "Subscription activated"
      )
      onRefresh()
    } catch {
      toast.error(
        `Unable to ${action === "delete" ? "delete" : "update"} ${sub.name}. Please try again.`
      )
    } finally {
      pendingRef.current.delete(sub.id)
      setPendingIds(new Set(pendingRef.current))
    }
  }

  if (subscriptions.length === 0) {
    return (
      <EmptyState
        icon={<Repeat className="size-5" />}
        title="No subscriptions yet"
        description="Add a recurring bill or subscription to track monthly commitments."
        action={
          onAdd && (
            <Button className="h-11 rounded-xl" onClick={onAdd}>
              <Plus className="size-4" />
              Add subscription
            </Button>
          )
        }
      />
    )
  }

  return (
    <>
      <div className="space-y-3 sm:hidden">
        {subscriptions.map((sub) => (
          <div
            key={sub.id}
            className={`rounded-2xl border bg-card p-4 ${!sub.active ? "opacity-65" : ""}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1.5">
                <p className="truncate font-semibold">{sub.name}</p>
                <CategoryBadge label={sub.category.name} color={sub.category.color} />
              </div>
              <button
                type="button"
                disabled={pendingIds.has(sub.id)}
                onClick={() => void update(sub, "toggle")}
                aria-label={`${sub.active ? "Pause" : "Activate"} ${sub.name}`}
                aria-pressed={sub.active}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  sub.active
                    ? "bg-positive/12 text-positive"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {sub.active ? "Active" : "Paused"}
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Amount</p>
                <p className="font-semibold tabular-nums">{formatCurrency(sub.amount)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Frequency</p>
                <p>{FREQ_LABELS[sub.frequency] ?? sub.frequency}</p>
              </div>
              {sub.frequency !== "WEEKLY" && (
                <div>
                  <p className="text-xs text-muted-foreground">Billing day</p>
                  <p>Day {sub.dayOfMonth}</p>
                </div>
              )}
            </div>

            <div className="mt-4 flex justify-end gap-1 border-t pt-2.5">
              <Button
                variant="ghost"
                size="icon"
                className="size-10 rounded-xl"
                disabled={pendingIds.has(sub.id)}
                onClick={() => onEdit(sub)}
                aria-label={`Edit ${sub.name}`}
              >
                <Pencil className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-10 rounded-xl text-destructive hover:text-destructive"
                disabled={pendingIds.has(sub.id)}
                onClick={() => setDeleting(sub)}
                aria-label={`Delete ${sub.name}`}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div className="hidden overflow-hidden rounded-2xl border bg-card sm:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/35 hover:bg-muted/35">
              <TableHead className="px-5">Name</TableHead>
              <TableHead>Category</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Frequency</TableHead>
              <TableHead>Day</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-28 pr-4 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {subscriptions.map((sub) => (
              <TableRow key={sub.id} className={!sub.active ? "opacity-60" : ""}>
                <TableCell className="px-5 font-medium">{sub.name}</TableCell>
                <TableCell>
                  <CategoryBadge label={sub.category.name} color={sub.category.color} />
                </TableCell>
                <TableCell className="text-right font-medium tabular-nums">
                  {formatCurrency(sub.amount)}
                </TableCell>
                <TableCell className="text-sm">
                  {FREQ_LABELS[sub.frequency] ?? sub.frequency}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {sub.frequency === "WEEKLY" ? "—" : sub.dayOfMonth}
                </TableCell>
                <TableCell>
                  <button
                    type="button"
                    disabled={pendingIds.has(sub.id)}
                    onClick={() => void update(sub, "toggle")}
                    aria-label={`${sub.active ? "Pause" : "Activate"} ${sub.name}`}
                    aria-pressed={sub.active}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      sub.active
                        ? "bg-positive/12 text-positive hover:bg-positive/20"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                    }`}
                  >
                    {sub.active ? "Active" : "Paused"}
                  </button>
                </TableCell>
                <TableCell className="pr-4">
                  <div className="flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-10 rounded-xl"
                      disabled={pendingIds.has(sub.id)}
                      onClick={() => onEdit(sub)}
                      aria-label={`Edit ${sub.name}`}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-10 rounded-xl text-destructive hover:text-destructive"
                      disabled={pendingIds.has(sub.id)}
                      onClick={() => setDeleting(sub)}
                      aria-label={`Delete ${sub.name}`}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete subscription?"
        description={
          deleting
            ? `Remove "${deleting.name}" from your recurring schedules? Any previously generated expenses will be kept.`
            : ""
        }
        confirmLabel="Delete"
        destructive
        loading={deleting !== null && pendingIds.has(deleting.id)}
        onConfirm={() => {
          if (deleting) return update(deleting, "delete")
        }}
      />
    </>
  )
}
