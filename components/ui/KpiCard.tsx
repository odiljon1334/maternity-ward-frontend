import * as React from "react";
import { cn } from "@/lib/utils";

// Dizayndagi ko'rsatkich kartasi (.card.k): chapda rangli ikonka, o'ngda nom va qiymat.
// onClick berilsa — filtr tugmasi (aria-pressed bilan), aks holda oddiy blok.
export type KpiTone = "brand" | "success" | "warning" | "danger" | "accent" | "neutral";

const iconTones: Record<KpiTone, string> = {
  brand: "bg-[var(--brand-soft)] text-[var(--brand-strong)]",
  success: "bg-[var(--success-soft)] text-[var(--success-strong)]",
  warning: "bg-[var(--warning-soft)] text-[var(--warning-strong)]",
  danger: "bg-[var(--danger-soft)] text-[var(--danger-strong)]",
  accent: "bg-[var(--accent-soft)] text-[var(--accent-strong)]",
  neutral: "bg-[var(--bg-soft)] text-[var(--text-muted)]",
};

type KpiCardProps = {
  label: React.ReactNode;
  value: React.ReactNode;
  icon?: React.ElementType;
  tone?: KpiTone;
  hint?: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
  className?: string;
};

export function KpiCard({ label, value, icon: Icon, tone = "brand", hint, active, onClick, className }: KpiCardProps) {
  const body = (
    <>
      {Icon ? (
        <span className={cn("grid h-[42px] w-[42px] shrink-0 place-items-center rounded-[13px]", iconTones[tone])}>
          <Icon className="h-5 w-5" aria-hidden />
        </span>
      ) : null}
      <span className="min-w-0 text-left">
        <span className="block text-[12.5px] text-[var(--text-muted)]">{label}</span>
        <span className="mt-0.5 block text-2xl font-semibold leading-tight tracking-tight tabular-nums text-[var(--text-primary)]">{value}</span>
        {hint ? <span className="mt-1 block text-xs text-[var(--text-muted)]">{hint}</span> : null}
      </span>
    </>
  );
  const base = cn(
    "card flex items-center gap-3.5 p-[18px]",
    active && "border-[var(--brand)] ring-2 ring-[var(--brand-soft)]",
    className,
  );
  if (!onClick) return <div className={base}>{body}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={!!active}
      className={cn(base, "w-full hover:border-[var(--border-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]")}
    >
      {body}
    </button>
  );
}
