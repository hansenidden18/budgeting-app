"use client"

import { useEffect, useState } from "react"
import { Plus, Trash2 } from "lucide-react"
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
import type { InvestmentPlanConfig } from "@/lib/types"

interface EditableTarget {
  id: string
  label: string
  match: string
  targetPercent: string
}

interface InvestmentPlanDialogProps {
  plan: InvestmentPlanConfig
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: (plan: InvestmentPlanConfig) => void
}

export function InvestmentPlanDialog({
  plan,
  open,
  onOpenChange,
  onSaved,
}: InvestmentPlanDialogProps) {
  const [baseYear, setBaseYear] = useState("")
  const [baseMonthlyAmount, setBaseMonthlyAmount] = useState("")
  const [annualIncreaseRate, setAnnualIncreaseRate] = useState("")
  const [targets, setTargets] = useState<EditableTarget[]>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setBaseYear(String(plan.baseYear))
      setBaseMonthlyAmount(String(plan.baseMonthlyAmount))
      setAnnualIncreaseRate(String(plan.annualIncreaseRate))
      setTargets(
        plan.targets.map((target, index) => ({
          id: `${index}-${target.label}`,
          label: target.label,
          match: target.match,
          targetPercent: String(target.targetPercent),
        }))
      )
    }
  }, [open, plan])

  const totalPercent = targets.reduce((sum, row) => {
    const val = Number(row.targetPercent)
    return sum + (Number.isFinite(val) ? val : 0)
  }, 0)
  const percentValid = Math.abs(totalPercent - 100) <= 0.01

  function updateRow(id: string, patch: Partial<EditableTarget>) {
    setTargets((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)))
  }

  function addRow() {
    setTargets((prev) => [
      ...prev,
      { id: String(Date.now()), label: "", match: "", targetPercent: "" },
    ])
  }

  function removeRow(id: string) {
    setTargets((prev) => prev.filter((row) => row.id !== id))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!percentValid) {
      toast.error(`Target percentages must total 100% (currently ${totalPercent.toFixed(1)}%)`)
      return
    }

    setSaving(true)
    try {
      const response = await fetch("/api/investments/plan", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseYear: Number(baseYear),
          baseMonthlyAmount: Number(baseMonthlyAmount),
          annualIncreaseRate: Number(annualIncreaseRate),
          targets: targets.map((row) => ({
            label: row.label.trim(),
            match: row.match.trim() || row.label.trim(),
            targetPercent: Number(row.targetPercent),
          })),
        }),
      })
      const data = await response.json()
      if (!response.ok) {
        toast.error(data.error ?? "Unable to save investment plan")
        return
      }
      toast.success("Investment plan saved")
      onSaved(data)
      onOpenChange(false)
    } catch {
      toast.error("Network error")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Edit investment plan</DialogTitle>
          <DialogDescription>
            Configure your monthly contribution, yearly step-up, and target portfolio split.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="plan-monthly">Base monthly ($)</Label>
              <Input
                id="plan-monthly"
                type="number"
                inputMode="decimal"
                min="1"
                step="0.01"
                value={baseMonthlyAmount}
                onChange={(e) => setBaseMonthlyAmount(e.target.value)}
                className="h-11 rounded-xl"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="plan-year">Starting year</Label>
              <Input
                id="plan-year"
                type="number"
                min="1900"
                max="9999"
                step="1"
                value={baseYear}
                onChange={(e) => setBaseYear(e.target.value)}
                className="h-11 rounded-xl"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="plan-increase">Yearly increase (%)</Label>
              <Input
                id="plan-increase"
                type="number"
                inputMode="decimal"
                min="0"
                max="200"
                step="0.1"
                value={annualIncreaseRate}
                onChange={(e) => setAnnualIncreaseRate(e.target.value)}
                className="h-11 rounded-xl"
                required
              />
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border bg-muted/25 p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <Label>Target allocation</Label>
                <p className="text-xs text-muted-foreground">
                  Matches holdings by ticker prefix or name.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 rounded-xl"
                onClick={addRow}
              >
                <Plus className="size-3.5" />
                Add target
              </Button>
            </div>

            <div className="space-y-2.5">
              {targets.map((row) => (
                <div
                  key={row.id}
                  className="grid grid-cols-[1fr_1fr_84px_auto] items-center gap-2"
                >
                  <Input
                    aria-label="Target label"
                    placeholder="Label (e.g. VTI)"
                    value={row.label}
                    onChange={(e) => updateRow(row.id, { label: e.target.value })}
                    className="h-10 rounded-xl bg-card"
                    required
                  />
                  <Input
                    aria-label="Ticker or keyword match"
                    placeholder="Match (e.g. BTC)"
                    value={row.match}
                    onChange={(e) => updateRow(row.id, { match: e.target.value })}
                    className="h-10 rounded-xl bg-card"
                  />
                  <div className="relative">
                    <Input
                      aria-label="Target percentage"
                      type="number"
                      inputMode="decimal"
                      min="0.1"
                      max="100"
                      step="0.1"
                      placeholder="%"
                      value={row.targetPercent}
                      onChange={(e) => updateRow(row.id, { targetPercent: e.target.value })}
                      className="h-10 rounded-xl bg-card pr-6 text-right"
                      required
                    />
                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                      %
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-10 rounded-xl text-muted-foreground hover:text-destructive"
                    disabled={targets.length <= 1}
                    onClick={() => removeRow(row.id)}
                    aria-label={`Remove ${row.label || "target"}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between border-t pt-2.5 text-xs">
              <span className="text-muted-foreground">Total allocation</span>
              <span
                className={`font-semibold tabular-nums ${
                  percentValid ? "text-positive" : "text-destructive"
                }`}
              >
                {totalPercent.toFixed(1)}% {percentValid ? "· Ready" : "· Must equal 100%"}
              </span>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-xl"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-11 rounded-xl"
              disabled={saving || !percentValid || targets.length === 0}
            >
              {saving ? "Saving..." : "Save plan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
