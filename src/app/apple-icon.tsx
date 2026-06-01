import { ImageResponse } from "next/og"

export const size = { width: 180, height: 180 }
export const contentType = "image/png"

// Apple touch icon. No transparency / rounding (iOS applies its own mask).
export default function AppleIcon() {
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
          gap: 13,
          padding: "0 34px 52px",
        }}
      >
        <div style={{ width: 22, height: 42, background: "rgba(255,255,255,0.55)", borderRadius: 6 }} />
        <div style={{ width: 22, height: 70, background: "rgba(255,255,255,0.78)", borderRadius: 6 }} />
        <div style={{ width: 22, height: 98, background: "#ffffff", borderRadius: 6 }} />
      </div>
    ),
    { ...size }
  )
}
