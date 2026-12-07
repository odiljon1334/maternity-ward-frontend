import * as React from "react";
import { cn } from "@/lib/utils";

// Holat belgisi (dizayndagi .pill): matn har doim rang bilan birga — faqat rangga tayanmaydi.
export type PillTone = "neutral" | "success" | "warning" | "danger" | "brand" | "accent";

const tones: Record<PillTone, string> = {
  neutral: "bg-[var(--bg-soft)] text-[var(--text-muted)]",
  success: "bg-[var(--success-soft)] text-[var(--success-strong)]",
  warning: "bg-[var(--warning-soft)] text-[var(--warning-strong)]",
  danger: "bg-[var(--danger-soft)] text-[var(--danger-strong)]",
  brand: "bg-[var(--brand-soft)] text-[var(--brand-strong)]",
  accent: "bg-[var(--accent-soft)] text-[var(--accent-strong)]",
};

type PillProps = React.HTMLAttributes<HTMLSpanElement> & {
  tone?: PillTone;
  icon?: React.ElementType;
};

export function Pill({ tone = "neutral", icon: Icon, className, children, ...props }: PillProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold tabular-nums",
        tones[tone],
        className,
      )}
      {...props}
    >
      {Icon ? <Icon className="h-3.5 w-3.5" aria-hidden /> : null}
      {children}
    </span>
  );
}
