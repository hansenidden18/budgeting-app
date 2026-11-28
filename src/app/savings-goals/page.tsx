"use client"

import { useEffect, useState, useCallback } from "react"
import { Plus, Target } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { PageState } from "@/components/ui/page-state"
import { GoalCard } from "@/components/savings-goals/GoalCard"
import { GoalForm } from "@/components/savings-goals/GoalForm"
import { formatCurrency, pluralize } from "@/lib/utils"
import type { SavingsGoal } from "@/lib/types"

export default function SavingsGoalsPage() {
  const [goals, setGoals] = useState<SavingsGoal[]>([])
  const [showAdd, setShowAdd] = useState(false)
  const [editing, setEditing] = useState<SavingsGoal | undefined>()
  const [deleting, setDeleting] = useState<SavingsGoal | null>(null)
  const [deletePending, setDeletePending] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchGoals = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/savings-goals")
      if (!res.ok) throw new Error("Goals request failed")
      setGoals(await res.json())
    } catch {
      setError("Unable to load savings goals.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchGoals()
  }, [fetchGoals])

  async function confirmDeleteGoal() {
    if (!deleting || deletePending) return
    setDeletePending(true)
    try {
      const res = await fetch(`/api/savings-goals/${deleting.id}`, { method: "DELETE" })
      if (res.ok) {
        toast.success("Goal deleted")
        setDeleting(null)
        void fetchGoals()
      } else {
        toast.error("Delete failed")
      }
    } finally {
      setDeletePending(false)
    }
  }

  const totalTarget = goals.reduce((sum, g) => sum + g.targetAmount, 0)
  const totalSaved = goals.reduce((sum, g) => sum + g.currentAmount, 0)
  const totalPct = totalTarget > 0 ? Math.min(100, (totalSaved / totalTarget) * 100) : 0
  const totalRemaining = Math.max(0, totalTarget - totalSaved)

  return (
    <div className="page-enter space-y-6">
      <PageHeader
        eyebrow="Planning"
        title="Savings goals"
        description="Set targets and track steady progress toward what matters."
        actions={
          <Button className="h-11 w-full rounded-xl sm:w-auto" onClick={() => setShowAdd(true)}>
            <Plus className="size-4" />
            New goal
          </Button>
        }
      />

      <PageState loading={loading} error={error} variant="grid" onRetry={fetchGoals} />

      {!loading &&
        !error &&
        (goals.length === 0 ? (
          <EmptyState
            icon={<Target className="size-5" />}
            title="No savings goals yet"
            description="Create a goal for an emergency fund, trip, or milestone to track your progress."
            action={
              <Button className="h-11 rounded-xl" onClick={() => setShowAdd(true)}>
                <Plus className="size-4" />
                New goal
              </Button>
            }
          />
        ) : (
          <>
            <section className="rounded-2xl border bg-card p-5 sm:p-6" aria-label="Overall savings progress">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="eyebrow text-muted-foreground">Total saved across {pluralize(goals.length, "goal")}</p>
                  <p className="mt-2 text-3xl font-semibold tracking-tight">
                    {formatCurrency(totalSaved)}
                    <span className="ml-2 text-base font-normal text-muted-foreground">
                      of {formatCurrency(totalTarget)}
                    </span>
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-sm font-semibold text-primary">{totalPct.toFixed(0)}% funded</p>
                  <p className="text-xs text-muted-foreground">
                    {totalRemaining > 0
                      ? `${formatCurrency(totalRemaining)} remaining`
                      : "All targets reached"}
                  </p>
                </div>
              </div>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    totalPct >= 100 ? "bg-positive" : "bg-primary"
                  }`}
                  style={{ width: `${totalPct}%` }}
                />
              </div>
            </section>

            <div className="grid gap-4 sm:grid-cols-2">
              {goals.map((goal) => (
                <GoalCard
                  key={goal.id}
                  goal={goal}
                  onEdit={(g) => setEditing(g)}
                  onDelete={(g) => setDeleting(g)}
                />
              ))}
            </div>
          </>
        ))}

      <GoalForm open={showAdd} onOpenChange={setShowAdd} onSuccess={fetchGoals} />

      {editing && (
        <GoalForm
          goal={editing}
          open={!!editing}
          onOpenChange={(open) => !open && setEditing(undefined)}
          onSuccess={fetchGoals}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete savings goal?"
        description={
          deleting ? `This will permanently remove "${deleting.name}".` : ""
        }
        confirmLabel="Delete"
        destructive
        loading={deletePending}
        onConfirm={confirmDeleteGoal}
      />
    </div>
  )
}
