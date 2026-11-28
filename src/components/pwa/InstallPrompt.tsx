"use client"

import { useEffect, useState } from "react"
import { Download } from "lucide-react"
import { Button } from "@/components/ui/button"

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

interface InstallPromptProps {
  variant?: "sidebar" | "icon"
}

// Shows an "Install app" trigger only when the browser offers installation
// (Chrome/Edge/Android fire `beforeinstallprompt`).
export function InstallPrompt({ variant = "sidebar" }: InstallPromptProps) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setDeferred(e as BeforeInstallPromptEvent)
    }
    const onInstalled = () => setDeferred(null)
    window.addEventListener("beforeinstallprompt", onPrompt)
    window.addEventListener("appinstalled", onInstalled)
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt)
      window.removeEventListener("appinstalled", onInstalled)
    }
  }, [])

  if (!deferred) return null

  async function install() {
    if (!deferred) return
    await deferred.prompt()
    await deferred.userChoice
    setDeferred(null)
  }

  if (variant === "icon") {
    return (
      <Button
        variant="ghost"
        size="icon"
        className="size-11 rounded-xl"
        onClick={() => void install()}
        aria-label="Install app"
        title="Install app"
      >
        <Download className="size-5" />
      </Button>
    )
  }

  return (
    <button
      type="button"
      onClick={() => void install()}
      className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      <Download className="size-[18px]" />
      Install app
    </button>
  )
}
