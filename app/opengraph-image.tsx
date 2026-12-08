import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "StaffPlusPRO — Davomat, grafik va xodimlar boshqaruvi";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          background: "linear-gradient(135deg, #0B3F44 0%, #05585F 50%, #208085 100%)",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          fontFamily: "sans-serif",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Background decorative circles */}
        <div
          style={{
            position: "absolute",
            top: -120,
            right: -80,
            width: 480,
            height: 480,
            borderRadius: "50%",
            background: "rgba(255,255,255,0.06)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -100,
            left: -60,
            width: 360,
            height: 360,
            borderRadius: "50%",
            background: "rgba(134,204,207,0.15)",
          }}
        />

        {/* Top: Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              background: "rgba(255,255,255,0.18)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {/* Mobil ilova logosi: EKG to'lqini va yashil nuqta */}
            <svg width="40" height="40" viewBox="180 230 680 580">
              <path d="M226 510 H290 Q330 510 345 460 L400 262 L550 760 L605 560 Q620 510 660 510 H700" fill="none" stroke="white" strokeWidth="64" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="755" cy="510" r="52" fill="#35D39C" />
            </svg>
          </div>
          <span style={{ color: "white", fontSize: 28, fontWeight: 700, letterSpacing: -0.5 }}>
            StaffPlusPRO
          </span>
          <div
            style={{
              marginLeft: 12,
              background: "rgba(255,255,255,0.15)",
              border: "1px solid rgba(255,255,255,0.25)",
              borderRadius: 20,
              padding: "6px 16px",
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <div
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: "#34d399",
              }}
            />
            <span style={{ color: "rgba(255,255,255,0.9)", fontSize: 14 }}>
              clinicuk24.com
            </span>
          </div>
        </div>

        {/* Center: Main text */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ color: "#BFE7E5", fontSize: 20, fontWeight: 500 }}>
              🇺🇿 O&apos;zbekcha
            </span>
            <h1
              style={{
                color: "white",
                fontSize: 64,
                fontWeight: 800,
                lineHeight: 1.1,
                margin: 0,
                letterSpacing: -2,
              }}
            >
              Xodimlar boshqaruvi
              <br />
              <span style={{ color: "#86CCCF" }}>bitta platformada</span>
            </h1>
          </div>
          <p
            style={{
              color: "rgba(191,231,229,0.85)",
              fontSize: 22,
              margin: 0,
              maxWidth: 720,
              lineHeight: 1.5,
            }}
          >
            Face ID va mobil davomat, 24/7 ish grafiklari, T-13 hisobotlari va ish haqi hisobi.
            <br />
            <span style={{ color: "rgba(191,231,229,0.65)", fontSize: 19 }}>
              Muassasa va tashkilotlar uchun xavfsiz, tenantlarga ajratilgan tizim.
            </span>
          </p>
        </div>

        {/* Bottom: Stats */}
        <div style={{ display: "flex", gap: 20 }}>
          {[
            { value: "Face ID", label: "Terminal va mobil check-in" },
            { value: "24/7", label: "Tungi va kunduzgi grafiklar" },
            { value: "T-13", label: "Excel va PDF hisobotlar" },
          ].map((s) => (
            <div
              key={s.value}
              style={{
                flex: 1,
                background: "rgba(255,255,255,0.10)",
                border: "1px solid rgba(255,255,255,0.15)",
                borderRadius: 16,
                padding: "20px 24px",
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <span style={{ color: "white", fontSize: 32, fontWeight: 800 }}>
                {s.value}
              </span>
              <span style={{ color: "#BFE7E5", fontSize: 14, lineHeight: 1.3 }}>
                {s.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
