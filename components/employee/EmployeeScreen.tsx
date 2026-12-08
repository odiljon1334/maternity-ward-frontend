/* eslint-disable @next/next/no-img-element */
"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { Bell, ChevronLeft } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { authApi, notificationsApi } from "@/lib/api";
import { Topbar } from "@/components/layout/Topbar";
import { meView } from "@/lib/me";
import { useAuthStore } from "@/stores/auth";
import { cn, getInitials } from "@/lib/utils";
import { useT } from "@/lib/i18n";

const greetKey = (h = new Date().getHours()) =>
  h >= 5 && h < 11 ? "greeting.morning" : h >= 11 && h < 17 ? "greeting.day" : h >= 17 && h < 22 ? "greeting.evening" : "greeting.night";

/**
 * Xodim kabineti qobig'i (dizayn spp-emp: .ea / .eh / .mth).
 * Mobil: salomlashish + bildirishnoma + avatar, ostida sahifa sarlavhasi va amal.
 * Kompyuter: odatiy Topbar, sarlavha qatoridan faqat amal (masalan oy tanlash) qoladi.
 */
export function EmployeeScreen({
  title,
  subtitle,
  backHref,
  action,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  /** "Ko'proq" menyusidan ochiladigan sahifalarda orqaga qaytish */
  backHref?: string;
  /** Sarlavha yonidagi amal (oy tanlash, "Yangi so'rov" va h.k.) */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const t = useT();
  const user = useAuthStore((s) => s.user);
  const { data: unread = 0 } = useQuery({
    queryKey: ["notif-count"],
    queryFn: () => notificationsApi.unreadCount(),
    refetchInterval: 30_000,
    staleTime: 15_000,
  });
  const { data: profile } = useQuery({ queryKey: ["auth-profile"], queryFn: () => authApi.profile() });
  const me = meView(profile, user?.username, user?.role);
  const first = me.name.split(" ").filter(Boolean)[1] ?? me.name.split(" ")[0];
  const n = unread as number;

  return (
    <div className="ci ci-screen min-h-full bg-[var(--ci-bg)] text-[var(--ci-ink)] sm:bg-transparent sm:text-[var(--text-primary)]">
      <div className="hidden sm:block">
        <Topbar title={title} subtitle={subtitle} />
      </div>

      <div className={cn("mx-auto flex w-full max-w-[440px] flex-col gap-3.5 px-4 pb-6 sm:max-w-3xl sm:px-6 sm:pt-6", className)}>
        <header className="flex items-center gap-3 pb-1 pt-[18px] sm:hidden">
          {backHref && (
            <Link href={backHref} aria-label={t("common.back")} className="grid h-[42px] w-[42px] flex-none place-items-center rounded-[14px] border border-[var(--border)] bg-[var(--bg-card)]">
              <ChevronLeft className="h-5 w-5" />
            </Link>
          )}
          <div className="min-w-0 flex-1">
            <small className="block text-[12.5px] text-[var(--text-muted)]">{t(greetKey())},</small>
            <b className="block truncate text-[19px] font-semibold tracking-[-.01em]">{first}</b>
          </div>
          <Link href="/dashboard/notifications" aria-label={n ? t("notif.a11y", { n }) : t("notif.a11yNone")}
            className="relative grid h-[42px] w-[42px] flex-none place-items-center rounded-[14px] border border-[var(--border)] bg-[var(--bg-card)]">
            <Bell className="h-[19px] w-[19px]" />
            {n > 0 && <em className="absolute -right-1 -top-1 min-w-[18px] rounded-full bg-[var(--danger)] px-[5px] text-center text-[10.5px] font-bold not-italic leading-[18px] text-white shadow-[0_0_0_2px_var(--ci-bg)]">{n > 99 ? "99+" : n}</em>}
          </Link>
          <Link href="/dashboard/profile" aria-label={t("more.profile")} className="grid h-[42px] w-[42px] flex-none place-items-center overflow-hidden rounded-[14px] bg-[var(--brand)] text-sm font-bold text-white">
            {me.photo ? <img src={me.photo} alt="" className="h-full w-full object-cover" /> : getInitials(me.name)}
          </Link>
        </header>

        <div className={cn("oc-row flex items-center gap-2", !action && "sm:hidden")}>
          <h1 className="min-w-0 flex-1 text-[21px] font-semibold tracking-[-.02em] sm:invisible">
            {title}
            {subtitle && <small className="block text-[12.5px] font-medium tracking-normal text-[var(--text-muted)]">{subtitle}</small>}
          </h1>
          {action}
        </div>

        {children}
      </div>
    </div>
  );
}
