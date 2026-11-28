"use client"

import { useCallback, useEffect, useState } from "react"
import { DatabaseBackup, Download, RotateCcw, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { PageState } from "@/components/ui/page-state"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { pluralize } from "@/lib/utils"
import type { BackupInfo } from "@/lib/types"

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

type PendingAction =
  | { kind: "restore"; name: string }
  | { kind: "delete"; name: string }
  | null

export default function BackupsPage() {
  const [backups, setBackups] = useState<BackupInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [working, setWorking] = useState(false)
  const [retain, setRetain] = useState("10")
  const [pendingAction, setPendingAction] = useState<PendingAction>(null)

  const fetchBackups = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch("/api/backups")
      if (!response.ok) throw new Error("Backups request failed")
      setBackups(await response.json())
    } catch {
      setError("Unable to load backups. Check that the backup directory is mounted and writable.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchBackups()
  }, [fetchBackups])

  async function createBackup() {
    setWorking(true)
    try {
      const response = await fetch("/api/backups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ retain: Number(retain) }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? "Backup failed")
      toast.success(
        data.removed > 0
          ? `Backup created and ${pluralize(data.removed, "old backup")} removed`
          : "Backup created"
      )
      await fetchBackups()
    } catch (backupError) {
      toast.error(backupError instanceof Error ? backupError.message : "Backup failed")
    } finally {
      setWorking(false)
    }
  }

  async function runPendingAction() {
    if (!pendingAction) return
    const { kind, name } = pendingAction
    setWorking(true)
    try {
      if (kind === "restore") {
        const response = await fetch(`/api/backups/${encodeURIComponent(name)}`, {
          method: "POST",
        })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error ?? "Restore failed")
        setPendingAction(null)
        toast.success("Database restored. The app is restarting...")
        window.setTimeout(() => window.location.reload(), 3000)
      } else {
        const response = await fetch(`/api/backups/${encodeURIComponent(name)}`, {
          method: "DELETE",
        })
        if (!response.ok) throw new Error("Delete failed")
        setPendingAction(null)
        toast.success("Backup deleted")
        await fetchBackups()
        setWorking(false)
      }
    } catch (actionError) {
      toast.error(
        actionError instanceof Error
          ? actionError.message
          : kind === "restore"
            ? "Restore failed"
            : "Unable to delete backup"
      )
      setWorking(false)
    }
  }

  return (
    <div className="page-enter space-y-6">
      <PageHeader
        eyebrow="Maintenance"
        title="Backups"
        description="Create, download, or restore point-in-time snapshots of your database."
        actions={
          <>
            <div className="flex items-center gap-2 rounded-xl border bg-card px-3 py-1">
              <span className="text-xs text-muted-foreground">Keep</span>
              <Select value={retain} onValueChange={setRetain}>
                <SelectTrigger className="h-9 w-16 border-0 shadow-none" aria-label="Backups to keep">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[5, 10, 20, 50].map((count) => (
                    <SelectItem key={count} value={String(count)}>
                      {count}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button className="h-11 rounded-xl" onClick={createBackup} disabled={working}>
              <DatabaseBackup className="size-4" />
              {working ? "Working..." : "Create backup"}
            </Button>
          </>
        }
      />

      <PageState loading={loading} error={error} variant="list" onRetry={fetchBackups} />

      {!loading && !error && backups.length === 0 && (
        <EmptyState
          icon={<DatabaseBackup className="size-5" />}
          title="No backups yet"
          description="Create your first snapshot before making major imports or data changes."
          action={
            <Button className="h-11 rounded-xl" onClick={createBackup} disabled={working}>
              <DatabaseBackup className="size-4" />
              Create backup
            </Button>
          }
        />
      )}

      {!loading && !error && backups.length > 0 && (
        <div className="overflow-hidden rounded-2xl border bg-card divide-y">
          {backups.map((backup) => (
            <div
              key={backup.name}
              className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-muted/30 sm:flex-row sm:items-center sm:px-6"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-primary">
                <DatabaseBackup className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-mono text-sm font-medium">{backup.name}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {new Date(backup.createdAt).toLocaleString()} · {formatSize(backup.size)}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  asChild
                  variant="ghost"
                  size="icon"
                  className="size-10 rounded-xl"
                  aria-label={`Download ${backup.name}`}
                >
                  <a href={`/api/backups/${encodeURIComponent(backup.name)}`} download>
                    <Download className="size-4" />
                  </a>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-10 rounded-xl"
                  disabled={working}
                  onClick={() => setPendingAction({ kind: "restore", name: backup.name })}
                  aria-label={`Restore ${backup.name}`}
                  title="Restore backup"
                >
                  <RotateCcw className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-10 rounded-xl text-destructive hover:text-destructive"
                  disabled={working}
                  onClick={() => setPendingAction({ kind: "delete", name: backup.name })}
                  aria-label={`Delete ${backup.name}`}
                  title="Delete backup"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={pendingAction !== null}
        onOpenChange={(open) => !open && setPendingAction(null)}
        title={pendingAction?.kind === "restore" ? "Restore backup?" : "Delete backup?"}
        description={
          pendingAction?.kind === "restore"
            ? `Restore "${pendingAction.name}"? Your current database will be backed up first and the app will restart.`
            : pendingAction
              ? `Permanently delete backup "${pendingAction.name}"?`
              : ""
        }
        confirmLabel={pendingAction?.kind === "restore" ? "Restore" : "Delete"}
        destructive={pendingAction?.kind === "delete"}
        loading={working}
        onConfirm={runPendingAction}
      />
    </div>
  )
}
