"use client";
import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { MapPin, Moon, ScanFace, Sun, Wallet } from "lucide-react";
import { SUPPORT_OPERATOR_URL, SUPPORT_OPERATOR_USERNAME, SUPPORT_PHONE_LABEL } from "@/lib/contacts";
import { cn } from "@/lib/utils";

const FEATURES = [
  [ScanFace, "Face ID terminal va selfie check-in"],
  [MapPin, "GPS geofence: ish joyidan chiqsa — direktorga xabar"],
  [Wallet, "Davomatdan maoshgacha — qo‘lda hisobsiz"],
] as const;
const N = 60, FILLED = 54;

function Brand({ sub, light }: { sub?: boolean; light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 font-semibold">
      <span className="grid h-9 w-9 place-items-center rounded-[11px] bg-[var(--brand)] text-[13px] font-bold text-white">S+</span>
      <div className={cn("text-[15px]", light && "text-white")}>
        StaffPlusPRO
        {sub && <small className="block text-[10.5px] font-semibold uppercase tracking-[.08em] text-[oklch(78%_.07_200)]">Xodimlar boshqaruv tizimi</small>}
      </div>
    </div>
  );
}

/** Ertalabki smena: nuqtalar birma-bir "keladi" (dizayn .shift) */
function ShiftDots() {
  const [k, setK] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setK(FILLED); return; }
    let i = 0, t: ReturnType<typeof setTimeout>;
    const tick = () => { if (i >= FILLED) return; setK(++i); t = setTimeout(tick, 60 + Math.random() * 90); };
    t = setTimeout(tick, 500);
    return () => clearTimeout(t);
  }, []);
  return (
    <div aria-hidden className="relative rounded-[18px] border border-white/[.07] bg-white/[.03] p-4">
      <div className="mb-3 flex justify-between text-xs text-[oklch(70%_.012_240)]"><span>Ertalabki smena · 08:00</span><b className="font-semibold tabular-nums text-white">{k} / {N}</b></div>
      <div className="grid grid-cols-[repeat(20,1fr)] gap-[5px]">
        {Array.from({ length: N }, (_, j) => (
          <i key={j} className={cn("aspect-square rounded-full transition-colors duration-300", j < k ? ((j + 1) % 11 === 0 ? "bg-[oklch(76%_.11_75)]" : "bg-[oklch(62%_.09_165)]") : "bg-white/[.08]")} />
        ))}
      </div>
    </div>
  );
}

/** Auth sahifalari: chapda qorong'i brend paneli, o'ngda nuqtali to'r ustida forma (dizayn spp-auth) */
export function AuthShell({ children }: { children: React.ReactNode }) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dark = mounted && theme === "dark";
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(400px,44%)_minmax(0,1fr)]">
      <aside className="relative hidden flex-col justify-between gap-7 overflow-hidden bg-[oklch(20%_.018_245)] px-12 py-10 text-[oklch(92%_.006_240)] lg:flex">
        <span aria-hidden className="pointer-events-none absolute -bottom-40 -right-[140px] h-[460px] w-[460px] rounded-full bg-[radial-gradient(circle,oklch(55%_.085_200/.3),transparent_65%)]" />
        <Brand sub light />
        <div className="relative">
          <h2 className="max-w-[440px] text-balance text-[32px] font-semibold leading-[1.14] tracking-[-.025em] text-white">Davomat, grafik va maosh — bitta tizimda</h2>
          <p className="mt-3 max-w-[420px] text-[14.5px] leading-relaxed text-[oklch(74%_.012_240)]">Face ID terminal, GPS check-in va avtomatik tabel. Har bir smena hisobga olinadi.</p>
        </div>
        <ShiftDots />
        <div className="relative flex flex-col gap-3">
          {FEATURES.map(([I, t]) => (
            <div key={t} className="flex items-center gap-3 text-[13.5px] text-[oklch(84%_.01_240)]">
              <span className="grid h-[34px] w-[34px] flex-none place-items-center rounded-[11px] bg-white/[.06] text-[oklch(82%_.07_200)]"><I className="h-[18px] w-[18px]" /></span>{t}
            </div>
          ))}
        </div>
        <div className="relative flex flex-wrap justify-between gap-x-4 gap-y-2 text-xs text-[oklch(62%_.012_240)]">
          <span>© {new Date().getFullYear()} StaffPlusPRO · Andijon</span>
          <span>
            <a href={SUPPORT_OPERATOR_URL} target="_blank" rel="noopener noreferrer" className="text-[oklch(80%_.02_240)] hover:text-white">@{SUPPORT_OPERATOR_USERNAME}</a>
            {" · "}
            <a href={`tel:${SUPPORT_PHONE_LABEL.replace(/[^+\d]/g, "")}`} className="text-[oklch(80%_.02_240)] hover:text-white">{SUPPORT_PHONE_LABEL}</a>
          </span>
        </div>
      </aside>

      <section className="auth-side relative flex min-h-screen flex-col px-5 py-6 sm:px-8 sm:py-7">
        <div className="relative flex items-center justify-between gap-3">
          <span className="lg:invisible"><Brand /></span>
          <button type="button" onClick={() => setTheme(dark ? "light" : "dark")} aria-label="Kun / tun rejimi"
            className="grid h-10 w-10 place-items-center rounded-[12px] border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-soft)]">
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
        <div className="relative m-auto flex w-full max-w-[400px] flex-col gap-[22px] py-6">{children}</div>
      </section>
    </div>
  );
}
