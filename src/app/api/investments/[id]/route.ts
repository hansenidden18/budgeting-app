import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { hasPrismaCode } from "@/lib/prisma-errors"

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: idParam } = await params
  const id = Number(idParam)
  if (!Number.isInteger(id) || id < 1) {
    return NextResponse.json({ error: "Invalid investment id" }, { status: 400 })
  }

  let body: {
    name: unknown
    ticker: unknown
    assetType: unknown
    avgBuyPrice: unknown
    currentPrice: unknown
    quantity: unknown
    notes: unknown
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const data: Record<string, unknown> = {}
  if (body.name !== undefined) {
    const trimmed = String(body.name).trim()
    if (!trimmed) {
      return NextResponse.json({ error: "Name cannot be empty" }, { status: 400 })
    }
    data.name = trimmed
  }

  if (body.ticker !== undefined) {
    data.ticker = body.ticker == null ? null : String(body.ticker).trim() || null
  }

  if (body.assetType !== undefined) {
    const trimmed = String(body.assetType).trim()
    if (!trimmed) {
      return NextResponse.json({ error: "assetType cannot be empty" }, { status: 400 })
    }
    data.assetType = trimmed
  }

  if (body.avgBuyPrice !== undefined) {
    const parsed = Number(body.avgBuyPrice)
    if (!Number.isFinite(parsed)) {
      return NextResponse.json({ error: "avgBuyPrice must be a number" }, { status: 400 })
    }
    if (parsed < 0) {
      return NextResponse.json({ error: "avgBuyPrice cannot be negative" }, { status: 400 })
    }
    data.avgBuyPrice = parsed
  }

  if (body.currentPrice !== undefined) {
    const parsed = Number(body.currentPrice)
    if (!Number.isFinite(parsed)) {
      return NextResponse.json({ error: "currentPrice must be a number" }, { status: 400 })
    }
    if (parsed < 0) {
      return NextResponse.json({ error: "currentPrice cannot be negative" }, { status: 400 })
    }
    data.currentPrice = parsed
  }

  if (body.quantity !== undefined) {
    if (body.quantity === "" || body.quantity === null) {
      data.quantity = null
    } else {
      const parsed = Number(body.quantity)
      if (!Number.isFinite(parsed)) {
        return NextResponse.json({ error: "quantity must be a number" }, { status: 400 })
      }
      if (parsed < 0) {
        return NextResponse.json({ error: "quantity cannot be negative" }, { status: 400 })
      }
      data.quantity = parsed
    }
  }

  if (body.notes !== undefined) {
    data.notes = body.notes == null ? null : String(body.notes).trim() || null
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 })
  }

  try {
    const inv = await prisma.investment.update({
      where: { id },
      data,
    })

    const marketValue = inv.quantity !== null ? inv.quantity * inv.currentPrice : inv.currentPrice
    const costBasis = inv.quantity !== null ? inv.quantity * inv.avgBuyPrice : inv.avgBuyPrice
    const gainLossDollar = marketValue - costBasis
    const gainLossPercent = inv.quantity !== null && inv.avgBuyPrice > 0
      ? ((inv.currentPrice - inv.avgBuyPrice) / inv.avgBuyPrice) * 100
      : null

    return NextResponse.json({
      ...inv,
      marketValue,
      gainLossDollar,
      gainLossPercent,
    })
  } catch (error) {
    if (hasPrismaCode(error, "P2025")) {
      return NextResponse.json({ error: "Investment not found" }, { status: 404 })
    }
    return NextResponse.json({ error: "Update failed" }, { status: 400 })
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: idParam } = await params
  const id = Number(idParam)
  if (!Number.isInteger(id) || id < 1) {
    return NextResponse.json({ error: "Invalid investment id" }, { status: 400 })
  }

  try {
    await prisma.investment.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    if (hasPrismaCode(error, "P2025")) {
      return NextResponse.json({ error: "Investment not found" }, { status: 404 })
    }
    return NextResponse.json({ error: "Delete failed" }, { status: 400 })
  }
}
