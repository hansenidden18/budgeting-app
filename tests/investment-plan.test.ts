import assert from "node:assert/strict"
import test from "node:test"
import {
  computeMonthlyRecommendation,
  DEFAULT_INVESTMENT_PLAN,
  getMonthlyContributionForYear,
  holdingMatchesTarget,
} from "../src/lib/investment-plan"

test("yearly contribution applies compound annual increase from base year", () => {
  assert.equal(getMonthlyContributionForYear(DEFAULT_INVESTMENT_PLAN, 2026), 550)
  assert.equal(getMonthlyContributionForYear(DEFAULT_INVESTMENT_PLAN, 2027), 605)
  assert.equal(getMonthlyContributionForYear(DEFAULT_INVESTMENT_PLAN, 2028), 665.5)
  assert.equal(getMonthlyContributionForYear(DEFAULT_INVESTMENT_PLAN, 2029), 732.05)
})

test("holding matching handles exchange suffixes, crypto pairs, and names", () => {
  assert.equal(
    holdingMatchesTarget({ name: "Bank Central Asia", ticker: "BBCA.JK" }, { label: "BBCA", match: "BBCA" }),
    true
  )
  assert.equal(
    holdingMatchesTarget({ name: "Bitcoin", ticker: "BTC-USD" }, { label: "Bitcoin", match: "BTC" }),
    true
  )
  assert.equal(
    holdingMatchesTarget({ name: "Vanguard Total Stock", ticker: "VTI" }, { label: "VTI", match: "VTI" }),
    true
  )
  assert.equal(
    holdingMatchesTarget({ name: "Apple Inc.", ticker: "AAPL" }, { label: "VTI", match: "VTI" }),
    false
  )
})

test("empty portfolio splits contribution directly by target percentages", () => {
  const rec = computeMonthlyRecommendation(DEFAULT_INVESTMENT_PLAN, [], 2026)
  assert.equal(rec.monthlyAmount, 550)
  assert.equal(rec.nextYearAmount, 605)
  assert.equal(rec.trackedTotal, 0)
  assert.deepEqual(
    rec.items.map((item) => [item.label, item.recommendedAmount]),
    [
      ["VTI", 467.5],
      ["BBCA", 55],
      ["Bitcoin", 27.5],
    ]
  )
})

test("buy-only rebalancing skips overweight assets and directs cash to underweight targets", () => {
  // Bitcoin is heavily overweight ($500 out of $1000 = 50% vs 5% target).
  // VTI is $450 (45% vs 85%), BBCA is $50 (5% vs 10%).
  const rec = computeMonthlyRecommendation(
    DEFAULT_INVESTMENT_PLAN,
    [
      { id: 1, name: "Vanguard Total Stock", ticker: "VTI", currentPrice: 300, quantity: 1.5, marketValue: 450 },
      { id: 2, name: "BBCA", ticker: "BBCA.JK", currentPrice: 10, quantity: 5, marketValue: 50 },
      { id: 3, name: "Bitcoin", ticker: "BTC-USD", currentPrice: 100000, quantity: 0.005, marketValue: 500 },
      { id: 4, name: "Other Stock", ticker: "MSFT", currentPrice: 400, quantity: 1, marketValue: 400 },
    ],
    2026
  )

  assert.equal(rec.trackedTotal, 1000)
  assert.equal(rec.untrackedTotal, 400)

  const byLabel = new Map(rec.items.map((item) => [item.label, item]))
  assert.equal(byLabel.get("Bitcoin")?.recommendedAmount, 0)
  const totalRecommended = rec.items.reduce((sum, i) => sum + i.recommendedAmount, 0)
  assert.equal(Math.round(totalRecommended * 100) / 100, 550)

  // Remaining $550 goes to VTI and BBCA in exact proportion to reach 85:10 ratio among them:
  // activeValue = 500, active + C = 1050.
  // VTI ideal = (85/95) * 1050 = 939.47 -> buy 489.47
  // BBCA ideal = (10/95) * 1050 = 110.53 -> buy 60.53
  assert.equal(byLabel.get("VTI")?.recommendedAmount, 489.47)
  assert.equal(byLabel.get("BBCA")?.recommendedAmount, 60.53)
})
