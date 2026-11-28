import { readFile, unlink } from "node:fs/promises"
import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { backupPath, createBackup, restoreBackup } from "@/lib/backups"

export const runtime = "nodejs"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  try {
    const { name } = await params
    const data = await readFile(await backupPath(name))
    return new NextResponse(data, {
      headers: {
        "Content-Type": "application/vnd.sqlite3",
        "Content-Disposition": `attachment; filename="${name}"`,
      },
    })
  } catch {
    return NextResponse.json({ error: "Backup not found" }, { status: 404 })
  }
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  try {
    const { name } = await params
    await backupPath(name)
    const safetyBackup = await createBackup("pre-restore")
    await prisma.$disconnect()
    await restoreBackup(name)
    setTimeout(() => process.exit(0), 1000)
    return NextResponse.json({ success: true, safetyBackup: safetyBackup.name })
  } catch {
    return NextResponse.json({ error: "Restore failed" }, { status: 500 })
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  try {
    const { name } = await params
    await unlink(await backupPath(name))
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: "Delete failed" }, { status: 404 })
  }
}
