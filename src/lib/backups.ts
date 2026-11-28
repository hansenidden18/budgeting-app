import path from "node:path"
import { access, copyFile, mkdir, readdir, rename, stat, unlink } from "node:fs/promises"
import Database from "better-sqlite3"
import type { BackupInfo } from "@/lib/types"

export const backupDirectory = process.env.BACKUP_DIR ?? "/app/db-backups"

export function databasePath() {
  const url = process.env.DATABASE_URL ?? "file:./data/budget.db"
  if (!url.startsWith("file:")) throw new Error("Backups require a file-based SQLite database")
  return path.resolve(process.cwd(), url.slice(5).split("?")[0])
}

export function isSafeBackupName(name: string) {
  return path.basename(name) === name && /^budget-[A-Za-z0-9._-]+\.db$/.test(name)
}

function timestamp() {
  return new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15)
}

export async function listBackups(): Promise<BackupInfo[]> {
  await mkdir(backupDirectory, { recursive: true })
  const names = (await readdir(backupDirectory)).filter(isSafeBackupName)
  const backups = await Promise.all(names.map(async (name) => {
    const details = await stat(path.join(backupDirectory, name))
    return { name, size: details.size, createdAt: details.mtime.toISOString() }
  }))
  return backups.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function createBackup(label?: string): Promise<BackupInfo> {
  await mkdir(backupDirectory, { recursive: true })
  const name = `budget-${timestamp()}${label ? `-${label}` : ""}.db`
  const destination = path.join(backupDirectory, name)
  const database = new Database(databasePath(), { readonly: true, fileMustExist: true })
  try {
    await database.backup(destination)
  } finally {
    database.close()
  }
  const details = await stat(destination)
  return { name, size: details.size, createdAt: details.mtime.toISOString() }
}

export async function pruneBackups(retain: number) {
  const backups = await listBackups()
  const removed = backups.slice(retain)
  await Promise.all(removed.map((backup) => unlink(path.join(backupDirectory, backup.name))))
  return removed.length
}

export async function backupPath(name: string) {
  if (!isSafeBackupName(name)) throw new Error("Invalid backup name")
  const filePath = path.join(backupDirectory, name)
  await access(filePath)
  return filePath
}

export async function restoreBackup(name: string) {
  const source = await backupPath(name)
  const target = databasePath()
  const temporary = `${target}.restore`
  try {
    await copyFile(source, temporary)
    await rename(temporary, target)
  } catch (error) {
    await unlink(temporary).catch(() => undefined)
    throw error
  }
}
