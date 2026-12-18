import type { Investment, InvestmentPlanConfig, InvestmentTarget } from "./types"

export const DEFAULT_INVESTMENT_PLAN: InvestmentPlanConfig = {
  baseYear: 2026,
  baseMonthlyAmount: 550,
  annualIncreaseRate: 10,
  targets: [
    { label: "VTI", match: "VTI", targetPercent: 85 },
    { label: "BBCA", match: "BBCA", targetPercent: 10 },
    { label: "Bitcoin", match: "BTC", targetPercent: 5 },
  ],
}

export interface AllocationRecommendation {
  label: string
  match: string
  targetPercent: number
  currentValue: number
  currentPercent: number
  recommendedAmount: number
  projectedValue: number
  projectedPercent: number
  driftPercent: number
  matchedHoldingsCount: number
  unitPrice: number | null
  estimatedUnits: number | null
}

export interface MonthlyPlanRecommendation {
  year: number
  monthlyAmount: number
  nextYearAmount: number
  trackedTotal: number
  untrackedTotal: number
  items: AllocationRecommendation[]
}

function roundCents(value: number): number {
  return Math.round(value * 100) / 100
}

export function getMonthlyContributionForYear(
  plan: Pick<InvestmentPlanConfig, "baseYear" | "baseMonthlyAmount" | "annualIncreaseRate">,
  year: number
): number {
  const diff = year - plan.baseYear
  const factor = Math.pow(1 + plan.annualIncreaseRate / 100, diff)
  const raw = plan.baseMonthlyAmount * factor
  if (!Number.isFinite(raw) || raw < 0) return 0
  return roundCents(raw)
}

function normalizeToken(value: string): string {
  return value.trim().toLowerCase()
}

export function holdingMatchesTarget(
  holding: Pick<Investment, "name" | "ticker">,
  target: Pick<InvestmentTarget, "label" | "match">
): boolean {
  const ticker = holding.ticker ? normalizeToken(holding.ticker) : ""
  const name = normalizeToken(holding.name)
  const queries = [target.match, target.label]
    .map(normalizeToken)
    .filter((token, index, list) => token.length > 0 && list.indexOf(token) === index)

  for (const query of queries) {
    if (ticker) {
      if (
        ticker === query ||
        ticker.startsWith(`${query}.`) ||
        ticker.startsWith(`${query}-`)
      ) {
        return true
      }
    }
    if (name === query || name.includes(query)) {
      return true
    }
  }
  return false
}

/**
 * Buy-only contribution rebalancing using iterative water-filling:
 * allocates `monthlyAmount` across targets with non-negative amounts so the
 * post-contribution portfolio gets as close as possible to `targetPercent`.
 */
