/* eslint-disable @next/next/no-img-element */
"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { BookOpen, ChevronRight, Gift, Headset, CirclePlay, MessageCircle, Moon, Power, Send, ShieldCheck, Sun, UserCircle, Wallet } from "lucide-react";
import { authApi, telegramApi } from "@/lib/api";
import { useT, type PlainKey } from "@/lib/i18n";
import { meView } from "@/lib/me";
import { SUPPORT_BOT_URL, SUPPORT_OPERATOR_URL, SUPPORT_OPERATOR_USERNAME } from "@/lib/contacts";
import { useAuthStore } from "@/stores/auth";
import { useConfirmation } from "@/components/ui";
import { EmployeeScreen } from "@/components/employee/EmployeeScreen";
import { LanguageSegmented } from "@/components/employee/LanguagePicker";
import { cn, getInitials } from "@/lib/utils";

type Tone = "neutral" | "brand" | "success" | "warning" | "danger" | "sky";
const TILE: Record<Tone, string> = {
  neutral: "bg-[var(--bg-soft)] text-[var(--text-primary)]",
  brand: "bg-[var(--brand-soft)] text-[var(--brand-strong)]",
  sky: "bg-[var(--brand-soft)] text-[var(--brand)]",
  success: "bg-[var(--success-soft)] text-[var(--success-strong)]",
  warning: "bg-[var(--warning-soft)] text-[var(--warning-strong)]",
  danger: "bg-[var(--danger-soft)] text-[var(--danger-strong)]",
};

/** Ko'proq ro'yxati qatori (mobil ilovadagi `Row`) */
function Row({ icon, label, sub, tone = "neutral", href, onClick, badge, danger }: {
  icon: ReactNode; label: string; sub?: string; tone?: Tone; href?: string; onClick?: () => void;
  badge?: { label: string; ok: boolean }; danger?: boolean;
}) {
  const body = (
    <>
      <span className={cn("grid h-[42px] w-[42px] flex-none place-items-center rounded-[13px] [&_svg]:h-5 [&_svg]:w-5", TILE[tone])}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className={cn("block text-[15px] font-bold", danger && "text-[var(--danger-strong)]")}>{label}</span>
        {sub && <span className="block truncate text-[12.5px] text-[var(--text-muted)]">{sub}</span>}
      </span>
      {badge && (
        <span className={cn("rounded-full px-2.5 py-1 text-[11.5px] font-bold",
          badge.ok ? "bg-[var(--success-soft)] text-[var(--success-strong)]" : "bg-[var(--brand-soft)] text-[var(--brand-strong)]")}>{badge.label}</span>
      )}
      {!danger && <ChevronRight className="h-[18px] w-[18px] flex-none text-[var(--text-muted)]" />}
    </>
  );
  const cls = "flex w-full items-center gap-3.5 border-b border-[var(--border)] px-4 py-[13px] text-left transition last:border-b-0 hover:bg-[var(--bg-soft)]";
  if (href?.startsWith("http")) return <a href={href} target="_blank" rel="noreferrer" className={cls}>{body}</a>;
  if (href) return <Link href={href} className={cls}>{body}</Link>;
  return <button type="button" onClick={onClick} className={cls}>{body}</button>;
}

const Group = ({ children }: { children: ReactNode }) => (
  <div className="oc-row overflow-hidden rounded-[22px] border border-[var(--border)] bg-[var(--bg-card)]">{children}</div>
);

const THEMES: { mode: "light" | "dark"; label: PlainKey; icon: ReactNode }[] = [
  { mode: "light", label: "more.themeLight", icon: <Sun className="h-4 w-4" /> },
  { mode: "dark", label: "more.themeDark", icon: <Moon className="h-4 w-4" /> },
];

