/* eslint-disable @next/next/no-img-element */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { t, useT, type PlainKey } from "@/lib/i18n";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard, Users, CalendarDays, ClipboardList,
  DollarSign, FileBarChart2, Settings, LogOut,
  PanelLeftClose, PanelLeftOpen, Building2, Bell, ChevronDown,
  CreditCard, UserPlus, Shield, Send, Eye, X, Video,
  ScanFace, UserCircle, Palmtree, BarChart2, Wallet, Bot, Archive, UserCog,
  BookOpen, HandCoins, MapPin, Clock3, ArrowLeftRight, ShieldCheck, Inbox, CirclePlay,
} from "lucide-react";
import { cn, getInitials, getAvatarColor } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import { useMobileMenu } from "@/contexts/mobile-menu";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { authApi, photoUrl } from "@/lib/api";
import { meView } from "@/lib/me";

type NavItem = {
  href:   string;
  label:  string;
  /** Xodim bandlari tarjima kaliti (PWA 3 tilda) */
  k?:     PlainKey;
  icon:   React.ElementType;
  roles:  string[];
  exact?: boolean;
};

type NavGroup = { key: string; title: PlainKey | null; items: NavItem[] };

// Rollar ro'yxati production bilan bir xil — faqat guruhlarga ajratildi (dizayn: spp-grafik.js NAVG).
const STAFF = ["SUPER_ADMIN", "ASSISTANT_ADMIN", "ADMIN", "DIRECTOR", "DEPARTMENT_HEAD"];

const NAV_GROUPS: NavGroup[] = [
  {
    key: "main", title: null, items: [
      { href: "/dashboard/ministry",           label: "Vazirlik Paneli",   icon: Eye,           exact: true,  roles: ["MINISTRY"], k: "m.nav.ministry" },
      { href: "/dashboard/notifications",      label: "Bildirishnomalar",  icon: Bell,          exact: false, roles: ["MINISTRY"], k: "m.nav.notifications" },
      { href: "/dashboard/my-checkin",         label: "Check-in",          icon: ScanFace,      exact: true,  roles: ["EMPLOYEE"] },
      { href: "/dashboard/my-attendance",      label: "Mening davomatim",  icon: ClipboardList, exact: false, roles: ["EMPLOYEE"], k: "attendance.title" },
      { href: "/dashboard/my-schedule",        label: "Mening grafigim",   icon: CalendarDays,  exact: false, roles: ["EMPLOYEE"], k: "schedule.title" },
      { href: "/dashboard/my-leaves",          label: "So'rovlar",         icon: Inbox,         exact: false, roles: ["EMPLOYEE"], k: "nav.requests" },
      { href: "/dashboard/my-payroll",         label: "Maoshim",           icon: Wallet,        exact: false, roles: ["EMPLOYEE"], k: "pay.title" },
      { href: "/dashboard/my-compensation",    label: "Bonus va avans",    icon: HandCoins,     exact: false, roles: ["EMPLOYEE"], k: "more.comp" },
      { href: "/dashboard/labor-law",          label: "Mehnat huquqi",     icon: BookOpen,      exact: false, roles: ["EMPLOYEE"], k: "labor.title" },
      { href: "/dashboard/profile",            label: "Profilim",          icon: UserCircle,    exact: false, roles: ["EMPLOYEE"], k: "profile.title" },
      { href: "/dashboard",                    label: "Dashboard",         icon: LayoutDashboard, exact: true, roles: STAFF, k: "m.nav.dashboard" },
      { href: "/dashboard/operational-center", label: "Operativ markaz",   icon: ShieldCheck,   exact: false, roles: STAFF, k: "m.nav.ops" },
    ],
  },
  {
    key: "staff", title: "m.grp.staff", items: [
      { href: "/dashboard/employees",         label: "Xodimlar",           icon: Users,   exact: true,  roles: STAFF, k: "m.nav.employees" },
      { href: "/dashboard/admin/users",       label: "Xodimlar hisoblari", icon: UserCog, exact: false, roles: ["ADMIN", "DIRECTOR"], k: "m.nav.accounts" },
      { href: "/dashboard/employees/archive", label: "Xodimlar arxivi",    icon: Archive, exact: false, roles: STAFF, k: "m.nav.archive" },
    ],
  },
  {
    key: "time", title: "m.grp.time", items: [
      { href: "/dashboard/schedules",  label: "Grafik",      icon: CalendarDays,  exact: false, roles: STAFF, k: "m.nav.schedules" },
      { href: "/dashboard/attendance", label: "Davomat",     icon: ClipboardList, exact: false, roles: STAFF, k: "m.nav.attendance" },
      { href: "/dashboard/live-map",   label: "Live Xarita", icon: MapPin,        exact: false, roles: STAFF, k: "m.nav.liveMap" },
      { href: "/dashboard/cameras",    label: "Kameralar",   icon: Video,         exact: false, roles: ["SUPER_ADMIN", "ASSISTANT_ADMIN", "ADMIN", "DIRECTOR", "MINISTRY"], k: "m.nav.cameras" },
    ],
  },
  {
    key: "requests", title: "m.grp.requests", items: [
      { href: "/dashboard/leaves",             label: "Ta'til so'rovlari",   icon: Palmtree,       exact: false, roles: STAFF, k: "m.nav.leaves" },
      { href: "/dashboard/shift-swaps",        label: "Smena almashish",     icon: ArrowLeftRight, exact: false, roles: STAFF, k: "m.nav.swaps" },
      { href: "/dashboard/attendance-notices", label: "Kechikish xabarlari", icon: Clock3,         exact: false, roles: STAFF, k: "m.nav.notices" },
    ],
  },
  {
    key: "finance", title: "m.grp.finance", items: [
      { href: "/dashboard/payroll",      label: "Maosh",              icon: DollarSign,    exact: false, roles: STAFF, k: "m.nav.payroll" },
      { href: "/dashboard/compensation", label: "KPI, jarima, avans", icon: HandCoins,     exact: false, roles: ["SUPER_ADMIN", "ASSISTANT_ADMIN", "ADMIN", "DIRECTOR"], k: "m.nav.comp" },
      { href: "/dashboard/reports",      label: "Hisobotlar",         icon: FileBarChart2, exact: false, roles: STAFF, k: "m.nav.reports" },
      { href: "/dashboard/analytics",    label: "Chuqur tahlil",      icon: BarChart2,     exact: false, roles: STAFF, k: "m.nav.analytics" },
    ],
  },
  {
    key: "platform", title: "m.grp.platform", items: [
      { href: "/dashboard/hospitals",     label: "Muassasalar",      icon: Building2,  exact: false, roles: ["SUPER_ADMIN", "ASSISTANT_ADMIN"], k: "m.nav.hospitals" },
      { href: "/dashboard/payments",      label: "To'lovlar",        icon: CreditCard, exact: false, roles: ["SUPER_ADMIN"], k: "m.nav.payments" },
      { href: "/dashboard/notifications", label: "Bildirishnomalar", icon: Bell,       exact: false, roles: ["SUPER_ADMIN", "ASSISTANT_ADMIN"], k: "m.nav.notifications" },
      { href: "/dashboard/audit-logs",    label: "Audit Log",        icon: Shield,     exact: false, roles: ["SUPER_ADMIN"], k: "m.nav.audit" },
      { href: "/dashboard/telegram",      label: "Telegram",         icon: Send,       exact: false, roles: ["SUPER_ADMIN"], k: "m.nav.telegram" },
      { href: "/dashboard/register",      label: "Admin yaratish",   icon: UserPlus,   exact: true,  roles: ["SUPER_ADMIN"], k: "m.nav.register" },
    ],
  },
];