export function computeMonthlyRecommendation(
  plan: InvestmentPlanConfig,
  investments: ReadonlyArray<Pick<Investment, "id" | "name" | "ticker" | "currentPrice" | "quantity" | "marketValue">>,
  year: number
): MonthlyPlanRecommendation {
  const monthlyAmount = getMonthlyContributionForYear(plan, year)
  const nextYearAmount = getMonthlyContributionForYear(plan, year + 1)

  const holdingValues = investments.map((inv) => {
    const value =
      inv.marketValue !== undefined
        ? inv.marketValue
        : inv.quantity !== null
          ? inv.quantity * inv.currentPrice
          : inv.currentPrice
    return { inv, value: Math.max(0, value) }
  })

  const claimedHoldingIds = new Set<number>()
  const buckets = plan.targets.map((target) => {
    let currentValue = 0
    let matchedHoldingsCount = 0
    let unitPrice: number | null = null

    for (const entry of holdingValues) {
      if (claimedHoldingIds.has(entry.inv.id)) continue
      if (holdingMatchesTarget(entry.inv, target)) {
        claimedHoldingIds.add(entry.inv.id)
        currentValue += entry.value
        matchedHoldingsCount += 1
        if (unitPrice === null && entry.inv.quantity !== null && entry.inv.currentPrice > 0) {
          unitPrice = entry.inv.currentPrice
        }
      }
    }

    return {
      target,
      currentValue,
      matchedHoldingsCount,
      unitPrice,
    }
  })

  const trackedTotal = buckets.reduce((sum, b) => sum + b.currentValue, 0)
  const untrackedTotal = holdingValues
    .filter((entry) => !claimedHoldingIds.has(entry.inv.id))
    .reduce((sum, entry) => sum + entry.value, 0)

  const totalTargetPercent = buckets.reduce((sum, b) => sum + b.target.targetPercent, 0)
  const weights = buckets.map((b) =>
    totalTargetPercent > 0 ? b.target.targetPercent / totalTargetPercent : 0
  )

  const rawAllocations = new Array<number>(buckets.length).fill(0)

  if (monthlyAmount > 0 && buckets.length > 0 && totalTargetPercent > 0) {
    if (trackedTotal <= 0) {
      for (let i = 0; i < buckets.length; i++) {
        rawAllocations[i] = monthlyAmount * weights[i]
      }
    } else {
      const active = new Set<number>(buckets.map((_, i) => i))
      while (active.size > 0) {
        let activeValue = 0
        let activeWeight = 0
        for (const i of active) {
          activeValue += buckets[i].currentValue
          activeWeight += weights[i]
        }
        if (activeWeight <= 0) break

        let removedAny = false
        for (const i of [...active]) {
          const normalizedWeight = weights[i] / activeWeight
          const ideal = normalizedWeight * (activeValue + monthlyAmount)
          const gap = ideal - buckets[i].currentValue
          if (gap <= 1e-9) {
            active.delete(i)
            rawAllocations[i] = 0
            removedAny = true
          } else {
            rawAllocations[i] = gap
          }
        }
        if (!removedAny) break
      }
    }
  }

  // Round to exact cents and reconcile any +/- $0.01 rounding residual on the largest allocation.
  const roundedAllocations = rawAllocations.map((val) => roundCents(Math.max(0, val)))
  const sumRounded = roundCents(roundedAllocations.reduce((sum, val) => sum + val, 0))
  const residual = roundCents(monthlyAmount - sumRounded)
  if (Math.abs(residual) > 0 && roundedAllocations.length > 0 && monthlyAmount > 0) {
    let bestIndex = 0
    for (let i = 1; i < roundedAllocations.length; i++) {
      if (roundedAllocations[i] > roundedAllocations[bestIndex]) {
        bestIndex = i
      }
    }
    roundedAllocations[bestIndex] = roundCents(
      Math.max(0, roundedAllocations[bestIndex] + residual)
    )
  }

  const projectedTotal = trackedTotal + monthlyAmount

  const items: AllocationRecommendation[] = buckets.map((bucket, index) => {
    const recommendedAmount = roundedAllocations[index] ?? 0
    const currentPercent = trackedTotal > 0 ? (bucket.currentValue / trackedTotal) * 100 : 0
    const projectedValue = bucket.currentValue + recommendedAmount
    const projectedPercent = projectedTotal > 0 ? (projectedValue / projectedTotal) * 100 : 0
    const driftPercent = trackedTotal > 0 ? currentPercent - bucket.target.targetPercent : 0
    const estimatedUnits =
      bucket.unitPrice && bucket.unitPrice > 0 && recommendedAmount > 0
        ? recommendedAmount / bucket.unitPrice
        : null

    return {
      label: bucket.target.label,
      match: bucket.target.match,
      targetPercent: bucket.target.targetPercent,
      currentValue: bucket.currentValue,
      currentPercent,
      recommendedAmount,
      projectedValue,
      projectedPercent,
      driftPercent,
      matchedHoldingsCount: bucket.matchedHoldingsCount,
      unitPrice: bucket.unitPrice,
      estimatedUnits,
    }
  })

  return {
    year,
    monthlyAmount,
    nextYearAmount,
    trackedTotal,
    untrackedTotal,
    items,
  }
}

export function parseTargetsJson(raw: string | null | undefined): InvestmentTarget[] {
  if (!raw) return DEFAULT_INVESTMENT_PLAN.targets
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_INVESTMENT_PLAN.targets
    const valid: InvestmentTarget[] = []
    for (const item of parsed) {
      if (
        item &&
        typeof item.label === "string" &&
        item.label.trim().length > 0 &&
        typeof item.targetPercent === "number" &&
        Number.isFinite(item.targetPercent) &&
        item.targetPercent > 0
      ) {
        valid.push({
          label: item.label.trim(),
          match: typeof item.match === "string" ? item.match.trim() : item.label.trim(),
          targetPercent: item.targetPercent,
        })
      }
    }
    return valid.length > 0 ? valid : DEFAULT_INVESTMENT_PLAN.targets
  } catch {
    return DEFAULT_INVESTMENT_PLAN.targets
  }
}
