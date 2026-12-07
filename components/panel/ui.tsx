"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn, getAvatarColor, getInitials } from "@/lib/utils";

// Superadmin panelining umumiy kichik bo'laklari (dizayn: spp-panel.css)

export const ROLE: Record<string, [string, string]> = {
  SUPER_ADMIN: ["Super admin", "bg-[var(--text-primary)] text-[var(--bg-card)]"],
  ASSISTANT_ADMIN: ["Yordamchi admin", "bg-[var(--brand-soft)] text-[var(--brand-strong)]"],
  MINISTRY: ["Vazirlik", "bg-[var(--shift-day-soft)] text-[var(--shift-day-strong)]"],
  ADMIN: ["Admin", "bg-[var(--warning-soft)] text-[var(--warning-strong)]"],
  DIRECTOR: ["Direktor", "bg-[var(--success-soft)] text-[var(--success-strong)]"],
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
  if (pages <= 1) return <div className="border-t border-[var(--border)] px-[18px] py-3 text-[13px] text-[var(--text-muted)]">{total} ta yozuv</div>;
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter((p) => p === 1 || p === pages || Math.abs(p - page) <= 1);
  const btn = "grid h-[34px] min-w-[34px] place-items-center rounded-[10px] border border-[var(--border)] bg-[var(--bg-card)] px-1.5 text-[13px] font-semibold tabular-nums hover:bg-[var(--bg-soft)] disabled:cursor-default disabled:opacity-35";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] px-[18px] py-3">
      <span className="text-[13px] text-[var(--text-muted)]">{total} ta yozuvdan {page}-sahifa</span>
      <div className="flex items-center gap-1">
        <button type="button" className={btn} disabled={page <= 1} onClick={() => onGo(page - 1)} aria-label="Oldingi"><ChevronLeft className="h-4 w-4" /></button>
        {nums.map((p, i) => (
          <span key={p} className="flex items-center gap-1">
            {i > 0 && p - nums[i - 1] > 1 && <em className="px-0.5 not-italic text-[var(--text-muted)]">…</em>}
            <button type="button" onClick={() => onGo(p)} aria-current={p === page ? "page" : undefined}
              className={cn(btn, p === page && "!border-[var(--text-primary)] !bg-[var(--text-primary)] !text-[var(--bg-card)]")}>{p}</button>
          </span>
        ))}
        <button type="button" className={btn} disabled={page >= pages} onClick={() => onGo(page + 1)} aria-label="Keyingi"><ChevronRight className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

export const relTime = (v?: string | null) => {
  if (!v) return "—";
  const m = (Date.now() - new Date(v).getTime()) / 6e4;
  return m < 60 ? `${Math.max(1, Math.round(m))} daqiqa oldin` : m < 1440 ? `${Math.round(m / 60)} soat oldin` : m < 2880 ? "kecha" : m < 43200 ? `${Math.round(m / 1440)} kun oldin` : new Date(v).toLocaleDateString("ru-RU");
};
export const fmtDT = (v?: string | null) => (v ? new Date(v).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");
