"use client"

import { useState, useEffect } from "react"
import { toast } from "sonner"
import { Check, X, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import type { Investment, AssetType } from "@/lib/types"
import { ASSET_TYPE_LABELS } from "@/lib/types"

const ASSET_TYPES: AssetType[] = ["STOCK", "CRYPTO", "ETF", "BOND", "PRIVATE_EQUITY", "OTHER"]

interface InvestmentFormProps {
  investment?: Investment
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

export function InvestmentForm({ investment, open, onOpenChange, onSuccess }: InvestmentFormProps) {
  const isEdit = !!investment
  const [name, setName] = useState("")
  const [ticker, setTicker] = useState("")
  const [assetType, setAssetType] = useState<AssetType>("STOCK")
  const [avgBuyPrice, setAvgBuyPrice] = useState("")
  const [currentPrice, setCurrentPrice] = useState("")
  const [quantity, setQuantity] = useState("")
  const [notes, setNotes] = useState("")
  const [loading, setLoading] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [tickerResult, setTickerResult] = useState<{
    valid: boolean
    price?: number
    currency?: string
    fullName?: string
    exchangeName?: string
    error?: string
  } | null>(null)

  const isPrivate = assetType === "PRIVATE_EQUITY"

  useEffect(() => {
    if (open) {
      setName(investment?.name ?? "")
      setTicker(investment?.ticker ?? "")
      setAssetType((investment?.assetType as AssetType) ?? "STOCK")
      setAvgBuyPrice(investment ? String(investment.avgBuyPrice) : "")
      setCurrentPrice(investment ? String(investment.currentPrice) : "")
      setQuantity(investment?.quantity != null ? String(investment.quantity) : "")
      setNotes(investment?.notes ?? "")
      setTickerResult(null)
    }
  }, [open, investment])

  async function verifyTicker() {
    if (!ticker.trim()) return
    setVerifying(true)
    setTickerResult(null)
    try {
      const res = await fetch("/api/investments/verify-ticker", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticker: ticker.trim() }),
      })
      const data = await res.json()
      setTickerResult(data)
      if (data.valid && data.price) {
        setCurrentPrice(String(data.price))
      }
    } catch {
      setTickerResult({ valid: false, error: "Network error" })
    } finally {
      setVerifying(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await fetch(
        isEdit ? `/api/investments/${investment.id}` : "/api/investments",
        {
          method: isEdit ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            ticker: isPrivate ? "" : ticker,
            assetType,
            avgBuyPrice: parseFloat(avgBuyPrice),
            currentPrice: parseFloat(currentPrice),
            quantity: isPrivate ? "" : quantity,
            notes,
          }),
        }
      )
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error ?? "Something went wrong")
      } else {
        toast.success(
          isEdit
            ? "Investment updated"
            : data.merged
              ? "Holding merged — quantity updated"
              : "Investment added"
        )
        onOpenChange(false)
        onSuccess()
      }
    } catch {
      toast.error("Network error")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !loading && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit holding" : "Add holding"}</DialogTitle>
          <DialogDescription>
            Record cost basis and current value to track performance and net worth.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="inv-name">Name</Label>
              <Input
                id="inv-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Nvidia or Bitcoin"
                className="h-11 rounded-xl"
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Asset type</Label>
              <Select value={assetType} onValueChange={(v) => setAssetType(v as AssetType)}>
                <SelectTrigger className="h-11 w-full rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ASSET_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {ASSET_TYPE_LABELS[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {!isPrivate && (
            <div className="space-y-2">
              <Label htmlFor="ticker">Ticker (for live price refresh)</Label>
              <div className="flex gap-2">
                <Input
                  id="ticker"
                  value={ticker}
                  onChange={(e) => {
                    setTicker(e.target.value.toUpperCase())
                    setTickerResult(null)
                  }}
                  placeholder="e.g. AAPL, BTC-USD, VTI"
                  className="h-11 flex-1 rounded-xl"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={verifyTicker}
                  disabled={!ticker.trim() || verifying}
                  className="h-11 shrink-0 rounded-xl px-4"
                >
                  {verifying ? <Loader2 className="size-4 animate-spin" /> : "Verify"}
                </Button>
              </div>
              {tickerResult && (
                <div
                  className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm ${
                    tickerResult.valid
                      ? "border-positive/30 bg-positive/10"
                      : "border-destructive/30 bg-destructive/10"
                  }`}
                >
                  {tickerResult.valid ? (
                    <Check className="mt-0.5 size-4 shrink-0 text-positive" />
                  ) : (
                    <X className="mt-0.5 size-4 shrink-0 text-destructive" />
                  )}
                  <div>
                    {tickerResult.valid ? (
                      <>
                        <p className="font-medium">{tickerResult.fullName}</p>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          ${tickerResult.price?.toFixed(2)} {tickerResult.currency}
                          {tickerResult.exchangeName ? ` · ${tickerResult.exchangeName}` : ""}
                        </p>
                        <p className="text-xs text-positive">
                          Current price auto-filled below.
                        </p>
                      </>
                    ) : (
                      <p>{tickerResult.error}</p>
                    )}
                  </div>
                </div>
              )}
              {!tickerResult && (
                <p className="text-xs text-muted-foreground">
                  Optional. Click Verify to check the ticker and fill the current price. Crypto:
                  BTC-USD, ETH-USD.
                </p>
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="avg-buy">
                {isPrivate ? "Original value ($)" : "Avg buy price ($)"}
              </Label>
              <Input
                id="avg-buy"
                type="number"
                step="0.0001"
                value={avgBuyPrice}
                onChange={(e) => setAvgBuyPrice(e.target.value)}
                placeholder="0.00"
                className="h-11 rounded-xl"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="current-price">
                {isPrivate ? "Current value ($)" : "Current price ($)"}
              </Label>
              <Input
                id="current-price"
                type="number"
                step="0.0001"
                value={currentPrice}
                onChange={(e) => setCurrentPrice(e.target.value)}
                placeholder="0.00"
                className="h-11 rounded-xl"
                required
              />
            </div>
          </div>

          {!isPrivate && (
            <div className="space-y-2">
              <Label htmlFor="qty">Quantity (optional)</Label>
              <Input
                id="qty"
                type="number"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="Leave blank if not tracking units"
                className="h-11 rounded-xl"
              />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Input
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Held in Robinhood"
              className="h-11 rounded-xl"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-xl"
              disabled={loading}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" className="h-11 rounded-xl" disabled={loading}>
              {loading ? "Saving..." : isEdit ? "Save changes" : "Add holding"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
