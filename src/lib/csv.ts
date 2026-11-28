export interface ParsedExpenseRow {
  date: Date
  description: string
  category: string
  amount: number
}

export interface CsvRowIssue {
  rowNumber: number
  message: string
}

export interface CsvAnalysis {
  rows: Array<ParsedExpenseRow & { rowNumber: number }>
  invalidRows: CsvRowIssue[]
}

export function analyzeCsv(content: string): CsvAnalysis {
  const rawRows = parseCsvRows(content)
  const rows: CsvAnalysis["rows"] = []
  const invalidRows: CsvRowIssue[] = []

  for (let index = 0; index < rawRows.length; index++) {
    const cols = rawRows[index]
    const rowNumber = index + 1
    if (cols.length < 4) {
      invalidRows.push({ rowNumber, message: "Expected four columns" })
      continue
    }

    const [rawDate, rawDescription, rawCategory, rawAmount] = cols
    if (isHeaderRow(rawDate, rawDescription, rawCategory, rawAmount)) continue
    if (!rawDate || !rawDescription || !rawAmount) {
      invalidRows.push({ rowNumber, message: "Date, description, and amount are required" })
      continue
    }

    const date = parseFlexibleDate(rawDate)
    if (!date) {
      invalidRows.push({ rowNumber, message: "Invalid date" })
      continue
    }

    const amount = parseAmount(rawAmount)
    if (!Number.isFinite(amount) || amount === 0) {
      invalidRows.push({ rowNumber, message: "Amount must be a non-zero number" })
      continue
    }

    rows.push({
      rowNumber,
      date,
      description: rawDescription.trim(),
      category: rawCategory.trim(),
      amount,
    })
  }

  return { rows, invalidRows }
}

export function parseCsv(content: string): ParsedExpenseRow[] {
  return analyzeCsv(content).rows.map(({ rowNumber: _rowNumber, ...row }) => row)
}

function parseCsvRows(content: string): string[][] {
  const normalized = content.replace(/\uFEFF/g, "")
  const rows: string[][] = []

  let row: string[] = []
  let current = ""
  let inQuotes = false

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i]
    const next = normalized[i + 1]

    if (ch === '"') {
      if (inQuotes && next === '"') {
        current += '"'
        i += 1
        continue
      }
      inQuotes = !inQuotes
      continue
    }

    if (!inQuotes && ch === ",") {
      row.push(current)
      current = ""
      continue
    }

    if (!inQuotes && ch === "\r") {
      continue
    }

    if (!inQuotes && ch === "\n") {
      row.push(current)
      if (row.some((cell) => cell.trim().length > 0)) {
        rows.push(row.map((field) => field.trim()))
      }
      row = []
      current = ""
      continue
    }

    current += ch
  }

  row.push(current)
  if (row.length > 1 || row[0].trim()) {
    rows.push(row.map((field) => field.trim()))
  }

  return rows
}

function isHeaderRow(
  date: string,
  description: string,
  category: string,
  amount: string,
): boolean {
  return (
    date.trim().toLowerCase() === "date" &&
    description.trim().toLowerCase() === "description" &&
    category.trim().toLowerCase() === "category" &&
    amount.trim().toLowerCase() === "amount"
  )
}

function parseAmount(raw: string): number {
  const cleaned = raw
    .replace(/[$,\s']/g, "")
    .replace(/^"|"$/g, "")
    .replace(/^\((.*)\)$/, "-$1")
  return parseFloat(cleaned)
}

function parseFlexibleDate(raw: string): Date | null {
  const cleaned = raw.replace(/['"]/g, "").trim()
  if (!cleaned) return null

  const parts = cleaned.split(/[\/\-]/)
  if (parts.length === 3) {
    const first = parseInt(parts[0], 10)
    const second = parseInt(parts[1], 10)
    const third = parseInt(parts[2], 10)
    if (isNaN(first) || isNaN(second) || isNaN(third)) {
      const fallback = new Date(cleaned)
      if (!isNaN(fallback.getTime())) return fallback
    } else {
      let month: number
      let day: number
      let year: number

      if (parts[0].length === 4) {
        year = first
        month = second
        day = third
      } else {
        month = Math.max(1, Math.min(first, 12))
        day = Math.max(1, Math.min(second, 31))
        year = third < 100 ? third + 2000 : third
      }

      const d = new Date(year, month - 1, day)
      if (!isNaN(d.getTime())) return d
    }
  }

  const d = new Date(cleaned)
  if (!isNaN(d.getTime())) return d

  return null
}

export function generateCsv(
  expenses: Array<{
    date: Date | string
    description: string
    category: { name: string }
    amount: number
  }>,
): string {
  const header = "Date,Description,Category,Amount"
  const lines = expenses.map((e) => {
    const d = new Date(e.date)
    const dateStr = `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}/${d.getFullYear()}`
    return [
      escapeCsvValue(dateStr),
      escapeCsvValue(e.description),
      escapeCsvValue(e.category.name),
      escapeCsvValue(e.amount.toFixed(2)),
    ].join(",")
  })
  return [header, ...lines].join("\n")
}

function escapeCsvValue(value: string): string {
  if (value.includes('"') || value.includes(",") || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}
