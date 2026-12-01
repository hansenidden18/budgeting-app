"use client"

import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"
import { MONTH_NAMES } from "@/lib/utils"
import type { BudgetStatus } from "@/lib/types"

interface BudgetDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  year: number
  month: number
  currentBudget: BudgetStatus | null
  onSave: () => void
}

export function BudgetDialog({
  open,
  onOpenChange,
  year,
  month,
  currentBudget,
  onSave,
}: BudgetDialogProps) {
  const [amount, setAmount] = useState("")
  const [setAsDefault, setSetAsDefault] = useState(false)
  const [saving, setSaving] = useState(false)
  const [hasExplicitBudget, setHasExplicitBudget] = useState(false)

  useEffect(() => {
    if (open) {
      if (currentBudget?.hasBudget) {
        setAmount(String(currentBudget.baseLimit))
        setHasExplicitBudget(!currentBudget.isDefault)
      } else {
        setAmount("")
        setHasExplicitBudget(false)
      }
      setSetAsDefault(false)
    }
  }, [open, currentBudget])

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    const parsed = parseFloat(amount)
    if (isNaN(parsed) || parsed < 0) {
      toast.error("Enter a valid budget amount")
      return
    }

    setSaving(true)
    try {
      const response = await fetch("/api/budget", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ year, month, amount: parsed }),
      })
      if (!response.ok) throw new Error("Budget save failed")

      if (setAsDefault) {
        const defaultResponse = await fetch("/api/budget", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ year: 0, month: 0, amount: parsed }),
        })
        if (!defaultResponse.ok) throw new Error("Default budget save failed")
      }

      toast.success("Budget saved")
      onOpenChange(false)
      onSave()
    } catch {
      toast.error("Failed to save budget")
    } finally {
      setSaving(false)
    }
  }

  async function handleRemoveOverride() {
    setSaving(true)
    try {
      const response = await fetch(`/api/budget?year=${year}&month=${month}`, {
        method: "DELETE",
      })
      if (!response.ok) throw new Error("Budget removal failed")
      toast.success("Override removed, using default budget")
      onOpenChange(false)
      onSave()
    } catch {
      toast.error("Failed to remove override")
    } finally {
      setSaving(false)
    }
  }

  const monthName = MONTH_NAMES[month - 1] ?? ""

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Set monthly budget</DialogTitle>
          <DialogDescription>
            Spending limit for {monthName} {year}.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-2 rounded-2xl bg-muted/50 p-4 focus-within:ring-2 focus-within:ring-ring/40">
            <Label htmlFor="budget-amount" className="text-muted-foreground">
              Monthly limit (USD)
            </Label>
            <div className="flex items-center gap-2">
              <span className="text-2xl text-muted-foreground" aria-hidden="true">
                $
              </span>
              <Input
                id="budget-amount"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder="3000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="h-12 border-0 bg-transparent p-0 text-3xl font-semibold tracking-tight shadow-none focus-visible:border-0 focus-visible:ring-0 md:text-3xl"
              />
            </div>
          </div>

          <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm text-muted-foreground">
            <input
              type="checkbox"
              className="size-4 cursor-pointer rounded accent-primary"
              checked={setAsDefault}
              onChange={(e) => setSetAsDefault(e.target.checked)}
            />
            <span>Also set as default for all months</span>
          </label>

          <DialogFooter>
            {hasExplicitBudget && (
              <Button
                type="button"
                variant="outline"
                onClick={handleRemoveOverride}
                disabled={saving}
                className="h-11 rounded-xl text-muted-foreground sm:mr-auto"
              >
                Remove override
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-xl"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" className="h-11 rounded-xl" disabled={saving}>
              {saving ? "Saving..." : "Save budget"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
