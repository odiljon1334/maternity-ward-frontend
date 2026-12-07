"use client";
import { useEffect, useState } from "react";
import { RefreshCw, Wifi, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";

// PWA service worker offline holatda shu sahifani beradi; tarmoq qaytsa o'zi qaytadi
export default function OfflinePage() {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(false);
  const back = () => setTimeout(() => (history.length > 1 ? history.back() : location.replace("/login")), 1200);
  useEffect(() => {
    const h = () => { setOn(true); back(); };
    addEventListener("online", h);
    return () => removeEventListener("online", h);
  }, []);
  const retry = () => {
    setBusy(true); setNote(false);
    setTimeout(() => { setBusy(false); if (navigator.onLine) { setOn(true); back(); } else setNote(true); }, 900);
  };
  const ring = "absolute inset-0 rounded-full border-2 motion-safe:animate-[off-ring_2.4s_ease-out_infinite]";
  return (
    <div className="grid min-h-screen place-items-center bg-[var(--bg-primary)] p-6 text-[var(--text-primary)]">
      <div role="status" aria-live="polite" className="card oc-row flex w-full max-w-[420px] flex-col items-center gap-4 px-8 py-9 text-center">
        <div className="relative grid h-[84px] w-[84px] place-items-center">
          <span className={cn(ring, on ? "border-[var(--success)]" : "border-[var(--border)]")} />
          <span className={cn(ring, "[animation-delay:1.2s]", on ? "border-[var(--success)]" : "border-[var(--border)]")} />
          <span className={cn("grid h-16 w-16 place-items-center rounded-full", on ? "bg-[var(--success-soft)] text-[var(--success-strong)]" : "bg-[var(--bg-soft)] text-[var(--text-muted)]")}>
            {on ? <Wifi className="h-7 w-7" /> : <WifiOff className="h-7 w-7" />}
          </span>
        </div>
        <div>
          <h1 className="text-[21px] font-semibold">{on ? "Ulanish tiklandi" : "Internet aloqasi yo‘q"}</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">{on ? "Sahifa qayta yuklanmoqda..." : "Tarmoq bilan ulanishni tekshiring va qayta urinib ko‘ring."}</p>
        </div>
        {!on && (
          <>
            <button type="button" onClick={retry} disabled={busy} className="btn-primary min-w-[180px] justify-center">
              <RefreshCw className={cn("h-4 w-4", busy && "animate-spin")} />{busy ? "Tekshirilmoqda..." : "Qayta urinish"}
            </button>
            <p className={cn("text-[13px]", note ? "text-[var(--danger-strong)]" : "text-[var(--text-muted)]")}>{note ? "Hali ham internet yo‘q" : "Ulanish tiklanishi bilan sahifa o‘zi yangilanadi."}</p>
          </>
        )}
      </div>
    </div>
  );
}
