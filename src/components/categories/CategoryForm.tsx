"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import type { Category } from "@/lib/types"

const PRESET_COLORS = [
  "#0f766e",
  "#16a34a",
  "#2563eb",
  "#4f46e5",
  "#9333ea",
  "#db2777",
  "#dc2626",
  "#d97706",
  "#65a30d",
  "#475569",
]

interface CategoryFormProps {
  category?: Category
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

export function CategoryForm({ category, open, onOpenChange, onSuccess }: CategoryFormProps) {
  const [name, setName] = useState(category?.name ?? "")
  const [color, setColor] = useState(category?.color ?? "#0f766e")
  const [loading, setLoading] = useState(false)

  const isEdit = !!category

  useEffect(() => {
    if (open) {
      setName(category?.name ?? "")
      setColor(category?.color ?? "#0f766e")
    }
  }, [open, category])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return

    setLoading(true)
    try {
      const res = await fetch(
        isEdit ? `/api/categories/${category.id}` : "/api/categories",
        {
          method: isEdit ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: name.trim(), color }),
        }
      )
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error ?? "Something went wrong")
      } else {
        toast.success(isEdit ? "Category updated" : "Category created")
        onOpenChange(false)
        onSuccess()
      }
    } catch {
      toast.error("Network error")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !loading && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit category" : "New category"}</DialogTitle>
          <DialogDescription>
            Choose a clear name and accent color for charts and badges.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="category-name">Name</Label>
            <Input
              id="category-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Groceries, Transport"
              className="h-11 rounded-xl"
              required
            />
          </div>

          <div className="space-y-2.5">
            <Label>Color</Label>
            <div className="flex flex-wrap items-center gap-2">
              {PRESET_COLORS.map((swatch) => {
                const selected = color.toLowerCase() === swatch
                return (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() => setColor(swatch)}
                    aria-label={`Select color ${swatch}`}
                    aria-pressed={selected}
                    className={`size-8 rounded-full transition-transform hover:scale-105 ${
                      selected ? "ring-2 ring-ring ring-offset-2 ring-offset-card" : ""
                    }`}
                    style={{ backgroundColor: swatch }}
                  />
                )
              })}
              <label
                className="flex h-8 cursor-pointer items-center gap-2 rounded-full border bg-muted/60 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                title="Custom color"
              >
                <input
                  id="color"
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="size-4 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span className="font-mono">{color}</span>
              </label>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-xl"
              disabled={loading}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" className="h-11 rounded-xl" disabled={loading}>
              {loading ? "Saving..." : isEdit ? "Save changes" : "Create category"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
