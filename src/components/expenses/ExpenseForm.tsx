"use client"

import { useState, useEffect, useId } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { formatDateInput, parseLocalDate } from "@/lib/utils"
import type { Expense, Category } from "@/lib/types"

interface ExpenseFormProps {
  expense?: Expense
  defaultExpense?: Expense
  defaultDate?: string
  categories: Category[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

export function ExpenseForm({ expense, defaultExpense, defaultDate, categories, open, onOpenChange, onSuccess }: ExpenseFormProps) {
  const formId = useId()
  const isEdit = !!expense
  const [date, setDate] = useState("")
  const [amount, setAmount] = useState("")
  const [description, setDescription] = useState("")
  const [categoryId, setCategoryId] = useState("")
  const [loading, setLoading] = useState(false)
  const [kind, setKind] = useState<"expense" | "refund">("expense")
  const [addAnother, setAddAnother] = useState(false)

  useEffect(() => {
    if (open) {
      const source = expense ?? defaultExpense
      let rememberedCategory = ""
      try { rememberedCategory = localStorage.getItem("budget:last-category") ?? "" } catch {}
      setDate(expense ? formatDateInput(expense.date) : defaultDate ?? formatDateInput(new Date()))
      setAmount(source ? String(Math.abs(source.amount)) : "")
      setKind(source && source.amount < 0 ? "refund" : "expense")
      setDescription(source?.description ?? "")
      setCategoryId(source ? String(source.categoryId) : rememberedCategory)
      setAddAnother(false)
    }
  }, [open, expense, defaultExpense, defaultDate])

  useEffect(() => {
    if (!open || categories.length === 0) return
    setCategoryId(previous => categories.some(category => String(category.id) === previous) ? previous : "")
  }, [open, categories])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (loading || !date || !amount || !description.trim() || !categoryId) return
    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      toast.error("Enter an amount greater than zero")
      return
    }

    setLoading(true)
    try {
      const res = await fetch(
        isEdit ? `/api/expenses/${expense.id}` : "/api/expenses",
        {
          method: isEdit ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            date: parseLocalDate(date).toISOString(),
            amount: Number(amount) * (kind === "refund" ? -1 : 1),
            description: description.trim(),
            categoryId: parseInt(categoryId),
          }),
        }
      )
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error ?? "Something went wrong")
      } else {
        toast.success(isEdit ? "Expense updated" : "Expense added")
        try { localStorage.setItem("budget:last-category", categoryId) } catch {}
        if (addAnother && !isEdit) {
          setAmount("")
          setDescription("")
        } else {
          onOpenChange(false)
        }
        onSuccess()
      }
    } catch {
      toast.error("Network error")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(value) => !loading && onOpenChange(value)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit expense" : defaultExpense ? "Repeat an expense" : "Add an expense"}</DialogTitle>
          <DialogDescription>{defaultExpense ? "A new entry with today's date. Adjust anything before saving." : defaultDate && defaultDate !== formatDateInput(new Date()) ? "The date is set to the month you're viewing. Adjust it before saving." : "Capture the details now. Your totals update automatically."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex gap-1 rounded-xl bg-muted p-1" role="group" aria-label="Entry type">
            {(["expense", "refund"] as const).map(value => <button key={value} type="button" aria-pressed={kind === value} onClick={() => setKind(value)} className={`min-h-10 flex-1 rounded-lg text-sm font-medium ${kind === value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>{value === "expense" ? "Expense" : "Refund / reimbursement"}</button>)}
          </div>
          <div className="space-y-2 rounded-2xl bg-muted/50 p-4 focus-within:ring-2 focus-within:ring-ring/40">
            <Label htmlFor={`${formId}-amount`} className="text-muted-foreground">Amount (USD)</Label>
            <div className="flex items-center gap-2"><span className="text-2xl text-muted-foreground" aria-hidden="true">$</span><Input id={`${formId}-amount`} autoFocus type="number" inputMode="decimal" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" required className="h-14 border-0 bg-transparent p-0 text-4xl font-semibold tracking-tight shadow-none focus-visible:border-0 focus-visible:ring-0 md:text-4xl" /></div>
            {kind === "refund" && <p className="text-xs text-muted-foreground">This reduces spending in the selected category.</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${formId}-description`}>What was it for?</Label>
            <Input
              id={`${formId}-description`}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Grocery run"
              className="h-11 rounded-xl"
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={`${formId}-date`}>Date</Label>
              <Input id={`${formId}-date`} type="date" value={date} onChange={event => setDate(event.target.value)} required className="h-11 rounded-xl" />
            </div>
            <div className="space-y-2">
            <Label htmlFor={`${formId}-category`}>Category</Label>
            <Select value={categoryId} onValueChange={setCategoryId} required>
              <SelectTrigger id={`${formId}-category`} className="h-11 w-full rounded-xl">
                <SelectValue placeholder="Select a category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={String(cat.id)}>
                    <span className="flex items-center gap-2">
                      <span
                        className="inline-block h-3 w-3 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.name}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            </div>
          </div>
          {categories.length === 0 && <p className="rounded-xl bg-muted p-3 text-sm">Create a category first. <Link href="/categories" className="font-medium text-primary underline" onClick={() => onOpenChange(false)}>Manage categories</Link></p>}
          {!isEdit && <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm text-muted-foreground"><input type="checkbox" checked={addAnother} onChange={event => setAddAnother(event.target.checked)} className="size-4 accent-primary" />Keep open to add another</label>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={loading} className="h-11 rounded-xl" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" className="h-11 rounded-xl" disabled={loading || !categoryId || categories.length === 0}>
              {loading ? "Saving..." : isEdit ? "Save changes" : "Add expense"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
