"use client";
import { t, useT } from "@/lib/i18n";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn, getAvatarColor, getInitials } from "@/lib/utils";

// Superadmin panelining umumiy kichik bo'laklari (dizayn: spp-panel.css)

export const ROLE: Record<string, [string, string]> = {
  SUPER_ADMIN: ["Super admin", "bg-[var(--text-primary)] text-[var(--bg-card)]"],
  ASSISTANT_ADMIN: ["Yordamchi admin", "bg-[var(--brand-soft)] text-[var(--brand-strong)]"],
  MINISTRY: ["Vazirlik", "bg-[var(--shift-day-soft)] text-[var(--shift-day-strong)]"],
  ADMIN: ["Admin", "bg-[var(--warning-soft)] text-[var(--warning-strong)]"],
  DIRECTOR: ["Bosh vrach", "bg-[var(--success-soft)] text-[var(--success-strong)]"],
  DEPARTMENT_HEAD: ["Bo‘lim boshlig‘i", "bg-[var(--bg-soft)] text-[var(--text-primary)]"],
  EMPLOYEE: ["Xodim", "text-[var(--text-muted)] shadow-[inset_0_0_0_1px_var(--border)]"],
};

export const Pill = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <span className={cn("inline-flex items-center whitespace-nowrap rounded-full px-[9px] py-[3px] text-[11.5px] font-semibold", className)}>{children}</span>
);

export const Ava = ({ name, size = 34 }: { name: string; size?: number }) => (
  <span className={cn("grid flex-shrink-0 place-items-center rounded-full font-semibold text-white", getAvatarColor(name))} style={{ width: size, height: size, fontSize: size * 0.34 }}>{getInitials(name)}</span>
);

/** Dizayn .pgr/.pg: "N ta yozuvdan X-sahifa" + raqamli tugmalar */
export function Pager({ page, pages, total, onGo }: { page: number; pages: number; total: number; onGo: (p: number) => void }) {
  useT();
  if (pages <= 1) return <div className="border-t border-[var(--border)] px-[18px] py-3 text-[13px] text-[var(--text-muted)]">{t("m.pv6.1", { total })}</div>;
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter((p) => p === 1 || p === pages || Math.abs(p - page) <= 1);
  const btn = "grid h-[34px] min-w-[34px] place-items-center rounded-[10px] border border-[var(--border)] bg-[var(--bg-card)] px-1.5 text-[13px] font-semibold tabular-nums hover:bg-[var(--bg-soft)] disabled:cursor-default disabled:opacity-35";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] px-[18px] py-3">
      <span className="text-[13px] text-[var(--text-muted)]">{t("m.pv6.2", { total, page })}</span>
      <div className="flex items-center gap-1">
        <button type="button" className={btn} disabled={page <= 1} onClick={() => onGo(page - 1)} aria-label={t("m.pv6.3")}><ChevronLeft className="h-4 w-4" /></button>
        {nums.map((p, i) => (
          <span key={p} className="flex items-center gap-1">
            {i > 0 && p - nums[i - 1] > 1 && <em className="px-0.5 not-italic text-[var(--text-muted)]">…</em>}
            <button type="button" onClick={() => onGo(p)} aria-current={p === page ? "page" : undefined}
              className={cn(btn, p === page && "!border-[var(--text-primary)] !bg-[var(--text-primary)] !text-[var(--bg-card)]")}>{p}</button>
          </span>
        ))}
        <button type="button" className={btn} disabled={page >= pages} onClick={() => onGo(page + 1)} aria-label={t("m.pv6.4")}><ChevronRight className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

export const relTime = (v?: string | null) => {
  if (!v) return "—";
  const m = (Date.now() - new Date(v).getTime()) / 6e4;
  return m < 60 ? t("m.pv6.5", { v1: Math.max(1, Math.round(m)) }) : m < 1440 ? t("m.pv6.6", { v1: Math.round(m / 60) }) : m < 2880 ? t("m.q23.1") : m < 43200 ? t("m.pv6.7", { v1: Math.round(m / 1440) }) : new Date(v).toLocaleDateString("ru-RU");
};
export const fmtDT = (v?: string | null) => (v ? new Date(v).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");

/** Radix asosidagi dizayn modali: sarlavha, skroll qilinadigan tana, 2 ustunli footer */
export function Modal({ title, sub, onClose, children, footer, wide, xl }: { title: string; sub?: string; onClose: () => void; children: React.ReactNode; footer: React.ReactNode; wide?: boolean; xl?: boolean }) {
  useT();
  return (
    <DialogPrimitive.Root open onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ui-dialog-backdrop" />
        <DialogPrimitive.Content className={cn("ui-dialog-panel !flex !max-h-[92vh] !flex-col !p-0", xl ? "!max-w-none sm:!w-[min(1200px,96vw)]" : wide ? "!max-w-[600px]" : "!max-w-[440px]")}>
          <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
            <div><DialogPrimitive.Title className="text-[17px] font-semibold">{title}</DialogPrimitive.Title>{sub && <DialogPrimitive.Description className="text-[12.5px] text-[var(--text-muted)]">{sub}</DialogPrimitive.Description>}</div>
            <DialogPrimitive.Close aria-label={t("m.pv6.8")} className="grid h-9 w-9 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)]"><X className="h-4 w-4" /></DialogPrimitive.Close>
          </div>
          <div className="flex flex-col gap-3.5 overflow-y-auto px-5 py-4">{children}</div>
          <div className="grid grid-cols-2 gap-2.5 border-t border-[var(--border)] px-5 py-3.5">{footer}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

const LOGO_BG = ["oklch(52% .08 200)", "oklch(55% .08 165)", "oklch(60% .1 70)", "oklch(50% .07 250)", "oklch(56% .1 25)", "oklch(45% .04 245)"];
/** Muassasa kodi asosidagi rangli logotip (kodning birinchi bo'lagi) */
export const HospLogo = ({ code, size = 38 }: { code: string; size?: number }) => (
  <span className="grid flex-shrink-0 place-items-center rounded-[12px] font-bold text-white" style={{ width: size, height: size, fontSize: size * 0.32, background: LOGO_BG[Array.from(code || "?").reduce((a, c) => a + c.charCodeAt(0), 0) % LOGO_BG.length] }}>
    {(code || "?").split("-")[0].slice(0, 3)}
  </span>
);
