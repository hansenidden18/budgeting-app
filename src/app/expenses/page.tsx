"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import {
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  MoreHorizontal,
  Plus,
  Upload,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/ui/page-header"
import { PageState } from "@/components/ui/page-state"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ExpenseTable } from "@/components/expenses/ExpenseTable"
import { ExpenseForm } from "@/components/expenses/ExpenseForm"
import { ExpenseFilters } from "@/components/expenses/ExpenseFilters"
import { ImportCsvDialog } from "@/components/expenses/ImportCsvDialog"
import { ExportCsvButton } from "@/components/expenses/ExportCsvButton"
import {
  defaultExpenseFilters,
  EXPENSE_FILTER_QUERY_KEYS,
  EXPENSE_FILTERS_STORAGE_KEY,
  expenseSearchParams,
  parseExpenseQuery,
  restoreExpenseFilters,
  type ExpenseFilterState,
} from "@/lib/expense-filters"
import { formatCurrency, pluralize } from "@/lib/utils"
import type { Expense, Category } from "@/lib/types"

interface ExpenseResults {
  expenses: Expense[]
  total: number
  totalAmount: number
  totalPages: number
  requestKey: string
}

export default function ExpensesPage() {
  const [filters, setFilters] = useState<ExpenseFilterState>(() => defaultExpenseFilters())
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [ready, setReady] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [revision, setRevision] = useState(0)
  const [categoryRevision, setCategoryRevision] = useState(0)
  const [result, setResult] = useState<ExpenseResults | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [categoryError, setCategoryError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Expense | undefined>()
  const [duplicating, setDuplicating] = useState<Expense | undefined>()
  const [showAdd, setShowAdd] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [loading, setLoading] = useState(true)
  const [requestError, setRequestError] = useState<{ requestKey: string; message: string } | null>(
    null
  )
  const [generating, setGenerating] = useState(false)
  const [generateOpen, setGenerateOpen] = useState(false)
  const [generationPeriod, setGenerationPeriod] = useState("")

  useEffect(() => {
    function restore() {
      let saved: string | null = null
      try {
        saved = window.sessionStorage.getItem(EXPENSE_FILTERS_STORAGE_KEY)
      } catch {
        /* Storage is optional. */
      }
      const url = new URL(window.location.href)
      const restored = restoreExpenseFilters(saved, url.searchParams)
      setFilters(restored)
      setDebouncedSearch(restored.search)
      setPage(1)
      setReady(true)
      const expenseId = url.searchParams.get("expense")
      if (
        expenseId &&
        /^\d+$/.test(expenseId) &&
        Number.isSafeInteger(Number(expenseId)) &&
        Number(expenseId) > 0
      ) {
        url.searchParams.delete("expense")
        window.history.replaceState(window.history.state, "", url)
        void fetch(`/api/expenses/${expenseId}`)
          .then(async (response) => {
            if (!response.ok) throw new Error("Expense not found")
            setEditing(await response.json())
          })
          .catch(() => toast.error("Unable to open this expense. It may have been removed."))
      }
      if (url.searchParams.get("add") === "1") {
        setShowAdd(true)
        url.searchParams.delete("add")
        window.history.replaceState(window.history.state, "", url)
      }
    }
    function updated() {
      setRevision((value) => value + 1)
      setCategoryRevision((value) => value + 1)
    }
    restore()
    window.addEventListener("popstate", restore)
    window.addEventListener("budget:updated", updated)
    return () => {
      window.removeEventListener("popstate", restore)
      window.removeEventListener("budget:updated", updated)
    }
  }, [])

  useEffect(() => {
    if (!ready) return
    try {
      window.sessionStorage.setItem(EXPENSE_FILTERS_STORAGE_KEY, JSON.stringify(filters))
    } catch {
      /* Filtering still works without storage. */
    }
  }, [filters, ready])

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(filters.search), 300)
    return () => window.clearTimeout(timer)
  }, [filters.search])

  useEffect(() => {
    const controller = new AbortController()
    setCategoryError(null)
    async function loadCategories() {
      try {
        const response = await fetch("/api/categories", { signal: controller.signal })
        if (!response.ok) throw new Error("Unable to load categories.")
        const data = await response.json()
        if (!Array.isArray(data)) throw new Error("Unable to load categories.")
        if (!controller.signal.aborted) setCategories(data)
      } catch {
        if (!controller.signal.aborted) {
          setCategoryError("Unable to load categories. You can still browse expenses.")
        }
      }
    }
    void loadCategories()
    return () => controller.abort()
  }, [categoryRevision])

  const query = useMemo(() => {
    const params = expenseSearchParams({ ...filters, search: debouncedSearch })
    params.set("page", String(page))
    params.set("limit", String(pageSize))
    return params.toString()
  }, [filters, debouncedSearch, page, pageSize])

  const validationError = useMemo(() => {
    try {
      parseExpenseQuery(new URLSearchParams(query))
      return null
    } catch (error) {
      return error instanceof Error ? error.message : "Invalid filters"
    }
  }, [query])

  const requestKey = `${query}|${revision}`
  const searchPending = filters.search !== debouncedSearch

  useEffect(() => {
    if (!ready || validationError || searchPending) return
    const controller = new AbortController()
    setLoading(true)
    setRequestError(null)
    async function loadExpenses() {
      try {
        const response = await fetch(`/api/expenses?${query}`, {
          signal: controller.signal,
          cache: "no-store",
        })
        const data = await response.json()
        if (!response.ok) {
          throw new Error(typeof data.error === "string" ? data.error : "Unable to load expenses.")
        }
        if (
          !Array.isArray(data.expenses) ||
          typeof data.total !== "number" ||
          typeof data.totalAmount !== "number" ||
          !Number.isInteger(data.totalPages)
        ) {
          throw new Error("The expense response was incomplete. Please try again.")
        }
        if (controller.signal.aborted) return
        if (page > data.totalPages) {
          setPage(Math.max(1, data.totalPages))
          return
        }
        setResult({ ...data, requestKey })
      } catch (error) {
        if (!controller.signal.aborted) {
          setRequestError({
            requestKey,
            message: error instanceof Error ? error.message : "Unable to load expenses.",
          })
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void loadExpenses()
    return () => controller.abort()
  }, [ready, query, requestKey, page, searchPending, validationError])

  const refreshExpenses = useCallback(() => {
    window.dispatchEvent(new Event("budget:updated"))
  }, [])

  function changeFilters(patch: Partial<ExpenseFilterState>) {
    const next = { ...filters, ...patch }
    setFilters(next)
    setPage(1)
    const url = new URL(window.location.href)
    for (const key of EXPENSE_FILTER_QUERY_KEYS) url.searchParams.delete(key)
    expenseSearchParams(next).forEach((value, key) => url.searchParams.set(key, value))
    url.searchParams.set("year", next.year)
    url.searchParams.set("month", next.month)
    window.history.replaceState(window.history.state, "", url)
  }

  function resetFilters() {
    changeFilters(defaultExpenseFilters())
  }

  function addExpense() {
    setDuplicating(undefined)
    setShowAdd(true)
  }

  function openGenerate() {
    const now = new Date()
    const year = filters.year && filters.month !== "0" ? Number(filters.year) : now.getFullYear()
    const month =
      filters.year && filters.month !== "0" ? Number(filters.month) : now.getMonth() + 1
    setGenerationPeriod(`${year}-${String(month).padStart(2, "0")}`)
    setGenerateOpen(true)
  }

  async function handleGenerate() {
    if (generating || !/^\d{4}-(0[1-9]|1[0-2])$/.test(generationPeriod)) return
    const [year, month] = generationPeriod.split("-").map(Number)
    if (year < 1900) return
    setGenerating(true)
    try {
      const response = await fetch("/api/subscriptions/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ year, month }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Generation failed")
      if (data.generated > 0) {
        toast.success(`Generated ${pluralize(data.generated, "recurring expense")}`)
      } else {
        toast.info("No new recurring expenses")
      }
      setGenerateOpen(false)
      refreshExpenses()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to generate recurring expenses")
    } finally {
      setGenerating(false)
    }
  }

  const current =
    result?.requestKey === requestKey && !searchPending && !validationError ? result : null
  const busy = !ready || searchPending || (loading && !validationError)
  const error =
    validationError ?? (requestError?.requestKey === requestKey ? requestError.message : null)
  const start = current && current.total > 0 ? (page - 1) * pageSize + 1 : 0
  const end = current ? Math.min(page * pageSize, current.total) : 0

  return (
    <div className="page-enter space-y-6">
      <PageHeader
        eyebrow="Activity"
        title="Expenses"
        description="Search, categorize, and review every transaction."
        actions={
          <>
            <ExportCsvButton
              filters={filters}
              disabled={!current || current.total === 0 || busy}
              className="flex-1 sm:flex-none"
            />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  className="h-11 w-11 rounded-xl px-0"
                  aria-label="More expense actions"
                >
                  <MoreHorizontal className="size-4" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="rounded-xl p-1.5">
                <DropdownMenuItem className="min-h-10 rounded-lg" onSelect={() => setShowImport(true)}>
                  <Upload className="size-4" aria-hidden="true" />
                  Import CSV
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="min-h-10 rounded-lg"
                  onSelect={openGenerate}
                  disabled={generating}
                >
                  <CalendarPlus className="size-4" aria-hidden="true" />
                  {generating ? "Generating..." : "Generate recurring"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button className="h-11 flex-1 gap-2 rounded-xl sm:flex-none" onClick={addExpense}>
              <Plus className="size-4" aria-hidden="true" />
              Add expense
            </Button>
          </>
        }
      />

      <ExpenseFilters
        filters={filters}
        categories={categories}
        onChange={changeFilters}
        onReset={resetFilters}
      />

      {categoryError && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-card p-3.5 text-sm"
          role="alert"
        >
          <p>{categoryError}</p>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-xl"
            onClick={() => setCategoryRevision((value) => value + 1)}
          >
            Retry categories
          </Button>
        </div>
      )}

      <section className="space-y-3" aria-label="Matching expenses" aria-busy={busy}>
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3 text-sm sm:px-5"
          aria-live="polite"
          aria-atomic="true"
        >
          <div className="flex items-baseline gap-2">
            <span className="font-semibold tabular-nums">
              {current ? pluralize(current.total, "matching expense") : "Loading..."}
            </span>
            {current && current.totalPages > 1 && (
              <span className="text-xs text-muted-foreground">across all pages</span>
            )}
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xs text-muted-foreground">Net total</span>
            <span className="text-base font-semibold tabular-nums text-primary">
              {current ? formatCurrency(current.totalAmount) : "—"}
            </span>
          </div>
        </div>

        <PageState
          loading={busy}
          error={error}
          variant="table"
          onRetry={() => setRevision((value) => value + 1)}
        />

        {current && !error && (
          <>
            <ExpenseTable
              key={requestKey}
              expenses={current.expenses}
              categories={categories}
              sortBy={filters.sortBy}
              sortOrder={filters.sortOrder}
              selectionKey={requestKey}
              onSort={(sortBy, sortOrder) => changeFilters({ sortBy, sortOrder })}
              onEdit={setEditing}
              onDuplicate={(expense) => {
                setDuplicating(expense)
                setShowAdd(true)
              }}
              onRefresh={refreshExpenses}
              onAdd={addExpense}
              onReset={resetFilters}
            />

            {current.total > 0 && (
              <nav
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-3 sm:px-4"
                aria-label="Expense pagination"
              >
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <span>
                    Showing {start.toLocaleString()}–{end.toLocaleString()} of{" "}
                    {current.total.toLocaleString()}
                  </span>
                  <Select
                    value={String(pageSize)}
                    onValueChange={(value) => {
                      setPageSize(Number(value))
                      setPage(1)
                    }}
                  >
                    <SelectTrigger className="h-10 w-28 rounded-xl" aria-label="Expenses per page">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[25, 50, 100].map((size) => (
                        <SelectItem key={size} value={String(size)}>
                          {size} / page
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    className="size-10 rounded-xl px-0"
                    aria-label="First page"
                    disabled={page === 1}
                    onClick={() => setPage(1)}
                  >
                    <ChevronsLeft className="size-4" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="size-10 rounded-xl px-0"
                    aria-label="Previous page"
                    disabled={page === 1}
                    onClick={() => setPage((value) => value - 1)}
                  >
                    <ChevronLeft className="size-4" aria-hidden="true" />
                  </Button>
                  <span className="px-2.5 text-xs tabular-nums">
                    {page} / {current.totalPages}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    className="size-10 rounded-xl px-0"
                    aria-label="Next page"
                    disabled={page >= current.totalPages}
                    onClick={() => setPage((value) => value + 1)}
                  >
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="size-10 rounded-xl px-0"
                    aria-label="Last page"
                    disabled={page >= current.totalPages}
                    onClick={() => setPage(current.totalPages)}
                  >
                    <ChevronsRight className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </nav>
            )}
          </>
        )}
      </section>

      <ExpenseForm
        categories={categories}
        defaultExpense={duplicating}
        open={showAdd}
        onOpenChange={(open) => {
          setShowAdd(open)
          if (!open) setDuplicating(undefined)
        }}
        onSuccess={refreshExpenses}
      />

      {editing && (
        <ExpenseForm
          expense={editing}
          categories={categories}
          open={true}
          onOpenChange={(open) => {
            if (!open) setEditing(undefined)
          }}
          onSuccess={refreshExpenses}
        />
      )}

      <Dialog
        open={generateOpen}
        onOpenChange={(open) => {
          if (!generating) setGenerateOpen(open)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Generate recurring expenses</DialogTitle>
            <DialogDescription>
              Choose the month for the recurring expenses to add. Existing generated entries are
              skipped.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              void handleGenerate()
            }}
            className="space-y-4"
          >
            <div className="space-y-2">
              <label htmlFor="generation-period" className="text-sm font-medium">
                Target month
              </label>
              <Input
                id="generation-period"
                type="month"
                min="1900-01"
                max="9999-12"
                required
                className="h-11 rounded-xl"
                value={generationPeriod}
                onChange={(event) => setGenerationPeriod(event.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="h-11 rounded-xl"
                disabled={generating}
                onClick={() => setGenerateOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="h-11 rounded-xl"
                disabled={generating || !generationPeriod}
              >
                {generating ? "Generating..." : "Generate expenses"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ImportCsvDialog
        categories={categories}
        open={showImport}
        onOpenChange={setShowImport}
        onSuccess={refreshExpenses}
      />
    </div>
  )
}
