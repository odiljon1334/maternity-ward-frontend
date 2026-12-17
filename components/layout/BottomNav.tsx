"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  LayoutDashboard, Users, ClipboardList, CalendarDays, DollarSign, Eye, ScanFace,
  Inbox, LayoutGrid, Check, LogOut, Bell,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import { useT, type PlainKey, t } from "@/lib/i18n";
import { useEmployeeToday, type TodayState } from "@/hooks/useEmployeeToday";

// Rolga qarab ko'rsatiladigan bottom nav itemlari
const NAV_ITEMS_DEFAULT = [
  { href: "/dashboard",            get label() { return t("m.f1.1"); },     icon: LayoutDashboard },
  { href: "/dashboard/employees",  get label() { return t("m.f1.2"); }, icon: Users },
  { href: "/dashboard/attendance", get label() { return t("m.f1.3"); },  icon: ClipboardList },
  { href: "/dashboard/schedules",  get label() { return t("m.f1.4"); },   icon: CalendarDays },
  { href: "/dashboard/payroll",    get label() { return t("m.f1.5"); },    icon: DollarSign },
];

const NAV_ITEMS_MINISTRY = [
  { href: "/dashboard/ministry", get label() { return t("m.f1.6"); },     icon: Eye },
  { href: "/dashboard/cameras",  get label() { return t("m.f1.7"); }, icon: Eye },
  { href: "/dashboard/notifications", get label() { return t("m.nav.notifications"); }, icon: Bell },
];

export function BottomNav() {
  const pathname = usePathname();
  const { user } = useAuthStore();

  if (user?.role === "EMPLOYEE") return <EmployeeBottomNav pathname={pathname} />;

  const items = user?.role === "MINISTRY" ? NAV_ITEMS_MINISTRY : NAV_ITEMS_DEFAULT;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-[var(--border)] bg-[var(--bg-card)] pb-[env(safe-area-inset-bottom)] sm:hidden">
      {items.map(({ href, label, icon: Icon }) => {
        const active = href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium transition-colors",
              active ? "text-[var(--brand-strong)]" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
            )}
          >
            <Icon className={cn("h-5 w-5 transition-transform", active && "scale-110")} />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

// ─── Xodim: Davomat · Grafik · [Check-in] · So'rovlar · Ko'proq (mobil ilova TabBar) ──

const CHECKIN_HREF = "/dashboard/my-checkin";

/** "Ko'proq" ekranidan ochiladigan sahifalar — ular ochiqligida "Ko'proq" faol */
const MORE_PATHS = ["/dashboard/more", "/dashboard/my-payroll", "/dashboard/my-compensation", "/dashboard/labor-law",
  "/dashboard/profile", "/dashboard/my-telegram", "/dashboard/permissions", "/dashboard/qollanma"];

/** Markaziy tugma ko'rinishi bugungi holatga qarab */
const FAB: Record<TodayState, { bg: string; shadow: string; text: string; icon: string; label: PlainKey }> = {
  in:   { bg: "var(--brand)",          shadow: "oklch(55% .085 200 / .55)", text: "var(--brand-strong)",   icon: "#ffffff", label: "nav.checkIn" },
  out:  { bg: "oklch(58% .14 45)",     shadow: "oklch(58% .14 45 / .5)",    text: "var(--ci-orange-text)", icon: "#ffffff", label: "nav.checkOut" },
  done: { bg: "oklch(52% .09 165)",    shadow: "oklch(52% .09 165 / .45)",  text: "var(--success-strong)", icon: "#ffffff", label: "nav.done" },
  off:  { bg: "var(--border)",         shadow: "transparent",               text: "var(--text-muted)",     icon: "var(--text-muted)", label: "nav.dayOff" },
};

function TabLink({ href, label, icon, active }: { href: string; label: string; icon: ReactNode; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex w-[62px] flex-col items-center gap-[5px] text-[11px] font-bold transition-colors",
        active ? "text-[var(--ci-indigo-text)]" : "text-[var(--ci-faint)]",
      )}
    >
      {icon}
      {label}
    </Link>
  );
}

function EmployeeBottomNav({ pathname }: { pathname: string }) {
  const t = useT();
  const { state } = useEmployeeToday();
  const fab = FAB[state];
  const fabLabel = t(fab.label);
  const on = (href: string) => pathname.startsWith(href);
  const iconCls = "h-[23px] w-[23px]";
  return (
    <div className="ci sm:hidden">
      <nav
        aria-label={t("w.menu")}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--ci-border)] bg-[color-mix(in_oklch,var(--ci-card)_92%,transparent)] pb-[env(safe-area-inset-bottom)] backdrop-blur-[14px]"
      >
        <div className="flex h-[68px] items-end justify-around px-2 pb-2.5">
          <TabLink href="/dashboard/my-attendance" label={t("nav.attendance")} active={on("/dashboard/my-attendance")} icon={<ClipboardList className={iconCls} />} />
          <TabLink href="/dashboard/my-schedule" label={t("nav.schedule")} active={on("/dashboard/my-schedule")} icon={<CalendarDays className={iconCls} />} />

          {/* Markaziy check-in tugmasi — bar ustidan ko'tarilgan */}
          <Link href={CHECKIN_HREF} aria-label={t("nav.checkInA11y", { label: fabLabel })} className="flex w-[88px] flex-col items-center gap-1.5 self-end">
            <span
              className="-mt-[30px] flex h-[60px] w-[60px] items-center justify-center rounded-[20px] transition active:scale-95"
              style={{ background: fab.bg, color: fab.icon, boxShadow: `0 10px 24px -8px ${fab.shadow}` }}
            >
              {state === "done" ? <Check className="h-[30px] w-[30px]" strokeWidth={3} />
                : state === "out" ? <LogOut className="h-[26px] w-[26px]" strokeWidth={2.4} />
                : <ScanFace className="h-7 w-7" strokeWidth={2.2} />}
            </span>
            <span className="text-[11px] font-bold" style={{ color: fab.text }}>{fabLabel}</span>
          </Link>

          <TabLink href="/dashboard/my-leaves" label={t("nav.requests")} active={on("/dashboard/my-leaves")} icon={<Inbox className={iconCls} />} />
          <TabLink href="/dashboard/more" label={t("nav.more")} active={MORE_PATHS.some(on)} icon={<LayoutGrid className={iconCls} />} />
        </div>
      </nav>
    </div>
  );
}
