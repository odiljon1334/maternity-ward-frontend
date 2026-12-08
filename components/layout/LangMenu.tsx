"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Languages } from "lucide-react";
import { LOCALE_OPTIONS, setLocale, useLocale, useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** Yuqori paneldagi til tanlash (rahbar va xodim, kompyuter ko'rinishi) */
export function LangMenu() {
  const t = useT();
  const cur = useLocale();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", key); };
  }, [open]);
  const short = LOCALE_OPTIONS.find((o) => o.code === cur)?.short ?? "UZ";
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} aria-label={t("lang.a11y")} title={t("lang.title")}
        className="flex h-10 items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg-card)] px-2.5 text-[12.5px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-soft)]">
        <Languages className="h-4 w-4" />{short}
      </button>
      {open && (
        <div role="menu" className="tb-pop absolute right-0 top-[calc(100%+10px)] z-50 w-[180px] overflow-hidden rounded-[14px] border border-[var(--border)] bg-[var(--bg-card)] p-1.5 shadow-dialog">
          {LOCALE_OPTIONS.map((o) => (
            <button key={o.code} type="button" role="menuitemradio" aria-checked={cur === o.code} lang={o.code}
              onClick={() => { setLocale(o.code); setOpen(false); }}
              className={cn("flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[13px] font-medium hover:bg-[var(--bg-soft)]", cur === o.code && "font-semibold text-[var(--brand-strong)]")}>
              <span className="w-6 text-[11px] font-bold text-[var(--text-muted)]">{o.short}</span>
              <span className="flex-1">{o.name}</span>
              {cur === o.code && <Check className="h-4 w-4" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
