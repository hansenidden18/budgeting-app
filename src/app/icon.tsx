import { ImageResponse } from "next/og"

export const size = { width: 512, height: 512 }
export const contentType = "image/png"

// App icon (used for favicon + PWA). Minimalist upward bars + dollar mark.
export default function Icon() {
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
          gap: 38,
          padding: "0 96px 150px",
          borderRadius: 96,
        }}
      >
        <div style={{ width: 64, height: 120, background: "rgba(255,255,255,0.55)", borderRadius: 16 }} />
        <div style={{ width: 64, height: 200, background: "rgba(255,255,255,0.78)", borderRadius: 16 }} />
        <div style={{ width: 64, height: 280, background: "#ffffff", borderRadius: 16 }} />
      </div>
    ),
    { ...size }
  )
}