export default function MorePage() {
  const t = useT();
  const router = useRouter();
  const { confirm } = useConfirmation();
  const { user, logout } = useAuthStore();
  const { resolvedTheme, setTheme } = useTheme();
  const { data: profile } = useQuery({ queryKey: ["auth-profile"], queryFn: () => authApi.profile() });
  const { data: tg } = useQuery({ queryKey: ["telegram-me"], queryFn: () => telegramApi.me(), retry: false });
  const me = meView(profile, user?.username, user?.role);
  const hospital = (profile as { employee?: { hospital?: { name?: string } } } | undefined)?.employee?.hospital?.name;
  const version = process.env.NEXT_PUBLIC_APP_VERSION ?? "1.0.0";

  const signOut = async () => {
    if (!(await confirm({ title: t("more.signOutTitle"), description: t("more.signOutBody"), confirmLabel: t("more.signOut"), cancelLabel: t("common.cancel"), tone: "danger" }))) return;
    logout();
    router.push("/login");
  };

  return (
    <EmployeeScreen title={t("more.title")} subtitle={t("more.subtitle")}>
      <div className="oc-row flex items-center gap-3.5 rounded-[22px] bg-[var(--ci-hero)] p-4 text-white">
        <span className="grid h-14 w-14 flex-none place-items-center overflow-hidden rounded-[18px] bg-[var(--brand)] text-lg font-bold">
          {me.photo ? <img src={me.photo} alt="" className="h-full w-full object-cover" /> : getInitials(me.name)}
        </span>
        <span className="min-w-0 flex-1">
          <b className="line-clamp-2 text-[16px] font-extrabold">{me.name}</b>
          {me.roleLabel && <small className="block truncate text-[12.5px] text-[var(--ci-hero-muted)]">{me.roleLabel}</small>}
          {hospital && <small className="block truncate text-[12.5px] text-[var(--ci-hero-muted)]">{hospital}</small>}
        </span>
      </div>

      <Group>
        <Row icon={<Send />} tone="sky" label={t("more.telegram")} sub={t("more.telegramSub")} href="/dashboard/my-telegram"
          badge={tg ? (tg.linked ? { label: t("more.linked"), ok: true } : { label: t("more.link"), ok: false }) : undefined} />
        <Row icon={<Wallet />} tone="brand" label={t("more.pay")} sub={t("more.paySub")} href="/dashboard/my-payroll" />
        <Row icon={<Gift />} tone="success" label={t("more.comp")} sub={t("more.compSub")} href="/dashboard/my-compensation" />
        <Row icon={<BookOpen />} tone="warning" label={t("more.labor")} sub={t("more.laborSub")} href="/dashboard/labor-law" />
        <Row icon={<UserCircle />} label={t("more.profile")} sub={t("more.profileSub")} href="/dashboard/profile" />
      </Group>

      <div className="oc-row"><LanguageSegmented /></div>

      <div className="oc-row flex flex-col gap-2">
        <span className="ml-1 text-[13px] font-bold text-[var(--text-muted)]">{t("more.appearance")}</span>
        <div role="radiogroup" className="flex gap-1.5 rounded-[16px] bg-[var(--bg-soft)] p-1">
          {THEMES.map((o) => {
            const on = resolvedTheme === o.mode;
            return (
              <button key={o.mode} type="button" role="radio" aria-checked={on} onClick={() => setTheme(o.mode)}
                className={cn("flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[12px] text-[13px] font-bold transition",
                  on ? "bg-[var(--bg-card)] text-[var(--brand-strong)] shadow-sm" : "text-[var(--text-muted)]")}>
                {o.icon}{t(o.label)}
              </button>
            );
          })}
        </div>
      </div>

      <Group>
        <Row icon={<CirclePlay />} tone="warning" label={t("m.nav.guide")} sub={t("m.gd.subtitle")} href="/dashboard/qollanma" />
        <Row icon={<ShieldCheck />} tone="sky" label={t("more.permissions")} sub={t("more.permissionsSub")} href="/dashboard/permissions" />
        <Row icon={<MessageCircle />} tone="brand" label={t("more.bot")} sub={t("more.botSub")} href={SUPPORT_BOT_URL} />
        <Row icon={<Headset />} tone="success" label={t("more.operator")} sub={t("more.operatorSub", { username: SUPPORT_OPERATOR_USERNAME })} href={SUPPORT_OPERATOR_URL} />
        <Row icon={<Power />} tone="danger" label={t("more.signOut")} danger onClick={signOut} />
      </Group>

      <p className="text-center text-[12px] text-[var(--text-muted)]">{t("more.footer", { version })}</p>
    </EmployeeScreen>
  );
}
