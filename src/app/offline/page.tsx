export const metadata = { title: "Offline - Budget Tracker" }

export default function OfflinePage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <h1 className="text-2xl font-semibold">You&apos;re offline</h1>
      <p className="mt-2 max-w-sm text-muted-foreground">
        Budget Tracker needs a connection to load your latest data. Reconnect and
        try again - any pages you&apos;ve already visited will still open.
      </p>
    </div>
  )
}
