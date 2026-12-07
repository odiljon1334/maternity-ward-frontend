/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @next/next/no-img-element */
"use client";
import { useTheme } from "next-themes";
import { Sun, Moon, Bell, Building2, X, CheckCheck, Menu, CreditCard, Megaphone, AlertTriangle } from "lucide-react";
import { useAuthStore } from "@/stores/auth";
import { getAvatarColor, getInitials, isSuperLike, cn } from "@/lib/utils";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { telegramApi, notificationsApi, authApi, photoUrl } from "@/lib/api";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useRef, useEffect } from "react";
import { useMobileMenu } from "@/contexts/mobile-menu";

interface TopbarProps {
  title: string;
  subtitle?: string;
}

// Dizayn qoidasi: emoji o'rniga bir xil uslubdagi ikonlar
const TYPE_ICONS: Record<string, React.ElementType> = {
  PAYMENT: CreditCard,
  SYSTEM: Megaphone,
  ALERT: AlertTriangle,
};

/** Notification metadata.kind asosida qaysi sahifaga o'tish kerakligini aniqlaydi */
function resolveNotificationUrl(n: any): string | null {
  const kind = n?.metadata?.kind;
  const leaveId = n?.metadata?.leaveId;
  switch (kind) {
    case "leave-new":
      return leaveId ? `/dashboard/leaves?highlight=${leaveId}` : "/dashboard/leaves";
    case "leave-reviewed":
      return leaveId ? `/dashboard/my-leaves?highlight=${leaveId}` : "/dashboard/my-leaves";
    case "payroll":
      return "/dashboard/my-payroll";
    case "checkin-reminder":
    case "checkout-reminder":
      return "/dashboard/my-checkin";
    default:
      return null;
  }
}

