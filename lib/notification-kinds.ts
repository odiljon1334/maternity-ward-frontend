/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  ArrowLeftRight, CalendarX, CheckCircle2, Clock3, CreditCard, Info, LogIn, LogOut,
  MapPinOff, Megaphone, Palmtree, Router, ScanFace, ShieldAlert, Wallet, type LucideIcon,
} from "lucide-react";
import { t } from "@/lib/i18n";
import { monthIn } from "@/lib/i18n/format";

// Bildirishnoma metadata.kind → ikonka, rang, guruh, o'tish manzili (Topbar qo'ng'irog'i va sahifa uchun umumiy)
export type NTone = "al" | "cr" | "in" | "ok" | "sys";
export type NGroup = "dav" | "sor" | "tiz";
type Kind = { icon: LucideIcon; tone: NTone; label: string; group: NGroup; href: (m: Record<string, any>) => string | null };

const K: Record<string, Kind> = {
  "attendance-notice": { icon: Clock3, tone: "al", label: "Kechikish xabarlari", group: "dav", href: () => "/dashboard/attendance-notices" },
  "attendance-notice-reviewed": { icon: CheckCircle2, tone: "in", label: "Davomatim", group: "sor", href: () => "/dashboard/my-attendance" },
  "leave-new": { icon: Palmtree, tone: "in", label: "Ta’til so‘rovlari", group: "sor", href: (m) => (m.leaveId ? `/dashboard/leaves?highlight=${m.leaveId}` : "/dashboard/leaves") },
  "leave-reviewed": { icon: Palmtree, tone: "ok", label: "Ta’tillarim", group: "sor", href: (m) => (m.leaveId ? `/dashboard/my-leaves?highlight=${m.leaveId}` : "/dashboard/my-leaves") },
  "shift-swap": { icon: ArrowLeftRight, tone: "in", label: "Smena almashish", group: "sor", href: () => "/dashboard/shift-swaps" },
  "geofence-alert": { icon: MapPinOff, tone: "cr", label: "Live xarita", group: "dav", href: () => "/dashboard/live-map" },
  "mock-location": { icon: ShieldAlert, tone: "cr", label: "Live xarita", group: "dav", href: () => "/dashboard/live-map" },
  "missed-checkout": { icon: LogOut, tone: "al", label: "Davomat", group: "dav", href: () => "/dashboard/attendance" },
  "face-recheck-failed": { icon: ScanFace, tone: "cr", label: "Davomat", group: "dav", href: () => "/dashboard/attendance" },
  "face-recheck-expired": { icon: ScanFace, tone: "al", label: "Davomat", group: "dav", href: () => "/dashboard/attendance" },
  "schedule-missing": { icon: CalendarX, tone: "al", label: "Grafik", group: "tiz", href: () => "/dashboard/schedules" },
  "terminal-connectivity": { icon: Router, tone: "cr", label: "Sozlamalar · Terminallar", group: "tiz", href: () => "/dashboard/settings?tab=terminals" },
  payroll: { icon: Wallet, tone: "ok", label: "Maoshim", group: "tiz", href: () => "/dashboard/my-payroll" },
  "checkin-reminder": { icon: LogIn, tone: "in", label: "Check-in", group: "dav", href: () => "/dashboard/my-checkin" },
  "checkout-reminder": { icon: LogOut, tone: "in", label: "Check-out", group: "dav", href: () => "/dashboard/my-checkin" },
};
// metadata.kind bo'lmagan eski bildirishnomalar — type bo'yicha
const BY_TYPE: Record<string, Kind> = {
  PAYMENT: { icon: CreditCard, tone: "ok", label: "", group: "tiz", href: () => null },
  ALERT: { icon: ShieldAlert, tone: "al", label: "", group: "tiz", href: () => null },
  SYSTEM: { icon: Megaphone, tone: "sys", label: "", group: "tiz", href: () => null },
};
const FALLBACK: Kind = { icon: Info, tone: "sys", label: "", group: "tiz", href: () => null };

export function notifKind(n: any): Kind & { url: string | null } {
  const m = n?.metadata ?? {};
  let k = K[m.kind] ?? BY_TYPE[n?.type] ?? FALLBACK;
  if (m.kind === "terminal-connectivity" && m.isOnline) k = { ...k, tone: "ok" };
  return { ...k, url: k.href(m) };
}

export const TONE_CLS: Record<NTone, string> = {
  al: "bg-[var(--warning-soft)] text-[var(--warning-strong)]",
  cr: "bg-[var(--danger-soft)] text-[var(--danger-strong)]",
  in: "bg-[var(--brand-soft)] text-[var(--brand-strong)]",
  ok: "bg-[var(--success-soft)] text-[var(--success-strong)]",
  sys: "bg-[var(--bg-soft)] text-[var(--text-muted)]",
};

const p2 = (x: number) => String(x).padStart(2, "0");
export function notifTime(iso: string) {
  const d = new Date(iso), min = Math.round((Date.now() - +d) / 6e4);
  if (min < 1) return t("rel.justNow");
  if (min < 60) return t("rel.minAgo", { n: min });
  const hm = `${p2(d.getHours())}:${p2(d.getMinutes())}`;
  return dayLabel(iso) === t("attendance.today") ? hm : `${dayLabel(iso)}, ${hm}`;
}
export function dayLabel(iso: string) {
  const d = new Date(iso), a = new Date(d).setHours(0, 0, 0, 0), b = new Date().setHours(0, 0, 0, 0);
  const k = Math.round((b - a) / 864e5);
  return k === 0 ? t("attendance.today") : k === 1 ? t("w.yesterday") : t("fmt.dayMonth", { day: d.getDate(), month: monthIn(d.getMonth() + 1) });
}
