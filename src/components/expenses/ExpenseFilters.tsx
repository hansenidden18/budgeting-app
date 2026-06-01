"use client"

import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { TagsSelector } from "@/components/ui/tags-selector"
import type { Category } from "@/lib/types"

interface ExpenseFiltersProps {
  month: string
  year: string
  selectedCategoryIds: string[]
  search: string
  onMonthChange: (v: string) => void
  onYearChange: (v: string) => void
  onCategoryChange: (ids: string[]) => void
  onSearchChange: (v: string) => void
  categories: Category[]
}

const MONTHS = [
  { value: "0", label: "All months" },
  { value: "1", label: "January" },
  { value: "2", label: "February" },
  { value: "3", label: "March" },
  { value: "4", label: "April" },
  { value: "5", label: "May" },
  { value: "6", label: "June" },
  { value: "7", label: "July" },
  { value: "8", label: "August" },
  { value: "9", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
]

const currentYear = new Date().getFullYear()
const YEARS = Array.from({ length: 5 }, (_, i) => String(currentYear - i))

export function ExpenseFilters({
  month, year, selectedCategoryIds, search,
  onMonthChange, onYearChange, onCategoryChange, onSearchChange,
  categories,
}: ExpenseFiltersProps) {
  const categoryTags = categories.map((cat) => ({
    id: String(cat.id),
    label: cat.name,
    color: cat.color,
  }))

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <Select value={year} onValueChange={onYearChange}>
          <SelectTrigger className="flex-1 min-w-[110px] sm:w-28 sm:flex-none">
            <SelectValue placeholder="Year" />
          </SelectTrigger>
          <SelectContent>
            {YEARS.map((y) => (
              <SelectItem key={y} value={y}>{y}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={month} onValueChange={onMonthChange}>
          <SelectTrigger className="flex-1 min-w-[130px] sm:w-36 sm:flex-none">
            <SelectValue placeholder="Month" />
          </SelectTrigger>
          <SelectContent>
            {MONTHS.map((m) => (
              <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Input
          placeholder="Search description..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full sm:w-52"
        />
      </div>

      {/* Category tag filter - click to toggle, multi-select, instant */}
      <div>
        <p className="text-xs text-muted-foreground mb-1.5 font-medium">
          Filter by category
          {selectedCategoryIds.length > 0 && (
            <span className="ml-1.5 text-foreground">({selectedCategoryIds.length} selected)</span>
          )}
        </p>
        <TagsSelector
          tags={categoryTags}
          selectedIds={selectedCategoryIds}
          onSelectionChange={onCategoryChange}
        />
      </div>
    </div>
  )
}
