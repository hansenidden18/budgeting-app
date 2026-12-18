import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { DEFAULT_INVESTMENT_PLAN, parseTargetsJson } from "@/lib/investment-plan"
import type { InvestmentPlanConfig, InvestmentTarget } from "@/lib/types"

function formatPlan(record: {
  baseYear: number
  baseMonthlyAmount: number
  annualIncreaseRate: number
  targetsJson: string
}): InvestmentPlanConfig {
  return {
    baseYear: record.baseYear,
    baseMonthlyAmount: record.baseMonthlyAmount,
    annualIncreaseRate: record.annualIncreaseRate,
    targets: parseTargetsJson(record.targetsJson),
  }
}

export async function GET() {
  const existing = await prisma.investmentPlan.findUnique({ where: { id: 1 } })
  if (!existing) {
    return NextResponse.json(DEFAULT_INVESTMENT_PLAN)
  }
  return NextResponse.json(formatPlan(existing))
}

export async function PUT(request: Request) {
  let body: {
    baseYear?: unknown
    baseMonthlyAmount?: unknown
    annualIncreaseRate?: unknown
    targets?: unknown
  }

  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const baseYear = Number(body.baseYear)
  const baseMonthlyAmount = Number(body.baseMonthlyAmount)
  const annualIncreaseRate = Number(body.annualIncreaseRate)

  if (!Number.isInteger(baseYear) || baseYear < 1900 || baseYear > 9999) {
    return NextResponse.json({ error: "Starting year must be a valid year" }, { status: 400 })
  }
  if (!Number.isFinite(baseMonthlyAmount) || baseMonthlyAmount <= 0) {
    return NextResponse.json(
      { error: "Monthly investment must be greater than zero" },
      { status: 400 }
    )
  }
  if (!Number.isFinite(annualIncreaseRate) || annualIncreaseRate < 0 || annualIncreaseRate > 200) {
    return NextResponse.json(
      { error: "Annual increase rate must be between 0% and 200%" },
      { status: 400 }
    )
  }

  if (!Array.isArray(body.targets) || body.targets.length === 0) {
    return NextResponse.json(
      { error: "Add at least one target allocation" },
      { status: 400 }
    )
  }

  const targets: InvestmentTarget[] = []
  for (const raw of body.targets) {
    if (!raw || typeof raw !== "object") {
      return NextResponse.json({ error: "Invalid target allocation" }, { status: 400 })
    }
    const candidate = raw as { label?: unknown; match?: unknown; targetPercent?: unknown }
    const label = typeof candidate.label === "string" ? candidate.label.trim() : ""
    const match = typeof candidate.match === "string" ? candidate.match.trim() : label
    const targetPercent = Number(candidate.targetPercent)

    if (!label) {
      return NextResponse.json({ error: "Each target needs a label" }, { status: 400 })
    }
    if (!Number.isFinite(targetPercent) || targetPercent <= 0 || targetPercent > 100) {
      return NextResponse.json(
        { error: `Target % for ${label} must be between 0 and 100` },
        { status: 400 }
      )
    }

    targets.push({ label, match: match || label, targetPercent })
  }

  const totalPercent = targets.reduce((sum, item) => sum + item.targetPercent, 0)
  if (Math.abs(totalPercent - 100) > 0.01) {
    return NextResponse.json(
      { error: `Target percentages must sum to 100% (currently ${totalPercent.toFixed(1)}%)` },
      { status: 400 }
    )
  }

  const saved = await prisma.investmentPlan.upsert({
    where: { id: 1 },
    update: {
      baseYear,
      baseMonthlyAmount,
      annualIncreaseRate,
      targetsJson: JSON.stringify(targets),
    },
    create: {
      id: 1,
      baseYear,
      baseMonthlyAmount,
      annualIncreaseRate,
      targetsJson: JSON.stringify(targets),
    },
  })

  return NextResponse.json(formatPlan(saved))
}
