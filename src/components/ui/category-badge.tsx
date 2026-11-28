import { cn } from "@/lib/utils"

interface CategoryBadgeProps {
  label: string
  color: string
  className?: string
}

export function CategoryBadge({ label, color, className }: CategoryBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-full border border-border/70 bg-muted/70 px-2.5 py-1 text-xs font-medium text-foreground",
        className
      )}
    >
      <span
        className="size-2 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
      <span className="truncate">{label}</span>
    </span>
  )
}
