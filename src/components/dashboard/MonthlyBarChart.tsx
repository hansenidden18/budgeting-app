"use client"

import { useMemo, useState } from "react"
import { ChevronDown } from "lucide-react"
import { useTheme } from "next-themes"
import { formatCompactCurrency, formatCurrency } from "@/lib/utils"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  Cell,
  Rectangle,
} from "recharts"

interface MonthlyBarChartProps {
  data: Array<{ month: string; [key: string]: number | string }>
  categoryNames: string[]
  categoryColors: Record<string, string>
}

function formatMonthKey(key: string) {
  const [y, m] = key.split("-")
  const d = new Date(parseInt(y), parseInt(m) - 1, 1)
  return d.toLocaleString("en-US", { month: "short", year: "2-digit" })
}

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: Array<{ name: string; value: number; color: string }>
  label?: string
}) {
  if (!active || !payload || !payload.length) return null

  const total = payload.reduce((sum, entry) => sum + (entry.value || 0), 0)

  return (
    <div className="min-w-[180px] rounded-xl border border-border/70 bg-popover/95 p-3 shadow-lg backdrop-blur-md">
      <p className="mb-2 text-xs font-medium text-muted-foreground">
        {label ? formatMonthKey(label) : ""}
      </p>
      {payload
        .filter((e) => e.value !== 0)
        .map((entry, i) => (
          <div key={i} className="flex items-center justify-between gap-4 py-0.5">
            <div className="flex items-center gap-2">
              <div
                className="size-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              <span className="text-xs text-foreground">{entry.name}</span>
            </div>
            <span className="text-xs font-medium tabular-nums text-foreground">
              {formatCurrency(entry.value)}
            </span>
          </div>
        ))}
      <div className="mt-2 flex justify-between border-t border-border/60 pt-2">
        <span className="text-xs font-medium text-muted-foreground">Total</span>
        <span className="text-xs font-semibold tabular-nums text-foreground">
          {formatCurrency(total)}
        </span>
      </div>
    </div>
  )
}

export function MonthlyBarChart({
  data,
  categoryNames,
  categoryColors,
}: MonthlyBarChartProps) {
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === "dark"
  const textColor = isDark ? "#a7b8b4" : "#5b6d68"
  const gridColor = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)"
  const [activeIndex, setActiveIndex] = useState<number | null>(null)

  const topCategoryByMonth = useMemo(() => {
    const map = new Map<string, string>()
    for (const row of data) {
      let top: string | null = null
      for (const name of categoryNames) {
        if (Number(row[name] ?? 0) > 0) top = name
      }
      if (top) map.set(row.month, top)
    }
    return map
  }, [data, categoryNames])

  if (!data.length) {
    return <p className="py-8 text-center text-sm text-muted-foreground">No data</p>
  }

  return (
    <div>
      <div aria-hidden="true">
        <ResponsiveContainer width="100%" height={300}>
          <BarChart
            accessibilityLayer={false}
            stackOffset="sign"
            data={data}
            margin={{ top: 8, right: 4, left: -4, bottom: 4 }}
            onMouseMove={(state) => {
              if (state.activeTooltipIndex !== undefined) {
                setActiveIndex(Number(state.activeTooltipIndex))
              }
            }}
            onMouseLeave={() => setActiveIndex(null)}
          >
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
            <XAxis
              dataKey="month"
              tickFormatter={formatMonthKey}
              tick={{ fill: textColor, fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickMargin={8}
            />
            <YAxis
              tick={{ fill: textColor, fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => formatCompactCurrency(Number(v))}
              width={52}
            />
            <Tooltip
              content={<CustomTooltip />}
              cursor={{
                fill: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)",
                radius: 8,
              }}
            />
            {categoryNames.map((name, index) => {
              const color = categoryColors[name] ?? "#0f766e"
              return (
                <Bar
                  key={name}
                  dataKey={name}
                  stackId="a"
                  fill={color}
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  shape={(props: any) => {
                    const isTop = topCategoryByMonth.get(props.payload?.month) === name
                    return (
                      <Rectangle
                        {...props}
                        radius={isTop ? [5, 5, 0, 0] : [0, 0, 0, 0]}
                      />
                    )
                  }}
                  isAnimationActive={true}
                  animationDuration={650}
                  animationBegin={index * 60}
                  animationEasing="ease-out"
                >
                  {data.map((_, i) => (
                    <Cell
                      key={i}
                      fill={color}
                      opacity={activeIndex === null || activeIndex === i ? 0.9 : 0.3}
                      style={{ transition: "opacity 180ms ease" }}
                    />
                  ))}
                </Bar>
              )
            })}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="group mt-4 border-t pt-2 text-xs">
        <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between py-2 font-medium text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
          <span>Show category chart data</span>
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-2 overflow-x-auto rounded-xl border">
          <table className="w-full text-left text-xs">
            <caption className="sr-only">Monthly net spending by category</caption>
            <thead className="bg-muted/50 text-muted-foreground">
              <tr>
                <th scope="col" className="p-2.5 font-medium">
                  Month
                </th>
                {categoryNames.map((name) => (
                  <th scope="col" key={name} className="p-2.5 text-right font-medium">
                    {name}
                  </th>
                ))}
                <th scope="col" className="p-2.5 text-right font-semibold text-foreground">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.map((row) => (
                <tr key={row.month}>
                  <th scope="row" className="whitespace-nowrap p-2.5 font-medium">
                    {formatMonthKey(row.month)}
                  </th>
                  {categoryNames.map((name) => (
                    <td key={name} className="whitespace-nowrap p-2.5 text-right tabular-nums">
                      {formatCurrency(Number(row[name] ?? 0))}
                    </td>
                  ))}
                  <td className="whitespace-nowrap p-2.5 text-right font-semibold tabular-nums">
                    {formatCurrency(
                      categoryNames.reduce((sum, name) => sum + Number(row[name] ?? 0), 0)
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}
