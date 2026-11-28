import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { isValidHexColor } from "@/lib/category"
import { hasPrismaCode } from "@/lib/prisma-errors"

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: idParam } = await params
  const id = Number(idParam)
  if (!Number.isInteger(id) || id < 1) {
    return NextResponse.json({ error: "Invalid category id" }, { status: 400 })
  }

  let body: { name: unknown; color: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const data: { name?: string; color?: string } = {}
  if (body.name !== undefined) {
    const name = typeof body.name === "string" ? body.name.trim() : ""
    if (!name) {
      return NextResponse.json({ error: "Name cannot be empty" }, { status: 400 })
    }
    data.name = name
  }

  if (body.color !== undefined) {
    const color = typeof body.color === "string" ? body.color.trim() : ""
    if (!isValidHexColor(color)) {
      return NextResponse.json({ error: "Invalid color format" }, { status: 400 })
    }
    data.color = color
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 })
  }

  try {
    const category = await prisma.category.update({
      where: { id },
      data,
    })
    return NextResponse.json(category)
  } catch (error) {
    if (hasPrismaCode(error, "P2002")) {
      return NextResponse.json({ error: "Category name already exists" }, { status: 409 })
    }
    if (hasPrismaCode(error, "P2025")) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 })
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
    return NextResponse.json({ error: "Invalid category id" }, { status: 400 })
  }

  try {
    const expenseCount = await prisma.expense.count({ where: { categoryId: id } })
    if (expenseCount > 0) {
      return NextResponse.json(
        { error: `Cannot delete: ${expenseCount} expense(s) use this category` },
        { status: 409 }
      )
    }
    const subCount = await prisma.subscription.count({ where: { categoryId: id } })
    if (subCount > 0) {
      return NextResponse.json(
        { error: `Cannot delete: ${subCount} subscription(s) use this category` },
        { status: 409 }
      )
    }
    await prisma.category.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    if (hasPrismaCode(error, "P2025")) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 })
    }
    return NextResponse.json({ error: "Delete failed" }, { status: 400 })
  }
}
