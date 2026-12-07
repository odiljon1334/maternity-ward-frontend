"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

// Dizayndagi .seg: kulrang fon ichida tanlangan variant oq "chip" bo'lib ko'tariladi.
export type SegmentedOption<T extends string> = {
  value: T;
  label: React.ReactNode;
  count?: number;
  icon?: React.ElementType;
};

type SegmentedProps<T extends string> = {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
};

export function Segmented<T extends string>({ options, value, onChange, ariaLabel, className }: SegmentedProps<T>) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={cn("flex max-w-full gap-1 overflow-x-auto rounded-[var(--radius-control)] bg-[var(--bg-soft)] p-1", className)}>
      {options.map(({ value: v, label, count, icon: Icon }) => {
        const on = v === value;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(v)}
            className={cn(
              "flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[9px] px-3 py-1.5 text-[12.5px] font-semibold transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]",
              on ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-card)]" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
            )}
          >
            {Icon ? <Icon className="h-3.5 w-3.5" aria-hidden /> : null}
            {label}
            {count !== undefined ? (
              <span className="rounded-full bg-[var(--border)] px-1.5 text-[11px] tabular-nums text-[var(--text-primary)]">{count}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
