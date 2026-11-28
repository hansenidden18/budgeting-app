import * as React from "react"
import { cn } from "@/lib/utils"

interface StatCardProps {
  label: string
  value: React.ReactNode
  subtitle?: React.ReactNode
  icon?: React.ReactNode
  footer?: React.ReactNode
  valueClassName?: string
  className?: string
}

export function StatCard({
  label,
  value,
  subtitle,
  icon,
  footer,
  valueClassName,
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "flex flex-col justify-between rounded-2xl border bg-card p-5 sm:p-6",
        className
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow text-muted-foreground">{label}</p>
        {icon && (
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-primary">
            {icon}
          </span>
        )}
      </div>
      <div className="my-3.5">
        <p className={cn("text-3xl font-semibold tracking-tight", valueClassName)}>
          {value}
        </p>
        {subtitle && (
          <p className="mt-1.5 text-xs text-muted-foreground">{subtitle}</p>
        )}
      </div>
      {footer && (
        <div className="border-t pt-3 text-xs text-muted-foreground">
          {footer}
        </div>
      )}
    </div>
  )
}
