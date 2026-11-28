"use client"

import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { ExpenseForm } from "@/components/expenses/ExpenseForm"
import type { Category } from "@/lib/types"

export function QuickExpense() {
  const [open, setOpen] = useState(false)
  const [categories, setCategories] = useState<Category[]>([])
  const [defaultDate, setDefaultDate] = useState<string | undefined>()
  const fetching = useRef(false)

  useEffect(() => {
    let disposed = false
    const controller = new AbortController()
    async function show(event?: Event) {
      if (fetching.current || document.querySelector('[role="dialog"]')) return
      fetching.current = true
      try {
        const response = await fetch("/api/categories", { signal: controller.signal })
        if (!response.ok) throw new Error("Unable to load categories. Please try again.")
        const data: Category[] = await response.json()
        if (!disposed && !document.querySelector('[role="dialog"]')) {
          setCategories(data)
          setDefaultDate(event instanceof CustomEvent && typeof event.detail?.date === "string" ? event.detail.date : undefined)
          setOpen(true)
        }
      } catch {
        if (!disposed) toast.error("Unable to open expense form. Please try again.")
      } finally {
        fetching.current = false
      }
    }
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null
      if (event.key.toLowerCase() !== "n" || event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
        target?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"], [role="combobox"]')) return
      event.preventDefault()
      void show()
    }
    window.addEventListener("budget:quick-add", show)
    window.addEventListener("keydown", onKey)
    return () => {
      disposed = true
      controller.abort()
      window.removeEventListener("budget:quick-add", show)
      window.removeEventListener("keydown", onKey)
    }
  }, [])

  return <ExpenseForm open={open} onOpenChange={setOpen} categories={categories} defaultDate={defaultDate}
    onSuccess={() => window.dispatchEvent(new Event("budget:updated"))} />
}
