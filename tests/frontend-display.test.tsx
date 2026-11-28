import assert from "node:assert/strict"
import { test } from "node:test"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { TrendLineChart } from "../src/components/dashboard/TrendLineChart"
import { MonthlyBarChart } from "../src/components/dashboard/MonthlyBarChart"
import { ExpenseFilters } from "../src/components/expenses/ExpenseFilters"
import { defaultExpenseFilters } from "../src/lib/expense-filters"

test("trend comparison does not turn a zero or negative baseline into zero percent", () => {
  for (const previous of [0, -50]) {
    const html = renderToStaticMarkup(<TrendLineChart data={[{ month: "2026-01", total: previous }, { month: "2026-02", total: 100 }]} />)
    assert.match(html, /Not available/)
    assert.match(html, /Show trend chart data/)
    assert.match(html, /\$100\.00/)
  }
  const positive = renderToStaticMarkup(<TrendLineChart data={[{ month: "2026-01", total: 50 }, { month: "2026-02", total: 100 }]} />)
  assert.match(positive, /\+100\.0%/)
})

test("category data table includes negative refunds and net totals", () => {
  const html = renderToStaticMarkup(<MonthlyBarChart data={[{ month: "2026-01", Food: 100, Refund: -25 }]} categoryNames={["Food", "Refund"]} categoryColors={{}} />)
  assert.match(html, /Show category chart data/)
  assert.match(html, /-\$25\.00/)
  assert.match(html, /\$75\.00/)
})

test("collapsed advanced filters still indicate active criteria", () => {
  const filters = { ...defaultExpenseFilters(), minAmount: "10", selectedCategoryIds: ["1"] }
  const html = renderToStaticMarkup(<ExpenseFilters filters={filters} categories={[]} onChange={() => {}} onReset={() => {}} />)
  assert.match(html, /Advanced filters/)
  assert.match(html, /2 active/)
  assert.match(html, /<details/)
})
