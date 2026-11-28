import { NextResponse } from "next/server"
import { createBackup, listBackups, pruneBackups } from "@/lib/backups"

export const runtime = "nodejs"

export async function GET() {
  try {
    return NextResponse.json(await listBackups())
  } catch {
    return NextResponse.json({ error: "Unable to list backups" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  let retain = 10
  try {
    const body = await request.json() as { retain?: unknown }
    const parsed = Number(body.retain)
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 100) retain = parsed
  } catch {
    // An empty body uses the default retention count.
  }

  try {
    const backup = await createBackup()
    const removed = await pruneBackups(retain)
    return NextResponse.json({ backup, removed }, { status: 201 })
  } catch {
    return NextResponse.json({ error: "Backup failed" }, { status: 500 })
  }
}
