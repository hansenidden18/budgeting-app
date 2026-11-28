import { AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"

interface PageStateProps {
  loading: boolean
  error: string | null
  onRetry: () => void
  variant?: "cards-table" | "cards-grid" | "table" | "grid" | "list"
}

export function PageState({
  loading,
  error,
  onRetry,
  variant = "table",
}: PageStateProps) {
  if (loading) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading">
        <span className="sr-only">Loading...</span>
        {(variant === "cards-table" || variant === "cards-grid") && (
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-36 animate-pulse rounded-2xl border bg-card/70" />
            ))}
          </div>
        )}
        {(variant === "table" || variant === "cards-table") && (
          <div className="overflow-hidden rounded-2xl border bg-card/70">
            <div className="h-12 border-b bg-muted/40" />
            <div className="divide-y p-4">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-center justify-between gap-4 py-3.5">
                  <div className="h-4 w-44 animate-pulse rounded-md bg-muted" />
                  <div className="h-4 w-20 animate-pulse rounded-md bg-muted" />
                </div>
              ))}
            </div>
          </div>
        )}
        {(variant === "grid" || variant === "cards-grid") && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-36 animate-pulse rounded-2xl border bg-card/70" />
            ))}
          </div>
        )}
        {variant === "list" && (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-2xl border bg-card/70" />
            ))}
          </div>
        )}
      </div>
    )
  }

  if (!error) return null

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm"
      role="alert"
    >
      <div className="flex items-center gap-2.5">
        <AlertCircle className="size-4 shrink-0 text-destructive" aria-hidden="true" />
        <span>{error}</span>
      </div>
      <Button type="button" variant="outline" size="sm" className="h-9 rounded-xl" onClick={onRetry}>
        Try again
      </Button>
    </div>
  )
}
