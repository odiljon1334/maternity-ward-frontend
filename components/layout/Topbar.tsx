/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @next/next/no-img-element */
"use client";
import { useTheme } from "next-themes";
import { Sun, Moon, Bell, BellOff, Building2, X, Menu, ArrowRight, ChevronDown, LogOut, Settings, UserCircle } from "lucide-react";
import { useAuthStore } from "@/stores/auth";
import { getAvatarColor, getInitials, isSuperLike, cn } from "@/lib/utils";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { telegramApi, notificationsApi, authApi } from "@/lib/api";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useRef, useEffect, useCallback } from "react";
import { useMobileMenu } from "@/contexts/mobile-menu";
import { t, useT } from "@/lib/i18n";
import { LangMenu } from "@/components/layout/LangMenu";
import { notifKind, notifTime, TONE_CLS } from "@/lib/notification-kinds";
import { Clock } from "@/components/layout/Clock";
import { meView } from "@/lib/me";

interface TopbarProps {
  title: string;
  subtitle?: string;
  /** Soat (dizayn: Dashboard, Xodimlar, Grafik, Xodim profili) */
  clock?: boolean;
  /** Mavzu tugmasidan oldingi qo'shimcha chip (masalan ob-havo) */
  chip?: React.ReactNode;
}

function NotificationDropdown({ onClose }: { onClose: () => void }) {
  useT();
  const qc = useQueryClient();
  const router = useRouter();

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ["notifications", "dropdown"],
    queryFn: () => notificationsApi.list({ limit: 8 }),
    refetchInterval: 30_000,
  });
  const inv = () => { qc.invalidateQueries({ queryKey: ["notifications"] }); qc.invalidateQueries({ queryKey: ["notif-count"] }); };
  const markReadMut = useMutation({ mutationFn: (id: string) => notificationsApi.markRead(id), onSuccess: inv });
  const markAllMut = useMutation({ mutationFn: () => notificationsApi.markAllRead(), onSuccess: inv });

  const list = notifications as any[];
  const unread = list.filter((n) => !n.isRead).length;
  const go = (n: any) => {
    if (!n.isRead) markReadMut.mutate(n.id);
    onClose();
    router.push(notifKind(n).url ?? "/dashboard/notifications");
  };

  return (
    <div role="menu" className="tb-pop fixed left-3 right-3 top-[4.25rem] z-50 overflow-hidden rounded-[18px] border border-[var(--border)] bg-[var(--bg-card)] shadow-dialog sm:absolute sm:left-auto sm:right-0 sm:top-[calc(100%+10px)] sm:w-[380px]">
      <header className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3.5">
        <b className="text-sm font-semibold">{t("notif.title")}</b>
        {unread > 0 && (
          <button type="button" onClick={() => markAllMut.mutate()} disabled={markAllMut.isPending} className="text-xs font-semibold text-[var(--brand-strong)] hover:underline">
            {t("w.nt.readAll")}
          </button>
        )}
      </header>
      <div className="max-h-[min(420px,60vh)] overflow-y-auto">
        {isLoading ? (
          <div className="flex flex-col gap-2 p-3">{[0, 1, 2].map((i) => <div key={i} className="h-11 animate-pulse rounded-xl bg-[var(--bg-soft)]" />)}</div>
        ) : list.length === 0 ? (
          <div className="px-4 py-10 text-center text-[13px] text-[var(--text-muted)]"><BellOff className="mx-auto mb-2 h-6 w-6 opacity-60" />{t("notif.empty")}</div>
        ) : list.map((n) => {
          const k = notifKind(n), I = k.icon;
          return (
            <button key={n.id} type="button" role="menuitem" onClick={() => go(n)}
              className="grid w-full grid-cols-[34px_minmax(0,1fr)_auto] items-start gap-2.5 px-4 py-[11px] text-left hover:bg-[var(--bg-soft)]">
              <span className={cn("grid h-[34px] w-[34px] place-items-center rounded-[11px]", TONE_CLS[k.tone])}><I className="h-[17px] w-[17px]" /></span>
              <span className="min-w-0">
                <b className="block truncate text-[13px] font-semibold">{n.title}{!n.isRead && <i className="ml-1.5 inline-block h-[7px] w-[7px] rounded-full bg-[var(--brand)] align-[1px]" />}</b>
                <small className="block truncate text-xs text-[var(--text-muted)]">{n.message}</small>
              </span>
              <time className="whitespace-nowrap text-[11px] tabular-nums text-[var(--text-muted)]">{notifTime(n.createdAt)}</time>
            </button>
          );
        })}
      </div>
      <footer className="border-t border-[var(--border)]">
        <Link href="/dashboard/notifications" onClick={onClose} className="flex items-center justify-center gap-1.5 p-3 text-[13px] font-semibold text-[var(--brand-strong)] hover:bg-[var(--bg-soft)]">{t("m.f13.1")}<ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </footer>
    </div>
  );
}

// Tashqariga bosilganda yoki Esc bosilganda yopish
function useDismiss(open: boolean, ref: React.RefObject<HTMLElement>, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open, ref, close]);
}

