import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

// Dizayn: asosiy amal — to'q (ink) tugma; teal (brand) faqat urg'u kerak bo'lgan joyda.
type ButtonVariant = "primary" | "brand" | "secondary" | "ghost" | "danger" | "success" | "warning";
type ButtonSize = "sm" | "md" | "lg" | "icon";

const variants: Record<ButtonVariant, string> = {
  primary: "border border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-card)] hover:opacity-90",
  brand: "border border-[var(--brand)] bg-[var(--brand)] text-white hover:opacity-90",
  secondary: "border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--border-hover)] hover:bg-[var(--bg-soft)]",
  ghost: "border border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]",
  danger: "border border-transparent bg-[var(--danger-soft)] text-[var(--danger-strong)] hover:border-[var(--danger)]",
  success: "border border-[var(--success)] bg-[var(--success)] text-white hover:opacity-90",
  warning: "border border-transparent bg-[var(--warning-soft)] text-[var(--warning-strong)] hover:border-[var(--warning)]",
};

const sizes: Record<ButtonSize, string> = {
  sm: "min-h-9 rounded-[10px] px-3 text-[13px]",
  md: "min-h-[42px] rounded-[var(--radius-control)] px-4 text-[13.5px]",
  lg: "min-h-12 rounded-[var(--radius-control)] px-5 text-sm",
  icon: "h-10 w-10 rounded-[var(--radius-control)] p-0",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  loadingLabel?: string;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", loading = false, loadingLabel, disabled, children, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 font-semibold transition-[background-color,border-color,opacity,color] duration-150",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-primary)]",
        "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
      {loading && loadingLabel ? loadingLabel : children}
    </button>
  ),
);
Button.displayName = "Button";
