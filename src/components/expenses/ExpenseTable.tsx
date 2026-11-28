"use client"

import { useEffect, useState } from "react"
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Copy,
  Pencil,
  ReceiptText,
  Repeat,
  Trash2,
  X,
} from "lucide-react"
import { toast } from "sonner"
import { formatCurrency, formatDate, pluralize } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { CategoryBadge } from "@/components/ui/category-badge"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { EmptyState } from "@/components/ui/empty-state"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { ExpenseSortField, ExpenseSortOrder } from "@/lib/expense-filters"
import type { Category, Expense } from "@/lib/types"

interface ExpenseTableProps {
  expenses: Expense[]
  categories: Category[]
  sortBy: ExpenseSortField
  sortOrder: ExpenseSortOrder
  selectionKey: string
  onSort: (field: ExpenseSortField, order: ExpenseSortOrder) => void
  onEdit: (expense: Expense) => void
  onDuplicate?: (expense: Expense) => void
  onRefresh: () => void
  onAdd?: () => void
  onReset?: () => void
}

type PendingDelete =
  | { kind: "single"; expense: Expense }
  | { kind: "bulk"; ids: number[] }
  | null

export function ExpenseTable({
  expenses,
  categories,
  sortBy,
  sortOrder,
  selectionKey,
  onSort,
  onEdit,
  onDuplicate,
  onRefresh,
  onAdd,
  onReset,
}: ExpenseTableProps) {
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [bulkCategoryId, setBulkCategoryId] = useState("")
  const [pending, setPending] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<PendingDelete>(null)

  useEffect(() => {
    setSelectedIds(new Set())
    setBulkCategoryId("")
  }, [selectionKey])

  const selected = expenses.filter((expense) => selectedIds.has(expense.id))
  const allSelected = expenses.length > 0 && selected.length === expenses.length
  const selectedAmount = selected.reduce((sum, expense) => sum + expense.amount, 0)

  function toggleSelect(id: number) {
    setSelectedIds((previous) => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function mutate(
    url: string,
    method: "DELETE" | "PATCH",
    body: object | undefined,
    message: (data: { deleted?: number; updated?: number }) => string
  ) {
    if (pending) return
    setPending(true)
    try {
      const response = await fetch(url, {
        method,
        ...(body
          ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
          : {}),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(typeof data.error === "string" ? data.error : "Unable to update expenses")
      }
      setSelectedIds(new Set())
      setBulkCategoryId("")
      setConfirmDelete(null)
      toast.success(message(data))
      onRefresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update expenses")
    } finally {
      setPending(false)
    }
  }

  async function handleConfirmedDelete() {
    if (!confirmDelete) return
    if (confirmDelete.kind === "single") {
      await mutate(`/api/expenses/${confirmDelete.expense.id}`, "DELETE", undefined, () => "Expense deleted")
    } else {
      await mutate(
        "/api/expenses/bulk",
        "DELETE",
        { ids: confirmDelete.ids },
        (data) => `Deleted ${pluralize(data.deleted ?? confirmDelete.ids.length, "expense")}`
      )
    }
  }

  function recategorizeSelected() {
    if (!bulkCategoryId || !selected.length) return
    void mutate(
      "/api/expenses/bulk",
      "PATCH",
      { ids: selected.map((expense) => expense.id), categoryId: Number(bulkCategoryId) },
      (data) => `Updated ${pluralize(data.updated ?? selected.length, "expense")}`
    )
  }

  function sortHeading(field: ExpenseSortField, label: string) {
    const Icon = sortBy !== field ? ArrowUpDown : sortOrder === "asc" ? ArrowUp : ArrowDown
    return (
      <button
        type="button"
        className={`inline-flex min-h-11 items-center gap-1.5 text-xs font-medium transition-colors hover:text-foreground ${
          sortBy === field ? "text-foreground" : "text-muted-foreground"
        }`}
        onClick={() =>
          onSort(
            field,
            sortBy === field
              ? sortOrder === "asc"
                ? "desc"
                : "asc"
              : field === "description"
                ? "asc"
                : "desc"
          )
        }
      >
        {label}
        <Icon className="size-3.5" aria-hidden="true" />
      </button>
    )
  }

  function actions(expense: Expense, mobile = false) {
    const buttonClass = mobile
      ? "h-10 flex-1 gap-1.5 rounded-xl px-2 text-xs"
      : "size-10 rounded-xl px-0"
    return (
      <div className="flex items-center justify-end gap-1">
        <Button
          type="button"
          variant="ghost"
          className={buttonClass}
          disabled={pending}
          onClick={() => onEdit(expense)}
          aria-label={`Edit ${expense.description}`}
          title="Edit expense"
        >
          <Pencil className="size-4" aria-hidden="true" />
          {mobile && "Edit"}
        </Button>
        {onDuplicate && (
          <Button
            type="button"
            variant="ghost"
            className={buttonClass}
            disabled={pending}
            onClick={() => onDuplicate(expense)}
            aria-label={`Duplicate ${expense.description}`}
            title="Duplicate as a new expense"
          >
            <Copy className="size-4" aria-hidden="true" />
            {mobile && "Duplicate"}
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          className={`${buttonClass} text-destructive hover:text-destructive`}
          disabled={pending}
          onClick={() => setConfirmDelete({ kind: "single", expense })}
          aria-label={`Delete ${expense.description}`}
          title="Delete expense"
        >
          <Trash2 className="size-4" aria-hidden="true" />
          {mobile && "Delete"}
        </Button>
      </div>
    )
  }

  function checkbox(expense: Expense) {
    return (
      <label className="flex size-10 cursor-pointer items-center justify-center">
        <input
          type="checkbox"
          className="size-4 accent-primary"
          checked={selectedIds.has(expense.id)}
          disabled={pending}
          onChange={() => toggleSelect(expense.id)}
          aria-label={`Select ${expense.description}`}
        />
      </label>
    )
  }

  if (!expenses.length) {
    return (
      <EmptyState
        icon={<ReceiptText className="size-5" aria-hidden="true" />}
        title="No matching expenses"
        description="Try a wider date range, reset the filters, or add a new expense."
        action={
          <>
            {onReset && (
              <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={onReset}>
                Reset filters
              </Button>
            )}
            {onAdd && (
              <Button type="button" className="h-11 rounded-xl" onClick={onAdd}>
                Add expense
              </Button>
            )}
          </>
        }
      />
    )
  }

  return (
    <>
      <div className="overflow-hidden rounded-2xl border bg-card" aria-busy={pending}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2 md:hidden">
          <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-xs text-muted-foreground">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={allSelected}
              ref={(node) => {
                if (node) node.indeterminate = selected.length > 0 && !allSelected
              }}
              disabled={pending}
              onChange={() =>
                setSelectedIds(
                  allSelected ? new Set() : new Set(expenses.map((expense) => expense.id))
                )
              }
            />
            Select page ({expenses.length})
          </label>
          <Select
            value={`${sortBy}:${sortOrder}`}
            onValueChange={(value) => {
              const [field, order] = value.split(":")
              onSort(field as ExpenseSortField, order as ExpenseSortOrder)
            }}
          >
            <SelectTrigger className="h-10 w-44 rounded-xl" aria-label="Sort expenses">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="date:desc">Newest first</SelectItem>
              <SelectItem value="date:asc">Oldest first</SelectItem>
              <SelectItem value="amount:desc">Amount: high to low</SelectItem>
              <SelectItem value="amount:asc">Amount: low to high</SelectItem>
              <SelectItem value="description:asc">Description: A to Z</SelectItem>
              <SelectItem value="description:desc">Description: Z to A</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b bg-primary/6 px-3 py-2.5 sm:px-4">
            <span className="mr-auto text-sm font-medium" role="status">
              {selected.length} selected{" "}
              <span className="text-muted-foreground">({formatCurrency(selectedAmount)})</span>
            </span>
            <Select value={bulkCategoryId} onValueChange={setBulkCategoryId} disabled={pending}>
              <SelectTrigger
                className="h-10 w-44 rounded-xl bg-card"
                aria-label="Category for selected expenses"
              >
                <SelectValue placeholder="Move to category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((item) => (
                  <SelectItem key={item.id} value={String(item.id)}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-xl bg-card"
              disabled={pending || !bulkCategoryId}
              onClick={recategorizeSelected}
            >
              Apply
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-10 gap-1.5 rounded-xl bg-card text-destructive hover:text-destructive"
              disabled={pending}
              onClick={() =>
                setConfirmDelete({ kind: "bulk", ids: selected.map((expense) => expense.id) })
              }
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Delete
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="size-10 rounded-xl px-0"
              aria-label="Clear selection"
              disabled={pending}
              onClick={() => setSelectedIds(new Set())}
            >
              <X className="size-4" aria-hidden="true" />
            </Button>
          </div>
        )}

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[640px] text-sm">
            <caption className="sr-only">
              Expenses on the current page. Sort columns to reorder all matching expenses.
            </caption>
            <thead className="border-b bg-muted/40">
              <tr>
                <th scope="col" className="w-12 pl-1">
                  <label className="flex size-10 cursor-pointer items-center justify-center">
                    <input
                      type="checkbox"
                      className="size-4 accent-primary"
                      checked={allSelected}
                      ref={(node) => {
                        if (node) node.indeterminate = selected.length > 0 && !allSelected
                      }}
                      disabled={pending}
                      aria-label={`Select all ${expenses.length} expenses on this page`}
                      onChange={() =>
                        setSelectedIds(
                          allSelected ? new Set() : new Set(expenses.map((expense) => expense.id))
                        )
                      }
                    />
                  </label>
                </th>
                <th
                  scope="col"
                  className="px-3 text-left"
                  aria-sort={
                    sortBy === "date" ? (sortOrder === "asc" ? "ascending" : "descending") : "none"
                  }
                >
                  {sortHeading("date", "Date")}
                </th>
                <th
                  scope="col"
                  className="px-3 text-left"
                  aria-sort={
                    sortBy === "description"
                      ? sortOrder === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                >
                  {sortHeading("description", "Description")}
                </th>
                <th scope="col" className="px-3 text-left text-xs font-medium text-muted-foreground">
                  Category
                </th>
                <th
                  scope="col"
                  className="px-3 text-right"
                  aria-sort={
                    sortBy === "amount" ? (sortOrder === "asc" ? "ascending" : "descending") : "none"
                  }
                >
                  {sortHeading("amount", "Amount")}
                </th>
                <th
                  scope="col"
                  className="px-3 text-right text-xs font-medium text-muted-foreground"
                >
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {expenses.map((expense) => (
                <tr
                  key={expense.id}
                  className={`transition-colors ${
                    selectedIds.has(expense.id) ? "bg-primary/6" : "hover:bg-muted/35"
                  }`}
                >
                  <td className="pl-1">{checkbox(expense)}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-muted-foreground">
                    <time dateTime={expense.date}>{formatDate(expense.date)}</time>
                  </td>
                  <td className="max-w-sm break-words px-3 py-3 font-medium">
                    {expense.description}
                    {expense.subscriptionId !== null && (
                      <span className="mt-1 flex items-center gap-1 text-xs font-normal text-muted-foreground">
                        <Repeat className="size-3" aria-hidden="true" />
                        Recurring
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <CategoryBadge
                      label={expense.category.name}
                      color={expense.category.color}
                    />
                  </td>
                  <td
                    className={`whitespace-nowrap px-3 py-3 text-right font-medium tabular-nums ${
                      expense.amount < 0 ? "text-positive" : ""
                    }`}
                  >
                    {formatCurrency(expense.amount)}
                    {expense.amount < 0 && (
                      <span className="block text-[11px] font-normal text-muted-foreground">
                        Reimbursement
                      </span>
                    )}
                  </td>
                  <td className="w-px px-2 py-1">{actions(expense)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <ul className="divide-y md:hidden" aria-label="Expenses on this page">
          {expenses.map((expense) => (
            <li
              key={expense.id}
              className={`p-3 ${selectedIds.has(expense.id) ? "bg-primary/6" : ""}`}
            >
              <div className="flex items-start gap-1">
                {checkbox(expense)}
                <div className="min-w-0 flex-1 py-1">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 break-words text-sm font-medium">
                      {expense.description}
                    </p>
                    <span
                      className={`shrink-0 text-sm font-semibold tabular-nums ${
                        expense.amount < 0 ? "text-positive" : ""
                      }`}
                    >
                      {formatCurrency(expense.amount)}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <time dateTime={expense.date}>{formatDate(expense.date)}</time>
                    <CategoryBadge
                      label={expense.category.name}
                      color={expense.category.color}
                    />
                    {expense.subscriptionId !== null && (
                      <span className="inline-flex items-center gap-1">
                        <Repeat className="size-3" aria-hidden="true" />
                        Recurring
                      </span>
                    )}
                    {expense.amount < 0 && <span className="text-positive">Reimbursement</span>}
                  </div>
                </div>
              </div>
              <div className="mt-2 border-t pt-1.5">{actions(expense, true)}</div>
            </li>
          ))}
        </ul>
      </div>

      <ConfirmDialog
        open={confirmDelete !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmDelete(null)
        }}
        title={
          confirmDelete?.kind === "bulk"
            ? `Delete ${pluralize(confirmDelete.ids.length, "expense")}?`
            : "Delete expense?"
        }
        description={
          confirmDelete?.kind === "bulk"
            ? `This will permanently remove ${pluralize(confirmDelete.ids.length, "selected expense")} on this page.`
            : confirmDelete
              ? `This will permanently remove "${confirmDelete.expense.description}".`
              : ""
        }
        confirmLabel="Delete"
        destructive
        loading={pending}
        onConfirm={handleConfirmedDelete}
      />
    </>
  )
}
