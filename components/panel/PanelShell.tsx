"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { ArrowLeftRight, LogOut, Menu, Moon, Sun, X } from "lucide-react";
import { PANEL_NAV } from "./panel-nav";
import { useAuthStore } from "@/stores/auth";
import { paymentsApi, trialLeadsApi } from "@/lib/api";
import { cn, getInitials } from "@/lib/utils";
import { EmailVerificationReminder } from "@/components/dashboard/EmailVerificationReminder";

function Clock() {
  const [t, setT] = useState("");
  useEffect(() => {
    const tick = () => setT(new Date().toTimeString().slice(0, 8));
    tick();
    const i = setInterval(tick, 1000);
    return () => clearInterval(i);
  }, []);
  return <span className="hidden rounded-[12px] bg-[var(--bg-soft)] px-3 py-[9px] text-[13px] font-semibold tabular-nums text-[var(--text-muted)] md:inline">{t}</span>;
}

// Platforma paneli: qorong'i sidebar platforma darajasini tashkilot panelidan ajratadi (dizayn .pnl)
export function PanelShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  const leadsQ = useQuery({ queryKey: ["trial-leads-stats"], queryFn: () => trialLeadsApi.stats(), staleTime: 60_000 });
  const statsQ = useQuery({ queryKey: ["panel-platform-stats", 8], queryFn: () => paymentsApi.platformStats(8), staleTime: 60_000 });
  const badges = {
    leads: Number(leadsQ.data?.byStatus?.NEW ?? 0),
    overdue: Number(statsQ.data?.paymentStatusCounts?.OVERDUE ?? 0),
  };

  const item = [...PANEL_NAV].sort((a, b) => b.href.length - a.href.length).find((n) => pathname === n.href || pathname.startsWith(`${n.href}/`));
  const name: string = user?.employee?.fullName ?? user?.username ?? "Superadmin";

  const nav = (
    <>
      <div className="flex items-center gap-2.5 px-2.5 pb-1.5 text-[17px] font-bold text-white">
        <span className="grid h-[34px] w-[34px] place-items-center rounded-[11px] bg-[var(--brand)] text-sm font-bold">S+</span>
        <div className="leading-tight">StaffPlusPRO<small className="block text-[10.5px] font-semibold uppercase tracking-[.08em] text-[oklch(78%_.07_200)]">Platforma</small></div>
      </div>
      <p className="px-2.5 pb-[18px] text-[11.5px] text-[oklch(66%_.012_240)]">Superadmin boshqaruv paneli</p>
      <nav aria-label="Panel bo‘limlari" className="flex flex-col gap-0.5 overflow-y-auto">
        {PANEL_NAV.filter((n) => !n.hidden).map((n) => {
          const on = n === item || (!!item?.hidden && item.label === n.label);
          const b = n.badge ? badges[n.badge] : 0;
          return (
            <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined}
              className={cn("flex items-center gap-3 rounded-[12px] px-3 py-2.5 text-sm font-medium transition-colors",
                on ? "bg-[oklch(55%_.085_200/.2)] font-semibold text-[oklch(88%_.06_200)]" : "text-[oklch(76%_.01_240)] hover:bg-white/[.06] hover:text-white")}>
              <n.icon className="h-[18px] w-[18px]" />{n.label}
              {b > 0 && <span className={cn("ml-auto rounded-full px-2 py-px text-[11px] font-bold tabular-nums text-white", n.badge === "overdue" ? "bg-[oklch(66%_.11_25)]" : "bg-white/[.08]")}>{b}</span>}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto flex flex-col gap-2 border-t border-white/[.08] pt-3.5">
        <Link href="/dashboard" className="flex items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-[13px] font-medium text-[oklch(76%_.01_240)] hover:bg-white/[.06] hover:text-white">
          <ArrowLeftRight className="h-[18px] w-[18px]" />Tashkilot paneliga o‘tish
        </Link>
        <span className="px-3 text-[11px] text-[oklch(58%_.012_240)]">clinicuk24.com</span>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] font-ui lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen flex-col gap-0.5 bg-[oklch(20%_.018_245)] px-3.5 py-[22px] lg:flex">{nav}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Menyuni yopish" onClick={() => setOpen(false)} className="absolute inset-0 bg-black/50" />
          <aside className="relative flex h-full w-[270px] flex-col gap-0.5 bg-[oklch(20%_.018_245)] px-3.5 py-[22px] shadow-2xl animate-[slide-in-left_.25s_ease-out]">
            <button type="button" onClick={() => setOpen(false)} aria-label="Yopish" className="absolute right-3 top-4 grid h-9 w-9 place-items-center rounded-[10px] text-white/70 hover:bg-white/10"><X className="h-4 w-4" /></button>
            {nav}
          </aside>
        </div>
      )}
      <div className="min-w-0">
        <EmailVerificationReminder />
        <header className="flex items-center justify-between gap-4 border-b border-[var(--border)] bg-[var(--bg-card)] px-4 py-[18px] lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={() => setOpen(true)} aria-label="Menyuni ochish" className="grid h-10 w-10 place-items-center rounded-[12px] bg-[var(--bg-soft)] lg:hidden"><Menu className="h-5 w-5" /></button>
            <div className="min-w-0">
              <span className="mb-0.5 block text-[10.5px] font-bold uppercase tracking-[.09em] text-[var(--brand-strong)]">Platforma boshqaruvi</span>
              <h1 className="truncate text-[19px] font-semibold">{item?.title ?? item?.label ?? "Boshqaruv paneli"}</h1>
              {item?.sub && <p className="mt-0.5 truncate text-[12.5px] text-[var(--text-muted)]">{item.sub}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <Clock />
            <button type="button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label="Kun / tun rejimi"
              className="grid h-10 w-10 place-items-center rounded-[12px] bg-[var(--bg-soft)] text-[var(--text-muted)] hover:text-[var(--text-primary)]">
              {theme === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
            </button>
            <div className="flex items-center gap-2.5 text-[13px]">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--text-primary)] text-xs font-semibold text-[var(--bg-card)]">{getInitials(name)}</span>
              <div className="hidden leading-tight sm:block"><b className="block font-semibold">{name}</b><span className="text-[var(--text-muted)]">Super Admin</span></div>
            </div>
            <button type="button" aria-label="Chiqish" title="Chiqish" onClick={() => { logout(); router.replace("/login"); }}
              className="grid h-10 w-10 place-items-center rounded-[12px] text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger-strong)]">
              <LogOut className="h-[18px] w-[18px]" />
            </button>
          </div>
        </header>
        <main className="mx-auto flex max-w-[1600px] flex-col gap-[18px] px-4 pb-10 pt-[26px] lg:px-8">{children}</main>
      </div>
    </div>
  );
}
