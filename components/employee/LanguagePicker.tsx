"use client";
import { Languages } from "lucide-react";
import { LOCALE_OPTIONS, setLocale, useLocale, useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** Til tanlash (mobil ilovadagi LanguageSegmented) — Ko'proq ekranida */
export function LanguageSegmented() {
  const t = useT();
  const cur = useLocale();
  return (
    <div className="flex flex-col gap-2">
      <span className="ml-1 text-[13px] font-bold text-[var(--text-muted)]">{t("lang.title")}</span>
      <div role="radiogroup" aria-label={t("lang.a11y")} className="flex gap-1.5 rounded-[16px] bg-[var(--bg-soft)] p-1">
        {LOCALE_OPTIONS.map((o) => {
          const on = cur === o.code;
          return (
            <button key={o.code} type="button" role="radio" aria-checked={on} lang={o.code} onClick={() => setLocale(o.code)}
              className={cn("h-10 flex-1 rounded-[12px] text-[13px] font-bold transition",
                on ? "bg-[var(--bg-card)] text-[var(--brand-strong)] shadow-sm" : "text-[var(--text-muted)]")}>
              {o.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Ixcham til almashtirgich (onboarding sarlavhasida) — bosilganda keyingi tilga o'tadi */
export function LanguageChip({ onDark = false }: { onDark?: boolean }) {
  const t = useT();
  const cur = useLocale();
  const i = LOCALE_OPTIONS.findIndex((o) => o.code === cur);
  const next = LOCALE_OPTIONS[(i + 1) % LOCALE_OPTIONS.length];
  return (
    <button type="button" aria-label={t("lang.a11y")} onClick={() => setLocale(next.code)}
      className={cn("inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-extrabold",
        onDark ? "bg-white/15 text-white" : "bg-[var(--bg-soft)] text-[var(--text-primary)]")}>
      <Languages className="h-4 w-4" />
      {LOCALE_OPTIONS[i]?.short ?? "UZ"}
    </button>
  );
}
