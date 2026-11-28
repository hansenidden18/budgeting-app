"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { MONTH_NAMES } from "@/lib/utils"

interface PeriodFilterProps {
  month: string
  year: string
  onMonthChange: (v: string) => void
  onYearChange: (v: string) => void
}

export function PeriodFilter({ month, year, onMonthChange, onYearChange }: PeriodFilterProps) {
  const currentYear = new Date().getFullYear()
  const years = Array.from({ length: 5 }, (_, i) => String(currentYear - i))
  const yearChoices = [...new Set([...years, year])].sort((a, b) => Number(b) - Number(a))

  function move(offset: number) {
    const date = new Date(Number(year), Number(month) - 1 + offset, 1)
    onYearChange(String(date.getFullYear()))
    onMonthChange(String(date.getMonth() + 1))
  }

  return (
    <div className="flex w-full items-center gap-1 rounded-xl border bg-card p-1 sm:w-auto">
      <Button
        variant="ghost"
        size="icon"
        className="size-9 shrink-0 rounded-lg"
        onClick={() => move(-1)}
        disabled={Number(year) <= 1900 && month === "1"}
        aria-label="Previous month"
      >
        <ChevronLeft className="size-4" />
      </Button>
      <Select value={month} onValueChange={onMonthChange}>
        <SelectTrigger aria-label="Month" className="flex-1 border-0 shadow-none sm:w-32 sm:flex-none">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {MONTH_NAMES.map((label, index) => (
            <SelectItem key={label} value={String(index + 1)}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={year} onValueChange={onYearChange}>
        <SelectTrigger aria-label="Year" className="w-20 border-0 shadow-none">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {yearChoices.map((y) => (
            <SelectItem key={y} value={y}>
              {y}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        variant="ghost"
        size="icon"
        className="size-9 shrink-0 rounded-lg"
        onClick={() => move(1)}
        disabled={Number(year) >= 9999 && month === "12"}
        aria-label="Next month"
      >
        <ChevronRight className="size-4" />
      </Button>
    </div>
  )
}
