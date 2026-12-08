import type { LucideIcon } from "lucide-react";
import { BarChart3, Building2, CreditCard, FileText, History, Inbox, Landmark, LayoutDashboard, Send, ShieldCheck, Users } from "lucide-react";

export interface PanelNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Topbar sarlavhasi (berilmasa — label) va izohi */
  title?: string;
  sub?: string;
  badge?: "leads" | "overdue";
  /** Menyuda ko'rinmaydi — faqat topbar sarlavhasi uchun */
  hidden?: boolean;
}

/** Superadmin boshqaruv paneli navigatsiyasi (dizayn: spp-panel.js PANEL_NAV) */
export const PANEL_NAV: PanelNavItem[] = [
  { href: "/panel", label: "Umumiy ko'rinish", icon: LayoutDashboard },
  { href: "/panel/hospitals", label: "Muassasalar", icon: Building2, sub: "Bloklash, Assistant Admin biriktirish va terminallar" },
  { href: "/panel/users", label: "Foydalanuvchilar", icon: Users, sub: "Barcha muassasalar bo'yicha tizim hisoblari" },
  { href: "/panel/users/new", label: "Foydalanuvchilar", icon: Users, title: "Yangi hisob yaratish", sub: "Faqat Super Admin", hidden: true },
  { href: "/panel/leads", label: "Yangi so'rovlar", icon: Inbox, sub: "Veb-sayt va Telegram bot orqali kelgan sinov (trial) arizalari", badge: "leads" },
  { href: "/panel/payments", label: "To'lovlar", icon: CreditCard, title: "To'lovlar va qarzdorlik", badge: "overdue" },
  { href: "/panel/invoices", label: "Hisob-varaqlar", icon: FileText, sub: "Bank orqali to'lov uchun hisob-varaqlar" },
  { href: "/panel/subscriptions", label: "Daromad tahlili", icon: BarChart3, sub: "MRR, ARR va churn — to'lovlar asosida" },
  { href: "/panel/permissions", label: "Ruxsatlar", icon: ShieldCheck, sub: "Rol ichida qo'shimcha, granular ruxsatlar" },
  { href: "/panel/rekvizitlar", label: "Rekvizitlar", icon: Landmark, sub: "Hisob-varaq va shartnomadagi bank rekvizitlari" },
  { href: "/panel/audit", label: "Audit log", icon: History, sub: "Platformadagi barcha muhim amallar tarixi · Asia/Tashkent vaqti" },
  { href: "/panel/telegram", label: "Telegram", icon: Send, sub: "Muassasalar bot ulanishlari va ommaviy xabar" },
];
