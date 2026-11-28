import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { hasPrismaCode } from "@/lib/prisma-errors"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: idParam } = await params
  const id = Number(idParam)
  if (!Number.isSafeInteger(id) || id < 1) return NextResponse.json({ error: "Invalid expense id" }, { status: 400 })
  try {
    const expense = await prisma.expense.findUnique({ where: { id }, include: { category: true } })
    return expense ? NextResponse.json(expense) : NextResponse.json({ error: "Expense not found" }, { status: 404 })
  } catch {
    return NextResponse.json({ error: "Unable to load expense" }, { status: 500 })
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: idParam } = await params
  const id = Number(idParam)
  if (!Number.isInteger(id) || id < 1) {
    return NextResponse.json({ error: "Invalid expense id" }, { status: 400 })
  }

  let body: {
    date: unknown
    amount: unknown
    description: unknown
    categoryId: unknown
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const data: {
    date?: Date
    amount?: number
    description?: string
    categoryId?: number
  } = {}

  if (body.date !== undefined) {
    const parsedDate = new Date(String(body.date))
    if (Number.isNaN(parsedDate.getTime())) {
      return NextResponse.json({ error: "Invalid date" }, { status: 400 })
    }
    data.date = parsedDate
  }

  if (body.amount !== undefined) {
    const parsedAmount = Number(body.amount)
    if (!Number.isFinite(parsedAmount)) {
      return NextResponse.json({ error: "Invalid amount" }, { status: 400 })
    }
    data.amount = parsedAmount
  }

  if (body.description !== undefined) {
    const description = String(body.description).trim()
    if (!description) {
      return NextResponse.json({ error: "Description cannot be empty" }, { status: 400 })
    }
    data.description = description
  }

  if (body.categoryId !== undefined) {
    const parsedCategoryId = Number(body.categoryId)
    if (!Number.isInteger(parsedCategoryId) || parsedCategoryId < 1) {
      return NextResponse.json({ error: "Invalid categoryId" }, { status: 400 })
    }
    data.categoryId = parsedCategoryId
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 })
  }

  try {
    const expense = await prisma.expense.update({
      where: { id },
      data,
      include: { category: true },
    })
    return NextResponse.json(expense)
  } catch (error) {
    if (hasPrismaCode(error, "P2025")) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 })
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
    return NextResponse.json({ error: "Invalid expense id" }, { status: 400 })
  }

  try {
    await prisma.expense.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    if (hasPrismaCode(error, "P2025")) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 })
    }
    return NextResponse.json({ error: "Delete failed" }, { status: 400 })
  }
}
