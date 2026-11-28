import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"

function parseNumber(value: unknown, field: string): number {
  const parsed = typeof value === "number" ? value : Number(String(value))
  if (!Number.isFinite(parsed)) {
    throw new Error(`${field} must be a number`)
  }
  return parsed
}

function parseOptionalNumber(value: unknown, field: string): number | null {
  if (value === undefined || value === null || value === "") return null
  return parseNumber(value, field)
}

function computeFields(inv: {
  avgBuyPrice: number
  currentPrice: number
  quantity: number | null
}) {
  const marketValue = inv.quantity !== null
    ? inv.quantity * inv.currentPrice
    : inv.currentPrice

  const costBasis = inv.quantity !== null
    ? inv.quantity * inv.avgBuyPrice
    : inv.avgBuyPrice

  const gainLossDollar = marketValue - costBasis

  const gainLossPercent = inv.quantity !== null && inv.avgBuyPrice > 0
    ? ((inv.currentPrice - inv.avgBuyPrice) / inv.avgBuyPrice) * 100
    : null

  return { marketValue, gainLossDollar, gainLossPercent }
}

export async function GET() {
  const investments = await prisma.investment.findMany({
    orderBy: { createdAt: "asc" },
  })
  const result = investments.map((inv) => ({
    ...inv,
    ...computeFields(inv),
  }))
  return NextResponse.json(result)
}

export async function POST(request: Request) {
  let body: {
    name: unknown
    assetType: unknown
    avgBuyPrice: unknown
    currentPrice: unknown
    quantity: unknown
    notes: unknown
    ticker: unknown
  }

  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const {
    name,
    assetType,
    avgBuyPrice,
    currentPrice,
    quantity,
    notes,
    ticker,
  } = body

  const trimmedName = typeof name === "string" ? name.trim() : ""
  const trimmedAssetType = typeof assetType === "string" ? assetType.trim() : ""
  const trimmedTicker = typeof ticker === "string" ? ticker.trim() : null
  const trimmedNotes = typeof notes === "string" && notes.trim() ? notes.trim() : null

  if (!trimmedName || !trimmedAssetType) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
  }

  let parsedAvgBuy: number
  let parsedCurrent: number
  let parsedQty: number | null
  try {
    parsedAvgBuy = parseNumber(avgBuyPrice, "avgBuyPrice")
    parsedCurrent = parseNumber(currentPrice, "currentPrice")
    parsedQty = parseOptionalNumber(quantity, "quantity")
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 })
  }

  if (parsedAvgBuy < 0 || parsedCurrent < 0 || (parsedQty !== null && parsedQty < 0)) {
    return NextResponse.json({ error: "Values must be non-negative numbers" }, { status: 400 })
  }

  const nameKey = trimmedName.toLowerCase()
  const tickerKey = trimmedTicker?.toLowerCase()

  return prisma.$transaction(async (tx) => {
    const holdings = await tx.investment.findMany({
      orderBy: { id: "asc" },
      select: {
        id: true,
        name: true,
        ticker: true,
        quantity: true,
        avgBuyPrice: true,
        currentPrice: true,
        notes: true,
      },
    })
    const existing = holdings.find((holding) =>
      holding.name.toLowerCase() === nameKey ||
      (tickerKey && holding.ticker?.toLowerCase() === tickerKey)
    )
    if (existing) {
      const bothHaveQty = existing.quantity !== null && parsedQty !== null
      const neitherHasQty = existing.quantity === null && parsedQty === null

      if (bothHaveQty) {
        const existingQty = existing.quantity ?? 0
        const addedQty = parsedQty ?? 0
        const totalQty = existingQty + addedQty
        const weightedAvg = totalQty > 0
          ? (existingQty * existing.avgBuyPrice + addedQty * parsedAvgBuy) / totalQty
          : parsedAvgBuy

        const inv = await tx.investment.update({
          where: { id: existing.id },
          data: {
            quantity: totalQty,
            avgBuyPrice: weightedAvg,
            currentPrice: parsedCurrent,
            notes: trimmedNotes ?? existing.notes,
          },
        })
        return NextResponse.json({ ...inv, ...computeFields(inv), merged: true })
      }

      if (neitherHasQty) {
        const inv = await tx.investment.update({
          where: { id: existing.id },
          data: {
            avgBuyPrice: existing.avgBuyPrice + parsedAvgBuy,
            currentPrice: existing.currentPrice + parsedCurrent,
            notes: trimmedNotes ?? existing.notes,
          },
        })
        return NextResponse.json({ ...inv, ...computeFields(inv), merged: true })
      }
    }

    const inv = await tx.investment.create({
      data: {
        name: trimmedName,
        ticker: trimmedTicker,
        assetType: trimmedAssetType,
        avgBuyPrice: parsedAvgBuy,
        currentPrice: parsedCurrent,
        quantity: parsedQty,
        notes: trimmedNotes,
      },
    })
    return NextResponse.json({ ...inv, ...computeFields(inv) }, { status: 201 })
  })
}
