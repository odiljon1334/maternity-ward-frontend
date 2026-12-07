import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        // Xodimning mobil ekranlari (check-in, pastki menyu) — FAZA 6 · 4c dizayni
        jakarta: ["\"Plus Jakarta Sans\"", "Inter", "system-ui", "sans-serif"],
        // Dashboard va superadmin paneli (yangi dizayn). Marketing sahifalari `sans` (Inter)da qoladi.
        ui: ["Onest", "Inter", "system-ui", "-apple-system", "\"Segoe UI\"", "sans-serif"],
      },
      // Semantic ranglar — qiymatlar app/globals.css'dagi CSS o'zgaruvchilaridan (light/dark avtomatik)
      colors: {
        brand: { DEFAULT: "var(--brand)", soft: "var(--brand-soft)", strong: "var(--brand-strong)" },
        surface: { DEFAULT: "var(--bg-card)", page: "var(--bg-primary)", soft: "var(--bg-soft)" },
        line: { DEFAULT: "var(--border)", hover: "var(--border-hover)", strong: "var(--border-strong)" },
        ink: { DEFAULT: "var(--text-primary)", secondary: "var(--text-secondary)", muted: "var(--text-muted)" },
        ok: { DEFAULT: "var(--success)", soft: "var(--success-soft)", strong: "var(--success-strong)" },
        warn: { DEFAULT: "var(--warning)", soft: "var(--warning-soft)", strong: "var(--warning-strong)" },
        bad: { DEFAULT: "var(--danger)", soft: "var(--danger-soft)", strong: "var(--danger-strong)" },
        accent: { soft: "var(--accent-soft)", strong: "var(--accent-strong)" },
      },
      borderRadius: { card: "var(--radius-card)", control: "var(--radius-control)" },
      boxShadow: { card: "var(--shadow-card)", dialog: "var(--shadow-dialog)" },
    },
  },
  plugins: [],
};
export default config;
