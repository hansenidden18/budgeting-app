"use client"

import { ChevronDown, RotateCcw, Search, SlidersHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { MONTH_NAMES } from "@/lib/utils"
import type { ExpenseFilterState } from "@/lib/expense-filters"
import type { Category } from "@/lib/types"

interface ExpenseFiltersProps {
  filters: ExpenseFilterState
  categories: Category[]
  onChange: (patch: Partial<ExpenseFilterState>) => void
  onReset: () => void
}

const MONTHS = ["All months", ...MONTH_NAMES]

export function ExpenseFilters({
  filters,
  categories,
  onChange,
  onReset,
}: ExpenseFiltersProps) {
  const currentYear = new Date().getFullYear()
  const years = [
    ...new Set(
      [
        ...Array.from({ length: 12 }, (_, index) => String(currentYear + 1 - index)),
        filters.year,
      ].filter(Boolean)
    ),
  ].sort((a, b) => Number(b) - Number(a))

  const advancedCount =
    [filters.startDate, filters.endDate, filters.minAmount, filters.maxAmount].filter(Boolean)
      .length + filters.selectedCategoryIds.length

  return (
    <section
      className="space-y-3.5 rounded-2xl border bg-card p-4 sm:p-5"
      aria-label="Expense filters"
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1fr)_150px_120px_auto] sm:items-end">
        <div className="col-span-2 space-y-1.5 sm:col-span-1">
          <label htmlFor="expense-search" className="text-xs font-medium text-muted-foreground">
            Description
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="expense-search"
              type="search"
              value={filters.search}
              onChange={(event) => onChange({ search: event.target.value })}
              placeholder="Search your expenses..."
              className="h-11 rounded-xl pl-9"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="expense-month" className="text-xs font-medium text-muted-foreground">
            Month
          </label>
          <Select
            value={filters.month}
            disabled={!filters.year}
            onValueChange={(month) => onChange({ month, startDate: "", endDate: "" })}
          >
            <SelectTrigger id="expense-month" className="h-11 w-full rounded-xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MONTHS.map((month, index) => (
                <SelectItem key={index} value={String(index)}>
                  {month}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="expense-year" className="text-xs font-medium text-muted-foreground">
            Year
          </label>
          <Select
            value={filters.year || "all"}
            onValueChange={(year) =>
              onChange({
                year: year === "all" ? "" : year,
                ...(year === "all" ? { month: "0" } : {}),
                startDate: "",
                endDate: "",
              })
            }
          >
            <SelectTrigger id="expense-year" className="h-11 w-full rounded-xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All years</SelectItem>
              {years.map((year) => (
                <SelectItem key={year} value={year}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Button
          type="button"
          variant="ghost"
          className="col-span-2 h-11 gap-2 rounded-xl px-3 text-muted-foreground sm:col-span-1"
          onClick={onReset}
          title="Reset to the current month"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          Reset
        </Button>
      </div>

      <details className="group border-t pt-2.5">
        <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-2">
            <SlidersHorizontal className="size-3.5 text-primary" aria-hidden="true" />
            <span>Advanced filters</span>
            {advancedCount > 0 && (
              <span className="rounded-full bg-primary/12 px-2 py-0.5 text-[11px] font-semibold text-primary">
                {advancedCount} active
              </span>
            )}
          </span>
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
        </summary>

        <div className="space-y-4 pt-3">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <div className="min-w-0 space-y-1.5">
              <label
                htmlFor="expense-start-date"
                className="text-xs font-medium text-muted-foreground"
              >
                From date
              </label>
              <Input
                id="expense-start-date"
                type="date"
                value={filters.startDate}
                onChange={(event) =>
                  onChange({
                    startDate: event.target.value,
                    ...(event.target.value ? { month: "0", year: "" } : {}),
                  })
                }
                className="h-11 min-w-0 rounded-xl"
                aria-describedby="expense-range-hint"
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <label
                htmlFor="expense-end-date"
                className="text-xs font-medium text-muted-foreground"
              >
                Through date
              </label>
              <Input
                id="expense-end-date"
                type="date"
                value={filters.endDate}
                onChange={(event) =>
                  onChange({
                    endDate: event.target.value,
                    ...(event.target.value ? { month: "0", year: "" } : {}),
                  })
                }
                className="h-11 min-w-0 rounded-xl"
                aria-describedby="expense-range-hint"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="expense-min-amount"
                className="text-xs font-medium text-muted-foreground"
              >
                Minimum ($)
              </label>
              <Input
                id="expense-min-amount"
                type="number"
                step="any"
                inputMode="decimal"
                value={filters.minAmount}
                onChange={(event) => onChange({ minAmount: event.target.value })}
                placeholder="No minimum"
                className="h-11 rounded-xl"
                aria-describedby="expense-range-hint"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="expense-max-amount"
                className="text-xs font-medium text-muted-foreground"
              >
                Maximum ($)
              </label>
              <Input
                id="expense-max-amount"
                type="number"
                step="any"
                inputMode="decimal"
                value={filters.maxAmount}
                onChange={(event) => onChange({ maxAmount: event.target.value })}
                placeholder="No maximum"
                className="h-11 rounded-xl"
                aria-describedby="expense-range-hint"
              />
            </div>
          </div>

          <p id="expense-range-hint" className="text-xs text-muted-foreground">
            Custom dates replace month and year. Negative amounts are reimbursements.
          </p>

          <fieldset className="space-y-2 border-t pt-3">
            <legend className="pr-2 text-xs font-medium text-muted-foreground">
              Categories
              {filters.selectedCategoryIds.length > 0
                ? ` (${filters.selectedCategoryIds.length} selected)`
                : ""}
            </legend>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                aria-pressed={filters.selectedCategoryIds.length === 0}
                className={`h-10 rounded-full px-3.5 text-xs ${
                  filters.selectedCategoryIds.length === 0
                    ? "border-primary/40 bg-primary/12 text-primary"
                    : "text-muted-foreground"
                }`}
                onClick={() => onChange({ selectedCategoryIds: [] })}
              >
                All categories
              </Button>
              {categories.map((category) => {
                const id = String(category.id)
                const selected = filters.selectedCategoryIds.includes(id)
                return (
                  <Button
                    key={id}
                    type="button"
                    variant="outline"
                    aria-pressed={selected}
                    className={`h-10 gap-2 rounded-full px-3.5 text-xs ${
                      selected
                        ? "border-primary/40 bg-primary/12 text-primary"
                        : "text-muted-foreground"
                    }`}
                    onClick={() =>
                      onChange({
                        selectedCategoryIds: selected
                          ? filters.selectedCategoryIds.filter((value) => value !== id)
                          : [...filters.selectedCategoryIds, id],
                      })
                    }
                  >
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: category.color }}
                      aria-hidden="true"
                    />
                    {category.name}
                  </Button>
                )
              })}
            </div>
          </fieldset>
        </div>
      </details>
    </section>
  )
}
