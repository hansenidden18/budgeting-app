"use client"

import { useEffect, useState, useCallback } from "react"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/ui/page-header"
import { PageState } from "@/components/ui/page-state"
import { PeriodFilter } from "@/components/dashboard/PeriodFilter"
import { CategoryList } from "@/components/categories/CategoryList"
import { CategoryForm } from "@/components/categories/CategoryForm"
import type { Category, CategoryBudgetStatus } from "@/lib/types"

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([])
  const [budgets, setBudgets] = useState<CategoryBudgetStatus[]>([])
  const [showAdd, setShowAdd] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const now = new Date()
  const [year, setYear] = useState(String(now.getFullYear()))
  const [month, setMonth] = useState(String(now.getMonth() + 1))

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [categoriesResponse, budgetsResponse] = await Promise.all([
        fetch("/api/categories"),
        fetch(`/api/category-budgets?year=${year}&month=${month}`),
      ])
      if (!categoriesResponse.ok || !budgetsResponse.ok) {
        throw new Error("Categories request failed")
      }
      const [categoryData, budgetData] = await Promise.all([
        categoriesResponse.json(),
        budgetsResponse.json(),
      ])
      setCategories(categoryData)
      setBudgets(budgetData)
    } catch {
      setError("Unable to load categories.")
    } finally {
      setLoading(false)
    }
  }, [year, month])

  useEffect(() => {
    void fetchData()
  }, [fetchData])

  return (
    <div className="page-enter space-y-6">
      <PageHeader
        eyebrow="Organize"
        title="Categories"
        description="Group your expenses and set optional monthly spending limits."
        actions={
          <>
            <PeriodFilter
              month={month}
              year={year}
              onMonthChange={setMonth}
              onYearChange={setYear}
            />
            <Button
              className="h-11 w-full rounded-xl sm:w-auto"
              onClick={() => setShowAdd(true)}
            >
              <Plus className="size-4" />
              Add category
            </Button>
          </>
        }
      />

      <PageState loading={loading} error={error} variant="grid" onRetry={fetchData} />

      {!loading && !error && (
        <CategoryList
          categories={categories}
          budgets={budgets}
          year={Number(year)}
          month={Number(month)}
          onAdd={() => setShowAdd(true)}
          onRefresh={fetchData}
        />
      )}

      <CategoryForm open={showAdd} onOpenChange={setShowAdd} onSuccess={fetchData} />
    </div>
  )
}