// Pastki qism: AI Agent ajralib turadi, keyin Mehnat huquqi (xodim uchun yuqorida) va Sozlamalar
const FOOTER_ITEMS: NavItem[] = [
  { href: "/agent",              label: "AI Agent",      icon: Bot,      exact: false, roles: ["SUPER_ADMIN", "ASSISTANT_ADMIN", "ADMIN", "DIRECTOR"], k: "m.nav.agent" },
  { href: "/dashboard/labor-law", label: "Mehnat huquqi", icon: BookOpen, exact: false, roles: STAFF, k: "m.nav.labor" },
  { href: "/dashboard/qollanma", label: "Qo'llanma",     icon: CirclePlay, exact: false, roles: [...STAFF, "EMPLOYEE"], k: "m.nav.guide" },
  { href: "/dashboard/settings", label: "Sozlamalar",    icon: Settings, exact: false, roles: STAFF, k: "m.nav.settings" },
];

const LS_MINI = "spp-sb-mini";
const LS_CLOSED = "spp-nav-cl";

const isActive = (pathname: string, item: NavItem) =>
  item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");

export function Sidebar() {
  useT();
  const pathname = usePathname();
  const router   = useRouter();
  const { user, logout } = useAuthStore();
  const { open: mobileOpen, close } = useMobileMenu();
  const [collapsed, setCollapsed] = useState(false);
  const [closedGroups, setClosedGroups] = useState<string[]>([]);
  const [mounted, setMounted]     = useState(false);

  // Ixcham rejim va yopilgan guruhlar brauzerda eslab qolinadi
  useEffect(() => {
    setMounted(true);
    try {
      setCollapsed(localStorage.getItem(LS_MINI) === "1");
      setClosedGroups(JSON.parse(localStorage.getItem(LS_CLOSED) || "[]"));
    } catch { /* localStorage yo'q yoki buzilgan — standart holat */ }
  }, []);

  // Navigatsiya qilinganda mobile menyu yopilsin
  useEffect(() => { close(); }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  // Xodim profil ma'lumotlarini to'g'ridan-to'g'ri olish (Login o'rniga ism chiqishi uchun)
  const { data: profile } = useQuery({
    queryKey: ["auth-profile"],
    queryFn: () => authApi.profile(),
    enabled: mounted && !!user,
  });

  const hospital = (profile as any)?.hospital;
  const hospitalLogoUrl = hospital?.logoUrl ? photoUrl(hospital.logoUrl) : undefined;
  const hospitalName = hospital?.name as string | undefined;

  const { name: fullName, photo: userPhoto, roleLabel: roleName } = meView(profile, user?.username, user?.role);

  const allowed = (item: NavItem) => mounted && !!user?.role && item.roles.includes(user.role);
  const groups = NAV_GROUPS
    .map((g) => ({ ...g, items: g.items.filter(allowed) }))
    .filter((g) => g.items.length > 0);
  // Sozlamalar production'dagi kabi: MINISTRY va EMPLOYEE'dan boshqa barcha rollar
  const footer = FOOTER_ITEMS.filter((i) =>
    i.href === "/dashboard/settings"
      ? mounted && !!user?.role && user.role !== "MINISTRY" && user.role !== "EMPLOYEE"
      : allowed(i),
  );

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem(LS_MINI, next ? "1" : "0"); } catch { /* e'tiborsiz */ }
  };

  const toggleGroup = (key: string) => {
    const next = closedGroups.includes(key) ? closedGroups.filter((k) => k !== key) : [...closedGroups, key];
    setClosedGroups(next);
    try { localStorage.setItem(LS_CLOSED, JSON.stringify(next)); } catch { /* e'tiborsiz */ }
  };

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  const renderItem = (item: NavItem, highlight = false) => {
    const { href, icon: Icon } = item;
    const label = item.k ? t(item.k) : item.label;
    const active = isActive(pathname, item);
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        title={collapsed ? label : undefined}
        className={cn(
          "group relative flex items-center gap-[11px] rounded-[10px] px-2.5 py-[7px] text-[13.5px] transition-colors duration-150",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]",
          active
            ? "bg-[var(--brand-soft)] font-semibold text-[var(--brand-strong)]"
            : highlight
            ? "border border-[var(--brand-soft)] text-[var(--brand-strong)] hover:bg-[var(--brand-soft)]"
            : "text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]",
          collapsed && "lg:justify-center lg:px-0",
        )}
      >
        {active && !collapsed ? (
          <span aria-hidden className="absolute -left-3 bottom-2 top-2 w-[3px] rounded-r bg-[var(--brand)]" />
        ) : null}
        <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
        <span className={cn("truncate", collapsed && "lg:hidden")}>{label}</span>
      </Link>
    );
  };

  return (
    <>
      {/* ── Mobile backdrop ──────────────────────────────────── */}
      <div
        className={cn(
          "fixed inset-0 z-40 bg-[rgba(11,16,20,0.55)] backdrop-blur-sm transition-opacity lg:hidden",
          mobileOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={close}
        aria-hidden
      />

      {/* ── Sidebar ──────────────────────────────────────────── */}
      <aside
        aria-label={t("w.menu")}
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-full flex-col font-ui transition-[transform,width] duration-300",
          "border-r border-[var(--border)] bg-[var(--bg-card)]",
          // Mobile: drawer
          mobileOpen ? "translate-x-0 shadow-dialog" : "-translate-x-full",
          // Desktop: sticky
          "lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:shadow-none",
          "w-[min(288px,86vw)]",
          collapsed ? "lg:w-[76px]" : "lg:w-[248px]",
        )}
      >
        {/* Brend: muassasa logotipi va nomi (tenant branding) */}
        <div className={cn("flex items-center gap-2.5 border-b border-[var(--border)] px-4 pb-3 pt-4", collapsed && "lg:justify-center lg:px-0")}>
          {hospitalLogoUrl ? (
            <span className="grid h-[38px] w-[38px] shrink-0 place-items-center overflow-hidden rounded-[var(--radius-control)] border border-[var(--border)] bg-white">
              <img src={hospitalLogoUrl} alt={hospitalName || ""} className="h-full w-full object-cover" />
            </span>
          ) : (
            // Muassasa logosi yuklanmagan — StaffPlusPRO logosi (mobil ilova bilan bir xil)
            <img src="/icons/icon-192x192.png" alt="StaffPlusPRO" className="h-[38px] w-[38px] shrink-0 rounded-[var(--radius-control)]" />
          )}
          <div className={cn("min-w-0 flex-1", collapsed && "lg:hidden")}>
            <b className="line-clamp-2 block text-[13.5px] font-semibold leading-tight text-[var(--text-primary)]">
              {hospitalName || "StaffPlusPRO"}
            </b>
            <small className="text-[10.5px] font-semibold uppercase tracking-[.06em] text-[var(--brand-strong)]">Enterprise</small>
          </div>
          {/* Mobile close button */}
          <button
            type="button"
            onClick={close}
            aria-label={t("w.tb.closeMenu")}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Guruhlangan navigatsiya */}
        <nav className="flex-1 overflow-y-auto px-3 py-2">
          {groups.map((g) => {
            const hasActive = g.items.some((i) => isActive(pathname, i));
            // Faol sahifa joylashgan guruh hech qachon yopiq ko'rinmaydi
            const closed = !!g.title && closedGroups.includes(g.key) && !hasActive && !collapsed;
            return (
              <div key={g.key} className="mt-1 first:mt-0">
                {g.title ? (
                  collapsed ? (
                    <span aria-hidden className="mx-auto my-2 hidden h-px w-6 bg-[var(--border)] lg:block" />
                  ) : null
                ) : null}
                {g.title ? (
                  <button
                    type="button"
                    onClick={() => toggleGroup(g.key)}
                    aria-expanded={!closed}
                    className={cn(
                      "flex w-full items-center gap-1.5 px-2.5 pb-1 pt-2 text-[10.5px] font-bold uppercase tracking-[.08em] text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                      collapsed && "lg:hidden",
                    )}
                  >
                    {t(g.title)}
                    <ChevronDown className={cn("ml-auto h-[13px] w-[13px] opacity-60 transition-transform", closed && "-rotate-90")} aria-hidden />
                  </button>
                ) : null}
                <div className={cn("grid transition-[grid-template-rows] duration-200", closed ? "grid-rows-[0fr]" : "grid-rows-[1fr]")}>
                  <div className="flex flex-col gap-px overflow-hidden">{g.items.map((i) => renderItem(i))}</div>
                </div>
              </div>
            );
          })}
        </nav>

        {/* Pastki qism */}
        <div className="flex flex-col gap-px border-t border-[var(--border)] px-3 pb-2 pt-2">
          {footer.map((i) => renderItem(i, i.href === "/agent"))}
          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? t("more.signOut") : undefined}
            className={cn(
              "flex items-center gap-[11px] rounded-[10px] px-2.5 py-[7px] text-[13.5px] text-[var(--danger-strong)] transition-colors hover:bg-[var(--danger-soft)]",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]",
              collapsed && "lg:justify-center lg:px-0",
            )}
          >
            <LogOut className="h-[18px] w-[18px] shrink-0" aria-hidden />
            <span className={cn(collapsed && "lg:hidden")}>{t("more.signOut")}</span>
          </button>
          {/* Desktop: ixcham rejim */}
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-pressed={collapsed}
            title={t(collapsed ? "w.sb.expand" : "w.sb.collapse")}
            className={cn(
              "hidden items-center gap-[11px] rounded-[10px] px-2.5 py-[7px] text-[13px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)] lg:flex",
              collapsed && "lg:justify-center lg:px-0",
            )}
          >
            {collapsed ? <PanelLeftOpen className="h-[18px] w-[18px]" aria-hidden /> : <PanelLeftClose className="h-[18px] w-[18px]" aria-hidden />}
            <span className={cn(collapsed && "lg:hidden")}>{t("w.sb.collapse")}</span>
          </button>
        </div>

        {/* Foydalanuvchi */}
        {user && (
          <div className={cn("flex items-center gap-2.5 border-t border-[var(--border)] px-4 py-3", collapsed && "lg:justify-center lg:px-0")}>
            <span className="relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full">
              {userPhoto ? (
                <img src={userPhoto} alt={fullName} className="h-full w-full object-cover" />
              ) : (
                <span className={cn("grid h-full w-full place-items-center text-xs font-bold text-white", getAvatarColor(fullName))}>
                  {getInitials(fullName)}
                </span>
              )}
            </span>
            <div className={cn("min-w-0 flex-1", collapsed && "lg:hidden")}>
              <p className="truncate text-[13px] font-semibold text-[var(--text-primary)]">{fullName}</p>
              <p className="truncate text-[11.5px] text-[var(--text-muted)]">{roleName || user.role}</p>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
