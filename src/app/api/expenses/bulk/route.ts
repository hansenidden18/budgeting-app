import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"

function parseIds(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 500) return null
  const ids = [...new Set(value.map(Number))]
  return ids.every((id) => Number.isInteger(id) && id > 0) ? ids : null
}

async function readBody(request: Request) {
  try {
    return await request.json() as { ids?: unknown; categoryId?: unknown }
  } catch {
    return null
  }
}

export async function PATCH(request: Request) {
  const body = await readBody(request)
  const ids = parseIds(body?.ids)
  const categoryId = Number(body?.categoryId)

  if (!ids || !Number.isInteger(categoryId) || categoryId < 1) {
    return NextResponse.json({ error: "Valid expense ids and categoryId are required" }, { status: 400 })
  }

  const category = await prisma.category.findUnique({ where: { id: categoryId }, select: { id: true } })
  if (!category) {
    return NextResponse.json({ error: "Category not found" }, { status: 404 })
  }

  const result = await prisma.expense.updateMany({
    where: { id: { in: ids } },
    data: { categoryId },
  })
  return NextResponse.json({ updated: result.count })
}

export async function DELETE(request: Request) {
  const body = await readBody(request)
  const ids = parseIds(body?.ids)
  if (!ids) {
    return NextResponse.json({ error: "Valid expense ids are required" }, { status: 400 })
  }

  const result = await prisma.expense.deleteMany({ where: { id: { in: ids } } })
  return NextResponse.json({ deleted: result.count })
}