export function Topbar({ title, subtitle, clock, chip }: TopbarProps) {
  useT();
  const { theme, setTheme } = useTheme();
  const { user, selectedHospital, setSelectedHospital, logout } = useAuthStore();
  const { toggle: toggleMenu } = useMobileMenu();
  const router = useRouter();
  const pathname = usePathname();
  const [notifOpen, setNotifOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);
  const closeBell = useCallback(() => setNotifOpen(false), []);
  const closeUser = useCallback(() => setUserOpen(false), []);
  useDismiss(notifOpen, bellRef, closeBell);
  useDismiss(userOpen, userRef, closeUser);
  const qc = useQueryClient();

  const isSuperAdmin = isSuperLike(user?.role);
  const isDirector = user?.role === "DIRECTOR";

  // Service Worker push kelganda (PUSH_RECEIVED) badge/ro'yxatni darhol yangilash —
  // 30 soniyalik pollingni kutmasdan
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const handler = (event: MessageEvent) => {
      if (event.data?.type === "PUSH_RECEIVED") {
        qc.invalidateQueries({ queryKey: ["notif-count"] });
        qc.invalidateQueries({ queryKey: ["notifications"] });
      }
    };
    navigator.serviceWorker.addEventListener("message", handler);
    return () => navigator.serviceWorker.removeEventListener("message", handler);
  }, [qc]);

  // Xodim profil ma'lumotlarini olish (rasm chiqishi uchun)
  const { data: profile } = useQuery({
    queryKey: ["auth-profile"],
    queryFn: () => authApi.profile(),
  });

  const { name: fullName, photo: userPhoto, roleLabel: roleName } = meView(profile, user?.username, user?.role);

  const { data: tgStatus } = useQuery({
    queryKey: ["telegram-status"],
    queryFn: () => telegramApi.status(),
    enabled: isDirector,
    staleTime: 60_000,
  });

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ["notif-count"],
    queryFn: () => notificationsApi.unreadCount(),
    enabled: !!user,
    refetchInterval: 30_000,
    staleTime: 15_000,
  });

  return (
    <div>
      {/* SUPER_ADMIN: selected hospital banner */}
      {isSuperAdmin && selectedHospital && (
        <div role="status" className="flex flex-wrap items-center gap-x-2 gap-y-1 px-4 lg:px-6 py-2 bg-[var(--brand-soft)] border-b border-[var(--border)] text-[13px] text-[var(--brand-strong)]">
          <Building2 className="w-4 h-4 flex-shrink-0" aria-hidden />
          <span className="font-bold uppercase tracking-[.02em]">{selectedHospital.name}</span>
          <span className="font-mono text-xs opacity-75">({selectedHospital.code})</span>
          <span className="opacity-80 hidden sm:inline">{t("m.f13.2")}</span>
          <div className="flex items-center gap-3 ml-auto">
            <Link
              href="/dashboard/hospitals"
              className="font-semibold underline underline-offset-[3px] hover:opacity-80"
            >{t("m.f13.3")}</Link>
            <button
              onClick={() => setSelectedHospital(null)}
              aria-label={t("m.f13.4")}
              className="grid h-7 w-7 place-items-center rounded-lg hover:bg-[var(--bg-card)]/60 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-30 flex flex-wrap items-center gap-x-3 gap-y-2 justify-between px-4 sm:flex-nowrap lg:px-6 py-3 lg:py-3.5 border-b border-[var(--border)] bg-[var(--bg-card)]/90 backdrop-blur-md">
        {/* Telefonda sarlavha tugmalar ostida, o'z qatorida: yonma-yon turganda unga ~60px qolib, kesilar edi */}
        <div className="contents sm:flex sm:items-center sm:gap-3 sm:min-w-0">
          {/* Hamburger — mobile only */}
          <button
            onClick={toggleMenu}
            className="lg:hidden grid h-10 w-10 flex-shrink-0 place-items-center rounded-[var(--radius-control)] bg-[var(--bg-card)] border border-[var(--border)] text-[var(--text-primary)] hover:bg-[var(--bg-soft)] transition-colors cursor-pointer"
            aria-label={t("w.tb.openMenu")}
          >
            <Menu className="w-4 h-4" />
          </button>
          <div className="order-last w-full min-w-0 sm:order-none sm:w-auto">
            <h1 className="text-lg lg:text-[19px] font-semibold text-[var(--text-primary)] break-words sm:truncate tracking-tight">{title}</h1>
            {subtitle && <p className="hidden sm:block text-[12.5px] text-[var(--text-muted)] truncate mt-0.5">{subtitle}</p>}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* TG status — only DIRECTOR */}
          {isDirector && tgStatus !== undefined && (
            <div
              title={tgStatus.active ? t("m.f13.5", { count: tgStatus.count }) : t("m.f13.6")}
              className={cn(
                "hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold",
                tgStatus.active
                  ? "bg-[var(--success-soft)] text-[var(--success-strong)]"
                  : "bg-[var(--bg-soft)] text-[var(--text-muted)]"
              )}
            >
              <span className={cn("w-2 h-2 rounded-full", tgStatus.active ? "bg-[var(--success)] motion-safe:animate-pulse" : "bg-[var(--border-strong)]")} />
              TG {tgStatus.active ? t("m.f13.7") : t("m.f13.8")}
            </div>
          )}

          {chip}
          {clock && <Clock />}

          {/* Til — /panel (superadmin) faqat o'zbekcha */}
          {!pathname?.startsWith("/panel") && <LangMenu />}

          {/* Theme toggle */}
          <button
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="grid h-10 w-10 place-items-center rounded-[var(--radius-control)] bg-[var(--bg-card)] border border-[var(--border)] text-[var(--text-primary)] hover:bg-[var(--bg-soft)] transition-colors cursor-pointer"
            title={t("w.tb.theme")}
            aria-label={t("w.tb.theme")}
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Notification Bell — barcha rollar uchun */}
          {user && (
            <div className="relative" ref={bellRef}>
              <button
                onClick={() => { setNotifOpen((v) => !v); setUserOpen(false); }}
                className="relative grid h-10 w-10 place-items-center rounded-[var(--radius-control)] bg-[var(--bg-card)] border border-[var(--border)] text-[var(--text-primary)] hover:bg-[var(--bg-soft)] transition-colors cursor-pointer"
                title={t("notif.title")}
                aria-label={t("notif.title")}
                aria-expanded={notifOpen}
                aria-haspopup="menu"
              >
                <Bell className="w-4 h-4" />
                {(unreadCount as number) > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-[var(--danger)] text-white text-[10px] font-bold leading-none tabular-nums ring-2 ring-[var(--bg-card)]">
                    {(unreadCount as number) > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && <NotificationDropdown onClose={closeBell} />}
            </div>
          )}

          {/* Foydalanuvchi menyusi: profil, sozlamalar, chiqish */}
          {user && (
            <div className="relative pl-3 border-l border-[var(--border)]" ref={userRef}>
              <button type="button" onClick={() => { setUserOpen((v) => !v); setNotifOpen(false); }} aria-haspopup="menu" aria-expanded={userOpen}
                className="flex items-center gap-2.5 rounded-[12px] p-1 pr-1.5 hover:bg-[var(--bg-soft)] transition-colors cursor-pointer">
                <span className="text-right hidden sm:block">
                  <span className="block text-[13px] font-semibold text-[var(--text-primary)] leading-none">{fullName}</span>
                  <span className="block text-[11.5px] text-[var(--text-muted)] mt-1">{roleName}</span>
                </span>
                <span className="relative w-9 h-9 rounded-full overflow-hidden flex items-center justify-center flex-shrink-0">
                  {userPhoto ? (
                    <img src={userPhoto} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span className={cn("w-full h-full flex items-center justify-center text-xs font-bold text-white", getAvatarColor(user.username))}>
                      {getInitials(fullName || user.username)}
                    </span>
                  )}
                </span>
                <ChevronDown className={cn("hidden sm:block h-4 w-4 text-[var(--text-muted)] transition-transform duration-200", userOpen && "rotate-180")} />
              </button>
              {userOpen && (
                <div role="menu" className="tb-pop absolute right-0 top-[calc(100%+10px)] z-50 w-[240px] overflow-hidden rounded-[16px] border border-[var(--border)] bg-[var(--bg-card)] p-1.5 shadow-dialog">
                  <div className="border-b border-[var(--border)] px-2.5 pb-2.5 pt-1.5">
                    <b className="block truncate text-[13.5px] font-semibold">{fullName}</b>
                    <span className="block truncate text-xs text-[var(--text-muted)]">@{user.username} · {roleName}</span>
                  </div>
                  <div className="py-1">
                    <Link href={user.role === "EMPLOYEE" ? "/dashboard/profile" : "/dashboard/settings?tab=account"} role="menuitem" onClick={closeUser} className="flex h-9 items-center gap-2.5 rounded-[10px] px-2.5 text-[13px] font-medium hover:bg-[var(--bg-soft)]">
                      <UserCircle className="h-4 w-4 text-[var(--text-muted)]" />{t("w.tb.myAccount")}
                    </Link>
                    {user.role !== "EMPLOYEE" && (
                      <Link href="/dashboard/settings" role="menuitem" onClick={closeUser} className="flex h-9 items-center gap-2.5 rounded-[10px] px-2.5 text-[13px] font-medium hover:bg-[var(--bg-soft)]">
                        <Settings className="h-4 w-4 text-[var(--text-muted)]" />{t("common.settings")}
                      </Link>
                    )}
                  </div>
                  <button type="button" role="menuitem" onClick={() => { closeUser(); logout(); router.push("/login"); }}
                    className="flex h-9 w-full items-center gap-2.5 rounded-[10px] border-t border-[var(--border)] px-2.5 text-[13px] font-semibold text-[var(--danger-strong)] hover:bg-[var(--danger-soft)]">
                    <LogOut className="h-4 w-4" />{t("more.signOut")}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </header>
    </div>
  );
}
