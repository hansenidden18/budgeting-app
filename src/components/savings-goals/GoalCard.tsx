"use client"

import { Calendar, CheckCircle2, Pencil, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { formatCurrency } from "@/lib/utils"
import type { SavingsGoal } from "@/lib/types"

interface GoalCardProps {
  goal: SavingsGoal
  onEdit: (goal: SavingsGoal) => void
  onDelete: (goal: SavingsGoal) => void
}

function getDaysLeft(deadline: string): number {
  const now = new Date()
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  const target = new Date(deadline)
  const targetUtc = Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate())
  return Math.max(0, Math.ceil((targetUtc - todayUtc) / (1000 * 60 * 60 * 24)))
}

export function GoalCard({ goal, onEdit, onDelete }: GoalCardProps) {
  const percent =
    goal.targetAmount > 0
      ? Math.min((goal.currentAmount / goal.targetAmount) * 100, 100)
      : 0
  const remaining = goal.targetAmount - goal.currentAmount
  const reached = remaining <= 0 && goal.targetAmount > 0
  const daysLeft = goal.deadline ? getDaysLeft(goal.deadline) : null

  return (
    <div className="flex flex-col justify-between rounded-2xl border bg-card p-5 sm:p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold tracking-tight">{goal.name}</h3>
          {daysLeft !== null && (
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Calendar className="size-3.5" aria-hidden="true" />
              {daysLeft === 0
                ? "Deadline reached"
                : `${daysLeft} day${daysLeft !== 1 ? "s" : ""} left`}
            </p>
          )}
        </div>
        <div className="flex shrink-0 gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="size-10 rounded-xl"
            onClick={() => onEdit(goal)}
            aria-label={`Edit ${goal.name}`}
          >
            <Pencil className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-10 rounded-xl text-destructive hover:text-destructive"
            onClick={() => onDelete(goal)}
            aria-label={`Delete ${goal.name}`}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      </div>

      <div>
        <div
          className="mb-2.5 h-2 w-full overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label={`${goal.name} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(percent)}
        >
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              reached ? "bg-positive" : "bg-primary"
            }`}
            style={{ width: `${percent}%` }}
          />
        </div>

        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span className="font-semibold tabular-nums">{formatCurrency(goal.currentAmount)}</span>
          <span className="text-xs text-muted-foreground tabular-nums">
            of {formatCurrency(goal.targetAmount)}
          </span>
        </div>

        <div className="mt-1.5 flex items-center justify-between text-xs text-muted-foreground">
          <span>{percent.toFixed(0)}% complete</span>
          {reached ? (
            <span className="inline-flex items-center gap-1 font-medium text-positive">
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
              Goal reached
            </span>
          ) : (
            <span className="tabular-nums">{formatCurrency(remaining)} to go</span>
          )}
        </div>
      </div>
    </div>
  )
}
