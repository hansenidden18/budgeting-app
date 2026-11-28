"use client"

import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatCurrency } from "@/lib/utils"

interface YtdTableData {
  categories: string[]
  months: string[]
  data: Record<string, Record<string, number>>
  colors: Record<string, string>
}

interface YtdSummaryTableProps {
  ytdTable: YtdTableData
}

export function YtdSummaryTable({ ytdTable }: YtdSummaryTableProps) {
  const { categories, months, data, colors } = ytdTable

  if (!categories.length) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        No data for this year
      </p>
    )
  }

  const monthTotals = months.map((m) =>
    categories.reduce((sum, cat) => sum + (data[cat]?.[m] ?? 0), 0)
  )
  const grandTotal = monthTotals.reduce((a, b) => a + b, 0)

  return (
    <Table>
      <TableHeader>
        <TableRow className="bg-muted hover:bg-muted">
          <TableHead className="sticky left-0 z-10 border-r bg-muted px-4 whitespace-nowrap">
            Category
          </TableHead>
          {months.map((m) => (
            <TableHead key={m} className="px-3 text-right whitespace-nowrap">
              {m}
            </TableHead>
          ))}
          <TableHead className="px-4 text-right font-semibold whitespace-nowrap">
            Total
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {categories.map((cat) => {
          const rowTotal = months.reduce((sum, m) => sum + (data[cat]?.[m] ?? 0), 0)
          return (
            <TableRow key={cat} className="hover:bg-muted/30">
              <TableCell className="sticky left-0 z-10 border-r bg-card px-4 font-medium whitespace-nowrap">
                <span className="flex items-center gap-2">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: colors[cat] }}
                  />
                  {cat}
                </span>
              </TableCell>
              {months.map((m) => (
                <TableCell
                  key={m}
                  className="px-3 text-right tabular-nums text-muted-foreground"
                >
                  {data[cat]?.[m] ? formatCurrency(data[cat][m]) : "—"}
                </TableCell>
              ))}
              <TableCell className="px-4 text-right font-semibold tabular-nums">
                {formatCurrency(rowTotal)}
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
      <TableFooter className="bg-muted">
        <TableRow className="font-semibold hover:bg-muted">
          <TableCell className="sticky left-0 z-10 border-r bg-muted px-4">
            Total
          </TableCell>
          {monthTotals.map((t, i) => (
            <TableCell key={i} className="px-3 text-right tabular-nums">
              {formatCurrency(t)}
            </TableCell>
          ))}
          <TableCell className="px-4 text-right tabular-nums">
            {formatCurrency(grandTotal)}
          </TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  )
}
