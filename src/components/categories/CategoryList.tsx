"use client"

import { useState } from "react"
import { FolderOpen, Pencil, Plus, Trash2, WalletCards } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { CategoryForm } from "./CategoryForm"
import { CategoryBudgetDialog } from "./CategoryBudgetDialog"
import { formatCurrency, pluralize } from "@/lib/utils"
import type { Category, CategoryBudgetStatus } from "@/lib/types"

interface CategoryListProps {
  categories: Category[]
  budgets: CategoryBudgetStatus[]
  year: number
  month: number
  onAdd?: () => void
  onRefresh: () => void
}

export function CategoryList({
  categories,
  budgets,
  year,
  month,
  onAdd,
  onRefresh,
}: CategoryListProps) {
  const [editing, setEditing] = useState<Category | null>(null)
  const [budgeting, setBudgeting] = useState<CategoryBudgetStatus | null>(null)
  const [deleting, setDeleting] = useState<Category | null>(null)
  const [deletePending, setDeletePending] = useState(false)
  const budgetMap = new Map(budgets.map((budget) => [budget.categoryId, budget]))

  function requestDelete(category: Category) {
    const count = category._count?.expenses ?? 0
    if (count > 0) {
      toast.error(`Cannot delete "${category.name}": it has ${pluralize(count, "expense")}`)
      return
    }
    setDeleting(category)
  }

  async function confirmDeleteCategory() {
    if (!deleting || deletePending) return
    setDeletePending(true)
    try {
      const res = await fetch(`/api/categories/${deleting.id}`, { method: "DELETE" })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error ?? "Delete failed")
      } else {
        toast.success("Category deleted")
        setDeleting(null)
        onRefresh()
      }
    } finally {
      setDeletePending(false)
    }
  }

  if (categories.length === 0) {
    return (
      <EmptyState
        icon={<FolderOpen className="size-5" />}
        title="No categories yet"
        description="Create categories to organize your spending and track monthly limits."
        action={
          onAdd && (
            <Button className="h-11 rounded-xl" onClick={onAdd}>
              <Plus className="size-4" />
              Add category
            </Button>
          )
        }
      />
    )
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => {
          const status = budgetMap.get(cat.id) ?? {
            categoryId: cat.id,
            name: cat.name,
            color: cat.color,
            budget: null,
            spent: 0,
            remaining: null,
            percentUsed: null,
            isOverBudget: false,
          }
          const percent = Math.min(status.percentUsed ?? 0, 100)
          const barColor = status.isOverBudget
            ? "bg-destructive"
            : percent >= 80
              ? "bg-warning"
              : "bg-primary"

          return (
            <div
              key={cat.id}
              className="flex flex-col justify-between space-y-4 rounded-2xl border bg-card p-5"
            >
              <div className="flex items-center gap-3">
                <span
                  className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border/60"
                  style={{ backgroundColor: `${cat.color}1c` }}
                  aria-hidden="true"
                >
                  <span
                    className="size-3 rounded-full"
                    style={{ backgroundColor: cat.color }}
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold tracking-tight">{cat.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {pluralize(cat._count?.expenses ?? 0, "expense")}
                  </p>
                </div>
                <div className="flex shrink-0 gap-0.5">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-10 rounded-xl"
                    onClick={() => setEditing(cat)}
                    aria-label={`Edit ${cat.name}`}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-10 rounded-xl text-destructive hover:text-destructive"
                    onClick={() => requestDelete(cat)}
                    aria-label={`Delete ${cat.name}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>

              {status.budget == null ? (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-muted/55 px-3.5 py-2.5">
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {formatCurrency(status.spent)} spent
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 rounded-lg px-2.5 text-xs text-primary hover:text-primary"
                    onClick={() => setBudgeting(status)}
                  >
                    <WalletCards className="size-3.5" />
                    Set limit
                  </Button>
                </div>
              ) : (
                <button
                  type="button"
                  className="w-full space-y-2 rounded-xl bg-muted/35 p-3 text-left transition-colors hover:bg-muted/60"
                  onClick={() => setBudgeting(status)}
                >
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <div className="flex justify-between gap-2 text-xs tabular-nums">
                    <span>
                      {formatCurrency(status.spent)} of {formatCurrency(status.budget)}
                    </span>
                    <span
                      className={
                        status.isOverBudget
                          ? "font-medium text-destructive"
                          : percent >= 80
                            ? "font-medium text-warning"
                            : "text-muted-foreground"
                      }
                    >
                      {status.isOverBudget
                        ? `${formatCurrency(Math.abs(status.remaining ?? 0))} over`
                        : `${formatCurrency(status.remaining ?? 0)} left`}
                    </span>
                  </div>
                </button>
              )}
            </div>
          )
        })}
      </div>

      {editing && (
        <CategoryForm
          category={editing}
          open={!!editing}
          onOpenChange={(open) => !open && setEditing(null)}
          onSuccess={onRefresh}
        />
      )}

      <CategoryBudgetDialog
        status={budgeting}
        year={year}
        month={month}
        open={!!budgeting}
        onOpenChange={(open) => !open && setBudgeting(null)}
        onSuccess={onRefresh}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete category?"
        description={
          deleting ? `This will permanently remove "${deleting.name}".` : ""
        }
        confirmLabel="Delete"
        destructive
        loading={deletePending}
        onConfirm={confirmDeleteCategory}
      />
    </>
  )
}
