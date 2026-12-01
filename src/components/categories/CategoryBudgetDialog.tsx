"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { MONTH_NAMES } from "@/lib/utils"
import type { CategoryBudgetStatus } from "@/lib/types"

interface CategoryBudgetDialogProps {
  status: CategoryBudgetStatus | null
  year: number
  month: number
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

export function CategoryBudgetDialog({
  status,
  year,
  month,
  open,
  onOpenChange,
  onSuccess,
}: CategoryBudgetDialogProps) {
  const [amount, setAmount] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) setAmount(status?.budget == null ? "" : String(status.budget))
  }, [open, status])

  async function saveBudget(e: React.FormEvent) {
    e.preventDefault()
    if (!status) return
    const parsedAmount = Number(amount)
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      toast.error("Enter a valid budget amount")
      return
    }

    setSaving(true)
    try {
      const response = await fetch("/api/category-budgets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categoryId: status.categoryId, year, month, amount: parsedAmount }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? "Save failed")
      toast.success(`${status.name} budget saved`)
      onOpenChange(false)
      onSuccess()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Save failed")
    } finally {
      setSaving(false)
    }
  }

  async function removeBudget() {
    if (!status) return
    setSaving(true)
    try {
      const params = new URLSearchParams({
        categoryId: String(status.categoryId),
        year: String(year),
        month: String(month),
      })
      const response = await fetch(`/api/category-budgets?${params}`, { method: "DELETE" })
      if (!response.ok) throw new Error("Remove failed")
      toast.success(`${status.name} budget removed`)
      onOpenChange(false)
      onSuccess()
    } catch {
      toast.error("Unable to remove budget")
    } finally {
      setSaving(false)
    }
  }

  const monthName = MONTH_NAMES[month - 1] ?? ""

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{status?.name ?? "Category"} limit</DialogTitle>
          <DialogDescription>
            Monthly spending cap for {monthName} {year}.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={saveBudget} className="space-y-4">
          <div className="space-y-2 rounded-2xl bg-muted/50 p-4 focus-within:ring-2 focus-within:ring-ring/40">
            <Label htmlFor="category-budget-amount" className="text-muted-foreground">
              Monthly limit (USD)
            </Label>
            <div className="flex items-center gap-2">
              <span className="text-2xl text-muted-foreground" aria-hidden="true">
                $
              </span>
              <Input
                id="category-budget-amount"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                className="h-12 border-0 bg-transparent p-0 text-3xl font-semibold tracking-tight shadow-none focus-visible:border-0 focus-visible:ring-0 md:text-3xl"
                placeholder="500"
              />
            </div>
          </div>

          <DialogFooter>
            {status?.budget != null && (
              <Button
                type="button"
                variant="outline"
                onClick={removeBudget}
                disabled={saving}
                className="h-11 rounded-xl text-muted-foreground sm:mr-auto"
              >
                Remove limit
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-xl"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" className="h-11 rounded-xl" disabled={saving || !status}>
              {saving ? "Saving..." : "Save limit"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