function NotificationDropdown({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);

  const { data: notifications = [] } = useQuery({
    queryKey: ["notifications", "dropdown"],
    queryFn: () => notificationsApi.list({ limit: 8 }),
    refetchInterval: 30_000,
  });

  const markReadMut = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["notif-count"] });
    },
  });

  const markAllMut = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["notif-count"] });
    },
  });

  const handleItemClick = (n: any) => {
    if (!n.isRead) markReadMut.mutate(n.id);
    const url = resolveNotificationUrl(n);
    if (url) {
      onClose();
      router.push(url);
    }
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  const list = notifications as any[];
  const unread = list.filter((n) => !n.isRead).length;

  return (
    <div
      ref={ref}
      className="fixed sm:absolute left-4 right-4 sm:left-auto sm:right-0 top-[4.5rem] sm:top-full sm:mt-2 w-auto sm:w-96 rounded-[var(--radius-card)] bg-[var(--bg-card)] border border-[var(--border)] z-50 shadow-dialog overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-[var(--border)]">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-[var(--brand-strong)]" />
          <span className="text-sm font-semibold text-[var(--text-primary)]">Bildirishnomalar</span>
          {unread > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--danger)] text-white tabular-nums">
              {unread}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {unread > 0 && (
            <button
              onClick={() => markAllMut.mutate()}
              className="text-xs font-semibold text-[var(--brand-strong)] hover:underline flex items-center gap-1"
            >
              <CheckCheck className="w-3.5 h-3.5" /> Hammasini o&apos;qish
            </button>
          )}
          <Link
            href="/dashboard/notifications"
            onClick={onClose}
            className="text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
          >
            Barchasi →
          </Link>
        </div>
      </div>

      {/* List */}
      <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border)]">
        {list.length === 0 ? (
          <p className="px-4 py-12 text-center text-xs font-medium text-[var(--text-muted)]">
            Bildirishnomalar yo&apos;q
          </p>
        ) : (
          list.map((n) => (
            <div
              key={n.id}
              onClick={() => handleItemClick(n)}
              className={cn(
                "p-4 cursor-pointer hover:bg-[var(--bg-soft)] transition-colors relative",
                !n.isRead && "bg-[var(--brand-soft)]/50 border-l-[3px] border-l-[var(--brand)]"
              )}
            >
              <div className="flex items-start gap-3">
                {(() => {
                  const TypeIcon = TYPE_ICONS[n.type] || Bell;
                  return (
                    <span className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-[10px] bg-[var(--bg-soft)] text-[var(--text-muted)]">
                      <TypeIcon className="h-4 w-4" aria-hidden />
                    </span>
                  );
                })()}
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-[var(--text-primary)] leading-tight">{n.title}</p>
                  <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">{n.message}</p>
                  <p className="text-[10px] font-semibold text-[var(--text-muted)]/60 mt-1.5">
                    {new Date(n.createdAt).toLocaleString("uz-UZ", {
                      day: "2-digit", month: "2-digit",
                      hour: "2-digit", minute: "2-digit",
                    })}
                  </p>
                </div>
                {!n.isRead && (
                  <span className="w-2 h-2 rounded-full bg-[var(--brand)] flex-shrink-0 mt-1" />
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function Topbar({ title, subtitle }: TopbarProps) {
  const { theme, setTheme } = useTheme();
  const { user, selectedHospital, setSelectedHospital } = useAuthStore();
  const { toggle: toggleMenu } = useMobileMenu();
  const [notifOpen, setNotifOpen] = useState(false);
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

  const emp = (profile as any)?.employee;
  const fullName = emp
    ? `${emp.lastName || ""} ${emp.firstName || ""}`.trim() || user?.username
    : user?.username;
  const roleName = emp?.position?.name || user?.role || "EMPLOYEE";
  const userPhoto = emp?.photoUrl ? photoUrl(emp.photoUrl) : null;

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
          <span className="opacity-80 hidden sm:inline">— shu muassasa ma&apos;lumotlari ko&apos;rsatilmoqda</span>
          <div className="flex items-center gap-3 ml-auto">
            <Link
              href="/dashboard/hospitals"
              className="font-semibold underline underline-offset-[3px] hover:opacity-80"
            >
              O&apos;zgartirish
            </Link>
            <button
              onClick={() => setSelectedHospital(null)}
              aria-label="Muassasa tanlovini bekor qilish"
              className="grid h-7 w-7 place-items-center rounded-lg hover:bg-[var(--bg-card)]/60 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-30 flex items-center gap-3 justify-between px-4 lg:px-6 py-3 lg:py-3.5 border-b border-[var(--border)] bg-[var(--bg-card)]/90 backdrop-blur-md">
        <div className="flex items-center gap-3 min-w-0">
          {/* Hamburger — mobile only */}
          <button
            onClick={toggleMenu}
            className="lg:hidden grid h-10 w-10 flex-shrink-0 place-items-center rounded-[var(--radius-control)] bg-[var(--bg-card)] border border-[var(--border)] text-[var(--text-primary)] hover:bg-[var(--bg-soft)] transition-colors cursor-pointer"
            aria-label="Menyuni ochish"
          >
            <Menu className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-lg lg:text-[19px] font-semibold text-[var(--text-primary)] truncate tracking-tight">{title}</h1>
            {subtitle && <p className="hidden sm:block text-[12.5px] text-[var(--text-muted)] truncate mt-0.5">{subtitle}</p>}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* TG status — only DIRECTOR */}
          {isDirector && tgStatus !== undefined && (
            <div
              title={tgStatus.active ? `Telegram bot ulangan (${tgStatus.count} ta)` : "Telegram bot ulanmagan"}
              className={cn(
                "hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold",
                tgStatus.active
                  ? "bg-[var(--success-soft)] text-[var(--success-strong)]"
                  : "bg-[var(--bg-soft)] text-[var(--text-muted)]"
              )}
            >
              <span className={cn("w-2 h-2 rounded-full", tgStatus.active ? "bg-[var(--success)] motion-safe:animate-pulse" : "bg-[var(--border-strong)]")} />
              TG {tgStatus.active ? "Active" : "Inactive"}
            </div>
          )}

          {/* Theme toggle */}
          <button
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="grid h-10 w-10 place-items-center rounded-[var(--radius-control)] bg-[var(--bg-card)] border border-[var(--border)] text-[var(--text-primary)] hover:bg-[var(--bg-soft)] transition-colors cursor-pointer"
            title="Mavzuni o'zgartirish"
            aria-label="Mavzuni o'zgartirish"
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Notification Bell — barcha rollar uchun */}
          {user && (
            <div className="relative">
              <button
                onClick={() => setNotifOpen((v) => !v)}
                className="relative grid h-10 w-10 place-items-center rounded-[var(--radius-control)] bg-[var(--bg-card)] border border-[var(--border)] text-[var(--text-primary)] hover:bg-[var(--bg-soft)] transition-colors cursor-pointer"
                title="Bildirishnomalar"
                aria-label="Bildirishnomalar"
                aria-expanded={notifOpen}
              >
                <Bell className="w-4 h-4" />
                {(unreadCount as number) > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-[var(--danger)] text-white text-[10px] font-bold leading-none tabular-nums ring-2 ring-[var(--bg-card)]">
                    {(unreadCount as number) > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && <NotificationDropdown onClose={() => setNotifOpen(false)} />}
            </div>
          )}

          {/* Avatar & User Info */}
          {user && (
            <div className="flex items-center gap-3 pl-3 border-l border-[var(--border)]">
              <div className="text-right hidden sm:block">
                <p className="text-[13px] font-semibold text-[var(--text-primary)] leading-none">{fullName}</p>
                <p className="text-[11.5px] text-[var(--text-muted)] mt-1">{roleName}</p>
              </div>

              <div className="relative w-9 h-9 rounded-full overflow-hidden flex items-center justify-center flex-shrink-0">
                {userPhoto ? (
                  <img src={userPhoto} alt={fullName} className="w-full h-full object-cover" />
                ) : (
                  <div className={cn("w-full h-full flex items-center justify-center text-xs font-bold text-white", getAvatarColor(user.username))}>
                    {getInitials(fullName || user.username)}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </header>
    </div>
  );
}
