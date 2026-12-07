"use client";
import { useEffect, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export const OYN = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"];

/** Oy almashtirgich (dizayn .mnav). month — 1..12 */
export function MonthNav({ month, year, onChange, max }: { month: number; year: number; onChange: (m: number, y: number) => void; max?: { month: number; year: number } }) {
  const atMax = !!max && (year > max.year || (year === max.year && month >= max.month));
  const go = (d: number) => { let m = month + d, y = year; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } onChange(m, y); };
  const b = "grid h-[34px] w-[34px] place-items-center rounded-[11px] hover:bg-[var(--bg-soft)] disabled:opacity-30 disabled:hover:bg-transparent";
  return (
    <div className="flex items-center gap-1 rounded-[14px] border border-[var(--border)] bg-[var(--bg-card)] p-[3px]">
      <button type="button" className={b} onClick={() => go(-1)} aria-label="Oldingi oy"><ChevronLeft className="h-[18px] w-[18px]" /></button>
      <b aria-live="polite" className="min-w-[92px] text-center text-[13px] font-semibold">{OYN[month - 1]} {year}</b>
      <button type="button" className={b} onClick={() => go(1)} disabled={atMax} aria-label="Keyingi oy"><ChevronRight className="h-[18px] w-[18px]" /></button>
    </div>
  );
}

/** Foiz halqasi (dizayn .ring) */
export function Ring({ pct, size = 84, color, label }: { pct: number; size?: number; color: string; label: string }) {
  const [v, setV] = useState(0);
  useEffect(() => { const t = setTimeout(() => setV(pct), 60); return () => clearTimeout(t); }, [pct]);
  const L = 2 * Math.PI * 42;
  return (
    <div className="relative flex-none" style={{ width: size, height: size }} aria-label={`${label} ${pct}%`}>
      <svg viewBox="0 0 96 96" className="h-full w-full -rotate-90">
        <circle cx="48" cy="48" r="42" fill="none" strokeWidth="9" className="stroke-[var(--bg-soft)]" />
        <circle cx="48" cy="48" r="42" fill="none" strokeWidth="9" strokeLinecap="round" strokeDasharray={L} strokeDashoffset={L * (1 - v / 100)}
          style={{ stroke: color, transition: "stroke-dashoffset 1.2s cubic-bezier(.2,.8,.2,1)" }} />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <b className="text-[19px] font-semibold tabular-nums tracking-[-.02em]">{pct}%</b>
        <span className="text-[10.5px] text-[var(--text-muted)]">{label}</span>
      </div>
    </div>
  );
}

/** Dizayndagi .ec karta */
export const ECard = ({ className, children, delay = 0, ...rest }: React.HTMLAttributes<HTMLElement> & { delay?: number }) => (
  <section {...rest} className={cn("oc-row rounded-[22px] border border-[var(--border)] bg-[var(--bg-card)] p-4", className)} style={{ animationDelay: `${delay}ms`, ...rest.style }}>{children}</section>
);

/** Daqiqani "1 s 15 daq" ko'rinishida */
export const mm = (n: number) => (n >= 60 ? `${Math.floor(n / 60)} s ` : "") + (n % 60 ? `${n % 60} daq` : n >= 60 ? "" : "0 daq");

/** Pastdan chiqadigan varaq (dizayn .sht); kompyuterda markazda */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/45 data-[state=open]:animate-[emp-fade_.2s_ease]" />
        <DialogPrimitive.Content aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[88vh] w-full max-w-[440px] flex-col rounded-t-[26px] bg-[var(--bg-card)] px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-2.5 text-[var(--text-primary)] data-[state=open]:animate-[emp-up_.32s_cubic-bezier(.2,.8,.2,1)] sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:rounded-[26px] sm:p-5">
          <div className="mx-auto mb-3 h-1 w-10 flex-none rounded-full bg-[var(--border)] sm:hidden" />
          <DialogPrimitive.Title className="mb-3.5 text-[19px] font-semibold">{title}</DialogPrimitive.Title>
          <div className="min-h-0 overflow-y-auto px-0.5 pb-1">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
