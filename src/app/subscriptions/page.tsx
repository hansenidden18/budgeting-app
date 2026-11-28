"use client"

import { useEffect, useState, useCallback } from "react"
import { CalendarClock, Plus, Repeat } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/ui/page-header"
import { PageState } from "@/components/ui/page-state"
import { StatCard } from "@/components/ui/stat-card"
import { SubscriptionList } from "@/components/subscriptions/SubscriptionList"
import { SubscriptionForm } from "@/components/subscriptions/SubscriptionForm"
import { formatCurrency, pluralize } from "@/lib/utils"
import type { Subscription, Category } from "@/lib/types"

export default function SubscriptionsPage() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [showAdd, setShowAdd] = useState(false)
  const [editing, setEditing] = useState<Subscription | undefined>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [subscriptionsRes, categoriesRes] = await Promise.all([
        fetch("/api/subscriptions"),
        fetch("/api/categories"),
      ])
      if (!subscriptionsRes.ok || !categoriesRes.ok) {
        throw new Error("Subscriptions request failed")
      }
      const [subscriptionsData, categoriesData] = await Promise.all([
        subscriptionsRes.json(),
        categoriesRes.json(),
      ])
      setSubscriptions(subscriptionsData)
      setCategories(categoriesData)
    } catch {
      setError("Unable to load subscriptions.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchData()
  }, [fetchData])

  const activeMonthly = subscriptions.filter((s) => s.active)
  const monthlyTotal = activeMonthly.reduce((sum, s) => {
    if (s.frequency === "MONTHLY") return sum + s.amount
    if (s.frequency === "YEARLY") return sum + s.amount / 12
    if (s.frequency === "WEEKLY") return sum + s.amount * 4.33
    return sum
  }, 0)

  return (
    <div className="page-enter space-y-6">
      <PageHeader
        eyebrow="Recurring"
        title="Subscriptions"
        description="Manage recurring bills and keep upcoming expenses predictable."
        actions={
          <Button className="h-11 w-full rounded-xl sm:w-auto" onClick={() => setShowAdd(true)}>
            <Plus className="size-4" />
            Add subscription
          </Button>
        }
      />

      <PageState loading={loading} error={error} variant="cards-table" onRetry={fetchData} />

      {!loading && !error && (
        <>
          <section className="grid gap-4 sm:grid-cols-2" aria-label="Subscription cost summary">
            <StatCard
              label="Estimated monthly cost"
              value={formatCurrency(monthlyTotal)}
              subtitle={pluralize(activeMonthly.length, "active subscription")}
              icon={<Repeat className="size-4" />}
            />
            <StatCard
              label="Estimated yearly cost"
              value={formatCurrency(monthlyTotal * 12)}
              subtitle="Annualized from active schedules."
              icon={<CalendarClock className="size-4" />}
            />
          </section>

          <SubscriptionList
            subscriptions={subscriptions}
            onEdit={(sub) => setEditing(sub)}
            onAdd={() => setShowAdd(true)}
            onRefresh={fetchData}
          />
        </>
      )}

      <SubscriptionForm
        categories={categories}
        open={showAdd}
        onOpenChange={setShowAdd}
        onSuccess={fetchData}
      />

      {editing && (
        <SubscriptionForm
          subscription={editing}
          categories={categories}
          open={!!editing}
          onOpenChange={(open) => !open && setEditing(undefined)}
          onSuccess={fetchData}
        />
      )}
    </div>
  )
}
