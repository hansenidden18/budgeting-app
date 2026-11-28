"use client"

import { useState } from "react"
import { Download, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { defaultExpenseFilters, expenseSearchParams, type ExpenseFilterState } from "@/lib/expense-filters"

interface ExportCsvButtonProps {
  filters?: ExpenseFilterState
  month?: string
  year?: string
  categoryId?: string
  className?: string
  menu?: boolean
  disabled?: boolean
}

export function ExportCsvButton({ filters, month, year, categoryId, className, menu, disabled }: ExportCsvButtonProps) {
  const [exporting, setExporting] = useState(false)

  async function handleExport() {
    if (disabled || exporting) return
    setExporting(true)
    try {
      const current = filters ?? {
        ...defaultExpenseFilters(), month: month ?? "0", year: year ?? "",
        selectedCategoryIds: categoryId && categoryId !== "0" ? [categoryId] : [],
      }
      const response = await fetch(`/api/expenses/export?${expenseSearchParams(current)}`)
      if (!response.ok) {
        const data = await response.json().catch(() => null)
        throw new Error(typeof data?.error === "string" ? data.error : "Unable to export expenses")
      }
      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement("a")
      link.href = url
      link.download = response.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "expenses.csv"
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast.success("CSV exported with all matching expenses")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to export expenses")
    } finally {
      setExporting(false)
    }
  }

  const Icon = exporting ? Loader2 : Download
  const content = <><Icon className={`h-4 w-4 ${exporting ? "animate-spin" : ""}`} aria-hidden="true" />{exporting ? "Exporting..." : "Export CSV"}</>
  if (menu) return <DropdownMenuItem disabled={disabled || exporting} onSelect={() => void handleExport()}>{content}</DropdownMenuItem>
  return <Button type="button" variant="outline" disabled={disabled || exporting} onClick={() => void handleExport()} className={`h-11 gap-2 rounded-xl ${className ?? ""}`} title={disabled ? "No matching expenses ready to export" : "Export all matching expenses, across every page"}>{content}</Button>
}
