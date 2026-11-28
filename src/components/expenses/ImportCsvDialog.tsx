"use client"

import { useEffect, useRef, useState } from "react"
import { Plus, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog"
import { formatCurrency, pluralize } from "@/lib/utils"
import type { Category } from "@/lib/types"

const RULES_STORAGE_KEY = "budget-import-rules"

interface ImportRule {
  id: string
  match: string
  categoryId: string
}

interface ImportPreview {
  ready: number
  duplicates: number
  unknown: number
  invalid: number
  total: number
  rows: Array<{
    rowNumber: number
    date: string
    description: string
    amount: number
    category: string
    status: "ready" | "duplicate" | "unknown"
    newCategory: boolean
  }>
  invalidRows: Array<{ rowNumber: number; message: string }>
  unknownCategories: string[]
}

interface ImportCsvDialogProps {
  categories: Category[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

export function ImportCsvDialog({ categories, open, onOpenChange, onSuccess }: ImportCsvDialogProps) {
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [createMissing, setCreateMissing] = useState(true)
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [rules, setRules] = useState<ImportRule[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    try {
      const saved = JSON.parse(localStorage.getItem(RULES_STORAGE_KEY) ?? "[]") as ImportRule[]
      setRules(Array.isArray(saved) ? saved : [])
    } catch {
      setRules([])
    }
  }, [open])

  function saveRules(nextRules: ImportRule[]) {
    setRules(nextRules)
    setPreview(null)
    localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(nextRules))
  }

  function makeFormData() {
    const formData = new FormData()
    if (file) formData.append("file", file)
    formData.append("rules", JSON.stringify(rules
      .filter((rule) => rule.match.trim() && rule.categoryId)
      .map((rule) => ({ match: rule.match.trim(), categoryId: Number(rule.categoryId) }))))
    return formData
  }

  async function handlePreview() {
    if (!file) return
    setLoading(true)
    try {
      const response = await fetch(
        `/api/expenses/import?preview=true&createMissing=${createMissing}`,
        { method: "POST", body: makeFormData() },
      )
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? "Preview failed")
      setPreview(data)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Preview failed")
    } finally {
      setLoading(false)
    }
  }

  async function handleImport() {
    if (!file || !preview) return
    setLoading(true)
    try {
      const response = await fetch(
        `/api/expenses/import?createMissing=${createMissing}`,
        { method: "POST", body: makeFormData() },
      )
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? "Import failed")
      toast.success(`Imported ${pluralize(data.imported, "expense")}. Skipped ${data.skipped}.`)
      onOpenChange(false)
      setFile(null)
      setPreview(null)
      if (inputRef.current) inputRef.current.value = ""
      onSuccess()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Import failed")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Import CSV</DialogTitle>
          <DialogDescription>
            Preview Date, Description, Category, Amount rows before importing. Existing duplicates are skipped.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <button
            type="button"
            className="flex w-full cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/30 p-6 transition-colors hover:border-muted-foreground/50"
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="mb-2 h-7 w-7 text-muted-foreground" />
            <span className={file ? "text-sm font-medium" : "text-sm text-muted-foreground"}>
              {file?.name ?? "Select a CSV file"}
            </span>
          </button>
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null)
              setPreview(null)
            }}
          />

          <label className="flex items-center gap-2">
            <input
              id="createMissing"
              type="checkbox"
              checked={createMissing}
              onChange={(event) => {
                setCreateMissing(event.target.checked)
                setPreview(null)
              }}
              className="h-4 w-4 rounded border"
            />
            <span className="text-sm">Create categories that do not exist</span>
          </label>

          <div className="space-y-2 rounded-lg border p-3">
            <div className="flex items-center justify-between">
              <div>
                <Label>Categorization rules</Label>
                <p className="text-xs text-muted-foreground">Match description text, such as Spotify, to a category.</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={categories.length === 0}
                onClick={() => saveRules([...rules, {
                  id: String(Date.now()),
                  match: "",
                  categoryId: categories[0] ? String(categories[0].id) : "",
                }])}
              >
                <Plus className="h-3.5 w-3.5" /> Add rule
              </Button>
            </div>
            {rules.map((rule) => (
              <div key={rule.id} className="flex flex-col gap-2 sm:flex-row">
                <Input
                  aria-label="Description match"
                  placeholder="Description contains..."
                  value={rule.match}
                  onChange={(event) => saveRules(rules.map((item) => (
                    item.id === rule.id ? { ...item, match: event.target.value } : item
                  )))}
                  className="flex-1"
                />
                <Select
                  value={rule.categoryId}
                  onValueChange={(categoryId) => saveRules(rules.map((item) => (
                    item.id === rule.id ? { ...item, categoryId } : item
                  )))}
                >
                  <SelectTrigger className="w-full sm:w-44"><SelectValue placeholder="Category" /></SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={String(category.id)}>{category.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Delete import rule"
                  onClick={() => saveRules(rules.filter((item) => item.id !== rule.id))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>

          {preview && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-xl bg-positive/10 p-2.5 text-center">
                  <p className="text-lg font-semibold text-positive">{preview.ready}</p>
                  <p className="text-xs text-muted-foreground">Ready</p>
                </div>
                <div className="rounded-xl bg-warning/10 p-2.5 text-center">
                  <p className="text-lg font-semibold text-warning">{preview.duplicates}</p>
                  <p className="text-xs text-muted-foreground">Duplicates</p>
                </div>
                <div className="rounded-xl bg-destructive/10 p-2.5 text-center">
                  <p className="text-lg font-semibold text-destructive">{preview.unknown}</p>
                  <p className="text-xs text-muted-foreground">Uncategorized</p>
                </div>
                <div className="rounded-xl bg-muted p-2.5 text-center">
                  <p className="text-lg font-semibold">{preview.invalid}</p>
                  <p className="text-xs text-muted-foreground">Invalid</p>
                </div>
              </div>

              <div className="max-h-56 space-y-1 overflow-y-auto rounded-xl border p-2">
                {preview.rows.map((row) => (
                  <div key={row.rowNumber} className="grid grid-cols-[1fr_auto] gap-3 rounded-lg px-2 py-1.5 text-xs hover:bg-muted/50">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{row.description}</p>
                      <p className="truncate text-muted-foreground">
                        {new Date(row.date).toLocaleDateString()} · {row.category}{row.newCategory ? " (new)" : ""}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium tabular-nums">{formatCurrency(row.amount)}</p>
                      <p className={
                        row.status === "ready"
                          ? "text-positive"
                          : row.status === "duplicate"
                            ? "text-warning"
                            : "text-destructive"
                      }>
                        {row.status}
                      </p>
                    </div>
                  </div>
                ))}
                {preview.invalidRows.map((row) => (
                  <div key={`invalid-${row.rowNumber}`} className="rounded-lg px-2 py-1.5 text-xs text-destructive">
                    Row {row.rowNumber}: {row.message}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" className="h-11 rounded-xl" onClick={() => onOpenChange(false)}>Cancel</Button>
          {preview ? (
            <Button className="h-11 rounded-xl" onClick={handleImport} disabled={loading || preview.ready === 0}>
              {loading ? "Importing..." : `Import ${pluralize(preview.ready, "row")}`}
            </Button>
          ) : (
            <Button className="h-11 rounded-xl" onClick={handlePreview} disabled={!file || loading}>
              {loading ? "Checking..." : "Preview import"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
