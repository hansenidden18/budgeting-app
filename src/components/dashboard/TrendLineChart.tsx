"use client"

import { ChevronDown } from "lucide-react"
import { useTheme } from "next-themes"
import { formatCompactCurrency, formatCurrency, formatWholeCurrency } from "@/lib/utils"
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  ReferenceLine,
  Tooltip,
} from "recharts"

interface TrendLineChartProps {
  data: Array<{ month: string; total: number }>
  budgetLimit?: number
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
  payload?: Array<{ value: number }>
  label?: string
}) {
  if (!active || !payload || !payload.length) return null

  const value = payload[0].value

  return (
    <div className="rounded-xl border border-border/70 bg-popover/95 px-4 py-3 shadow-lg backdrop-blur-md">
      <p className="mb-1 text-xs text-muted-foreground">
        {label ? formatMonthKey(label) : ""}
      </p>
      <p className="text-lg font-semibold tabular-nums text-foreground">
        {formatCurrency(value)}
      </p>
    </div>
  )
}

export function TrendLineChart({ data, budgetLimit }: TrendLineChartProps) {
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === "dark"
  const textColor = isDark ? "#a7b8b4" : "#5b6d68"
  const gridColor = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)"
  const accentColor = isDark ? "#4fd1b5" : "#156358"
  const dotStroke = isDark ? "#1a2624" : "#ffffff"

  const avg = data.length ? data.reduce((s, d) => s + d.total, 0) / data.length : 0
  const max = data.length ? Math.max(...data.map((d) => d.total)) : 0
  const min = data.length ? Math.min(...data.map((d) => d.total)) : 0
  const latest = data.length ? data[data.length - 1].total : 0
  const prev = data.length > 1 ? data[data.length - 2].total : latest
  const change = data.length > 1 && prev > 0 ? ((latest - prev) / prev) * 100 : null

  if (!data.length) {
    return <p className="py-8 text-center text-sm text-muted-foreground">No data</p>
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-x-6 gap-y-2 px-1">
        <div>
          <p className="text-xs text-muted-foreground">Average</p>
          <p className="text-sm font-semibold tabular-nums">{formatWholeCurrency(avg)}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Peak</p>
          <p className="text-sm font-semibold tabular-nums">{formatWholeCurrency(max)}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Low</p>
          <p className="text-sm font-semibold tabular-nums">{formatWholeCurrency(min)}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Trend</p>
          <p
            className={`text-sm font-semibold tabular-nums ${
              change !== null && change > 0
                ? "text-destructive"
                : change !== null && change < 0
                  ? "text-positive"
                  : "text-muted-foreground"
            }`}
          >
            {change === null ? "Not available" : `${change > 0 ? "+" : ""}${change.toFixed(1)}%`}
          </p>
        </div>
      </div>

      <div aria-hidden="true">
        <ResponsiveContainer width="100%" height={260}>
          <AreaChart
            accessibilityLayer={false}
            data={data}
            margin={{ top: 8, right: 12, left: -4, bottom: 4 }}
          >
            <defs>
              <linearGradient id="trendGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={accentColor} stopOpacity={0.22} />
                <stop offset="55%" stopColor={accentColor} stopOpacity={0.06} />
                <stop offset="100%" stopColor={accentColor} stopOpacity={0} />
              </linearGradient>
            </defs>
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
            <Tooltip content={<CustomTooltip />} />
            <ReferenceLine
              y={avg}
              stroke={textColor}
              strokeDasharray="5 4"
              strokeOpacity={0.45}
              label={{
                value: `avg ${formatWholeCurrency(avg)}`,
                fill: textColor,
                fontSize: 10,
                position: "insideTopRight",
              }}
            />
            {budgetLimit != null && (
              <ReferenceLine
                y={budgetLimit}
                stroke={isDark ? "#f87171" : "#dc2626"}
                strokeDasharray="6 4"
                strokeOpacity={0.55}
                label={{
                  value: `budget ${formatCompactCurrency(budgetLimit)}`,
                  fill: isDark ? "#f87171" : "#dc2626",
                  fontSize: 10,
                  position: "insideTopLeft",
                }}
              />
            )}
            <Area
              type="monotone"
              dataKey="total"
              stroke={accentColor}
              strokeWidth={2.25}
              fill="url(#trendGradient)"
              dot={(props: { cx?: number; cy?: number; index?: number }) => {
                const { cx, cy, index } = props
                const isLast = index === data.length - 1
                return (
                  <circle
                    key={index}
                    cx={cx}
                    cy={cy}
                    r={isLast ? 4.5 : 3}
                    fill={accentColor}
                    stroke={dotStroke}
                    strokeWidth={2}
                  />
                )
              }}
              activeDot={{
                r: 5.5,
                fill: accentColor,
                stroke: dotStroke,
                strokeWidth: 2.5,
              }}
              isAnimationActive={true}
              animationDuration={800}
              animationEasing="ease-out"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <details className="group mt-4 border-t pt-2 text-xs">
        <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between py-2 font-medium text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
          <span>Show trend chart data</span>
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-2 overflow-x-auto rounded-xl border">
          <table className="w-full text-left text-xs">
            <caption className="sr-only">Monthly net spending trend</caption>
            <thead className="bg-muted/50 text-muted-foreground">
              <tr>
                <th scope="col" className="p-2.5 font-medium">
                  Month
                </th>
                <th scope="col" className="p-2.5 text-right font-medium">
                  Net spending
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.map((row) => (
                <tr key={row.month}>
                  <th scope="row" className="p-2.5 font-medium">
                    {formatMonthKey(row.month)}
                  </th>
                  <td className="p-2.5 text-right tabular-nums">{formatCurrency(row.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}
