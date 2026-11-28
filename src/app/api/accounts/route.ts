import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"

export async function GET() {
  const accounts = await prisma.account.findMany({
    orderBy: { name: "asc" },
  })
  return NextResponse.json(accounts)
}

export async function POST(request: Request) {
  let body: { name: unknown; type: unknown; balance: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const name = typeof body.name === "string" ? body.name.trim() : ""
  const type = typeof body.type === "string" ? body.type.trim() : ""
  if (!name || !type) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
  }

  const parsedBalance = body.balance == null ? 0 : Number(body.balance)
  if (!Number.isFinite(parsedBalance)) {
    return NextResponse.json({ error: "Balance must be a number" }, { status: 400 })
  }

  const account = await prisma.account.create({
    data: {
      name,
      type,
      balance: parsedBalance,
    },
  })
  return NextResponse.json(account, { status: 201 })
}
