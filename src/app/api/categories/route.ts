import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { isValidHexColor } from "@/lib/category"
import { hasPrismaCode } from "@/lib/prisma-errors"

export async function GET() {
  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { expenses: true } } },
  })
  return NextResponse.json(categories)
}

export async function POST(request: Request) {
  let body: { name: unknown; color: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const name = typeof body.name === "string" ? body.name.trim() : ""
  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 })
  }

  const color = typeof body.color === "string" && body.color.trim()
    ? body.color.trim()
    : "#0f766e"
  if (!isValidHexColor(color)) {
    return NextResponse.json({ error: "Invalid color format" }, { status: 400 })
  }

  try {
    const category = await prisma.category.create({
      data: { name, color },
    })
    return NextResponse.json(category, { status: 201 })
  } catch (error) {
    if (hasPrismaCode(error, "P2002")) {
      return NextResponse.json({ error: "Category name already exists" }, { status: 409 })
    }
    return NextResponse.json({ error: "Create failed" }, { status: 400 })
  }
}
