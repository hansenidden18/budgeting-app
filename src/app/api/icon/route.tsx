import { ImageResponse } from "next/og"

// Generates PWA manifest icons at any size, with an optional maskable variant
// (extra safe-zone padding so platform masks don't clip the artwork).
// e.g. /api/icon?size=192  or  /api/icon?size=512&maskable=1
export function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const size = Math.min(1024, Math.max(48, Number(searchParams.get("size")) || 512))
  const maskable = searchParams.get("maskable") === "1"

  const s = (n: number) => Math.round((n / 512) * size)
  // Maskable icons keep content inside the central ~80% safe zone.
  const inset = maskable ? s(150) : 0
  const barW = s(64)

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          background: "linear-gradient(135deg, #16a34a 0%, #0f766e 100%)",
          gap: s(38),
          padding: `0 ${s(96) + inset}px ${s(150) + inset}px`,
          borderRadius: maskable ? 0 : s(96),
        }}
      >
        <div style={{ width: barW, height: s(120), background: "rgba(255,255,255,0.55)", borderRadius: s(16) }} />
        <div style={{ width: barW, height: s(200), background: "rgba(255,255,255,0.78)", borderRadius: s(16) }} />
        <div style={{ width: barW, height: s(280), background: "#ffffff", borderRadius: s(16) }} />
      </div>
    ),
    { width: size, height: size }
  )
}
