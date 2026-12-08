"use client";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight, BadgePercent, BookOpen, BriefcaseBusiness, CalendarClock, Check, ChevronDown, Clock3, Cpu,
  ExternalLink, FileCheck2, Gavel, HandCoins, Scale, ScrollText, Search, ShieldCheck, Trophy,
} from "lucide-react";
import { useAuthStore } from "@/stores/auth";
import { cn } from "@/lib/utils";
import { Topbar } from "@/components/layout/Topbar";
import { EmployeeScreen } from "@/components/employee/EmployeeScreen";
import { t, useT, type PlainKey } from "@/lib/i18n";

// m — rahbar havolasi, e — xodim havolasi; sys — tizimdagi mavjud tekshiruvlar (compensation, attendance-notices, payroll)
const TOP = () => ([
  { icon: Clock3, title: t("m.g3.1"), art: t("m.g3.2"),
    text: "Grafik va haqiqiy kelish-ketish vaqti alohida qayd etiladi. Erta kelish kechikish hisoblanmaydi. Overtime ham alohida yuritiladi.",
    sys: [t("m.g3.3"), t("m.g3.4")],
    m: ["/dashboard/attendance", t("m.g3.5")], e: ["/dashboard/my-attendance", t("m.g3.6")] },
  { icon: BriefcaseBusiness, title: t("m.g3.7"), art: t("m.g3.8"),
    text: "Bazaviy ish haqi, ishlangan vaqt, kafolatli to‘lovlar va o‘zgaruvchan to‘lovlar alohida ko‘rsatiladi. Ishlanmagan vaqt tuzatmasi jarima emas.",
    sys: [t("m.g3.9"), t("m.g3.10")],
    m: ["/dashboard/payroll", t("m.g3.11")], e: ["/dashboard/my-payroll", t("m.g3.12")] },
  { icon: Trophy, title: t("m.g3.13"), art: t("m.g3.14"),
    text: "Oldindan tasdiqlangan KPI mezonlari bo‘yicha bonus va Director qaroridagi bir martalik rag‘bat mukofoti bir-biridan ajratiladi.",
    sys: [t("m.g3.15"), t("m.g3.16")],
    m: ["/dashboard/compensation", t("m.g3.17")], e: ["/dashboard/my-compensation", t("m.g3.18")] },
  { icon: ShieldCheck, title: t("m.g3.19"), art: "312–314-moddalar",
    text: "Pul jarimasi avtomatik qo‘llanmaydi. Xodimdan tushuntirish olinadi, vakolatli qaror buyruq bilan rasmiylashtiriladi va xodim tanishtiriladi.",
    sys: [t("m.g3.20"), t("m.g3.21")],
    m: ["/dashboard/compensation", t("m.g3.22")], e: ["/dashboard/my-compensation", t("m.g3.23")] },
  { icon: HandCoins, title: t("m.g3.24"), art: t("m.g3.25"),
    text: "Avans yakuniy hisob-kitobda alohida ko‘rsatiladi. Jami qonuniy ushlab qolish, odatda, hisoblangan ish haqining 50 foizidan oshmaydi.",
    sys: [t("m.g3.26"), t("m.g3.27")],
    m: ["/dashboard/compensation", t("m.g3.28")], e: ["/dashboard/my-compensation", t("m.g3.29")] },
  { icon: Scale, title: t("m.g3.30"), art: t("m.g3.31"),
    text: "Overtime uchun qonuniy asos va tasdiq kerak. Birinchi ikki soat kamida 1,5 hissa, undan keyingi qism kamida 2 hissa to‘lanadi.",
    sys: [t("m.g3.32"), t("m.g3.33")],
    m: ["/dashboard/compensation", t("m.g3.34")], e: ["/dashboard/my-payroll", t("m.g3.35")] },
]);
const DOCS = () => ([
  [ScrollText, t("m.g3.36"), t("m.g3.37")],
  [BadgePercent, t("m.g3.38"), t("m.g3.39")],
  [CalendarClock, t("m.g3.40"), t("m.g3.41")],
  [Gavel, t("m.g3.42"), t("m.g3.43")],
] as const);
const LEX = "https://lex.uz/docs/-6257288";
const MG = () => (t("m.g3.44"));

function Hl({ s, q }: { s: string; q: string }) {
  if (!q) return <>{s}</>;
  const re = new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi");
  return <>{s.split(re).map((p, i) => (i % 2 ? <mark key={i} className="rounded bg-[var(--warning-soft)] px-0.5 text-inherit">{p}</mark> : p))}</>;
}
const match = (tx: ReturnType<typeof TOP>[number], q: string, sys: boolean) =>
  !q || [tx.title, tx.art, tx.text, ...(sys ? tx.sys : [])].join(" ").toLowerCase().includes(q.toLowerCase());

function SearchBox({ q, setQ, big }: { q: string; setQ: (v: string) => void; big?: boolean }) {
  return (
    <div className="relative min-w-[240px] flex-1">
      <Search className={cn("pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]", big ? "h-[18px] w-[18px]" : "h-4 w-4")} />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("w.lw.search")} aria-label={t("w.lw.searchA11y")}
        className={cn("input-field", big ? "!h-[46px] !pl-[42px] text-[14.5px]" : "!pl-10")} />
    </div>
  );
}

function ManagerView() {
  useT();
  const [q, setQ] = useState("");
  const list = TOP().filter((tx) => match(tx, q.trim(), true));
  const qq = q.trim();
  return (
    <div className="min-h-screen">
      <Topbar title={t("m.g3.45")} subtitle={t("m.g3.46")} />
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 p-4 lg:p-6">
        <section className="oc-row relative grid items-center gap-[18px] overflow-hidden rounded-[var(--radius-card)] bg-[linear-gradient(135deg,var(--brand),oklch(46%_.08_218))] px-[26px] py-6 text-white shadow-card lg:grid-cols-[auto_minmax(0,1fr)_auto]">
          <span aria-hidden className="pointer-events-none absolute -bottom-[60px] right-[-10px] text-[190px] font-bold leading-none opacity-[.07] lg:right-[170px]">§</span>
          <span className="grid h-[54px] w-[54px] place-items-center rounded-[18px] bg-white/15"><BookOpen className="h-[26px] w-[26px]" /></span>
          <div>
            <h2 className="text-xl font-semibold">{t("m.g3.47")}</h2>
            <p className="mt-1 max-w-[640px] text-[13.5px] leading-[1.55] opacity-90">{t("m.g3.48")}</p>
          </div>
          <a href={LEX} target="_blank" rel="noreferrer" className="relative z-[1] inline-flex h-11 w-fit items-center gap-[7px] whitespace-nowrap rounded-[13px] bg-white px-4 text-[13.5px] font-semibold text-[var(--brand-strong)] hover:bg-white/90">{t("m.g3.49")}<ExternalLink className="h-[15px] w-[15px]" />
          </a>
        </section>

        <section className="card oc-row flex flex-wrap items-center gap-2.5 px-3.5 py-3" style={{ animationDelay: "40ms" }}>
          <div className="flex max-w-[460px] flex-1"><SearchBox q={q} setQ={setQ} /></div>
          {qq && <span className="text-[13px] text-[var(--text-muted)]">{t("m.g3.50", { length: list.length })}</span>}
        </section>

        <div className="grid grid-cols-1 gap-3.5 min-[1000px]:grid-cols-2">
          {list.length ? list.map((tx, k) => (
            <article key={tx.title} className="card oc-row flex flex-col gap-3 p-5" style={{ animationDelay: `${60 + k * 40}ms` }}>
              <div className="flex items-start gap-3.5">
                <span className="grid h-11 w-11 flex-none place-items-center rounded-[14px] bg-[var(--brand-soft)] text-[var(--brand-strong)]"><tx.icon className="h-[21px] w-[21px]" /></span>
                <div><b className="block text-[15px] font-semibold"><Hl s={tx.title} q={qq} /></b><small className="text-xs font-semibold text-[var(--brand-strong)]"><Hl s={tx.art} q={qq} /></small></div>
              </div>
              <p className="text-[13.5px] leading-[1.6]"><Hl s={tx.text} q={qq} /></p>
              <div className="flex flex-col gap-1.5 rounded-[14px] bg-[var(--bg-soft)] px-3 py-2.5">
                <h4 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[.06em] text-[var(--text-muted)]"><Cpu className="h-[13px] w-[13px]" />{t("m.g3.51")}</h4>
                <ul className="flex flex-col gap-1.5">
                  {tx.sys.map((x) => <li key={x} className="flex gap-2 text-[12.5px] leading-[1.45]"><Check className="mt-0.5 h-3.5 w-3.5 flex-none text-[var(--success)]" /><span><Hl s={x} q={qq} /></span></li>)}
                </ul>
              </div>
              <Link href={tx.m[0]} className="group mt-auto inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-[var(--brand-strong)]">
                {tx.m[1]}<ArrowRight className="h-[15px] w-[15px] transition-transform group-hover:translate-x-[3px]" />
              </Link>
            </article>
          )) : <div className="card col-span-full p-7 text-center text-[13.5px] text-[var(--text-muted)]">{t("m.g3.52", { q })}</div>}
        </div>

        <section className="card oc-row grid gap-[22px] p-[22px] min-[1000px]:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]" style={{ animationDelay: "200ms" }}>
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold"><FileCheck2 className="h-5 w-5 text-[var(--success)]" />{t("m.g3.53")}</h3>
            <p className="mt-2 text-[13.5px] leading-[1.6] text-[var(--text-muted)]">{MG()}</p>
          </div>
          <div className="flex flex-col gap-2">
            {DOCS().map(([I, b, s]) => (
              <div key={b} className="flex items-center gap-3 rounded-[14px] border border-[var(--border)] px-3.5 py-3">
                <span className="grid h-9 w-9 flex-none place-items-center rounded-[11px] bg-[var(--bg-soft)] text-[var(--text-muted)]"><I className="h-[18px] w-[18px]" /></span>
                <div className="min-w-0"><b className="block text-[13.5px] font-semibold">{b}</b><small className="text-xs text-[var(--text-muted)]">{s}</small></div>
                <span className="ml-auto whitespace-nowrap rounded-full border border-dashed border-[var(--border)] px-[9px] py-[3px] text-[11px] font-semibold text-[var(--text-muted)]">{t("m.g3.54")}</span>
              </div>
            ))}
          </div>
        </section>
        <p className="pb-2 text-center text-xs text-[var(--text-muted)]">{t("m.g3.55")}</p>
      </div>
    </div>
  );
}

// Xodim ko'rinishi — mobil ilovadagi `labor.*` matnlari (3 tilda); ikonka va havola TOP() dan
const EMP = (["workTime", "salary", "kpi", "discipline", "advance", "overtime"] as const).map((b, i) => ({
  icon: TOP()[i].icon, href: TOP()[i].e[0],
  title: `labor.${b}` as PlainKey, art: `labor.${b}Articles` as PlainKey, body: `labor.${b}Body` as PlainKey,
  link: (b === "overtime" ? "w.lw.overtimeLink" : `labor.${b}Link`) as PlainKey,
}));

function EmployeeView() {
  useT();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(0);
  const qq = q.trim();
  const list = EMP.map((e, i) => ({ ...e, i, tt: t(e.title), ta: t(e.art), tb: t(e.body) }))
    .filter((e) => !qq || [e.tt, e.ta, e.tb].join(" ").toLowerCase().includes(qq.toLowerCase()));
  return (
    <EmployeeScreen title={t("labor.title")} subtitle={t("labor.subtitle")} backHref="/dashboard/more">
      <>
        <section className="oc-row relative flex flex-col gap-3 overflow-hidden rounded-[var(--radius-card)] bg-[linear-gradient(135deg,var(--brand),oklch(46%_.08_218))] p-5 text-white">
          <span aria-hidden className="pointer-events-none absolute -bottom-10 -right-1.5 text-[150px] font-bold leading-none opacity-[.08]">§</span>
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15"><BookOpen className="h-6 w-6" /></span>
          <h2 className="text-[19px] font-semibold">{t("labor.codeTitle")}</h2>
          <p className="text-[13.5px] leading-[1.55] opacity-90">{t("labor.codeNote")}</p>
          <a href={LEX} target="_blank" rel="noreferrer" className="relative z-[1] inline-flex h-[42px] w-fit items-center gap-1.5 rounded-[13px] bg-white px-3.5 text-[13.5px] font-semibold text-[var(--brand-strong)]">{t("labor.openOfficial")}<ExternalLink className="h-4 w-4" /></a>
        </section>
        <SearchBox q={q} setQ={setQ} big />
        {list.length ? list.map((e, k) => {
          const on = !!qq || open === e.i;
          return (
            <article key={e.title} className="card oc-row overflow-hidden !p-0" style={{ animationDelay: `${100 + k * 40}ms` }}>
              <button type="button" aria-expanded={on} onClick={() => setOpen(on ? -1 : e.i)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
                <span className="grid h-[42px] w-[42px] flex-none place-items-center rounded-[14px] bg-[var(--brand-soft)] text-[var(--brand-strong)]"><e.icon className="h-5 w-5" /></span>
                <span className="min-w-0"><b className="block text-[14.5px] font-semibold"><Hl s={e.tt} q={qq} /></b><small className="text-xs font-semibold text-[var(--brand-strong)]"><Hl s={e.ta} q={qq} /></small></span>
                <ChevronDown className={cn("ml-auto h-[18px] w-[18px] flex-none text-[var(--text-muted)] transition-transform duration-200", on && "rotate-180")} />
              </button>
              <div className={cn("grid transition-[grid-template-rows] duration-300", on ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                <div className="overflow-hidden">
                  <p className="px-4 pb-3 pl-[70px] text-[13.5px] leading-[1.6]"><Hl s={e.tb} q={qq} /></p>
                  <Link href={e.href} className="mb-3.5 ml-[70px] inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--brand-strong)]"><ArrowRight className="h-[15px] w-[15px]" />{t(e.link)}</Link>
                </div>
              </div>
            </article>
          );
        }) : <div className="card p-6 text-center text-[13.5px] text-[var(--text-muted)]">{t("w.lw.notFound", { q })}</div>}
        <p className="px-2.5 py-1 text-center text-xs leading-normal text-[var(--text-muted)]">{t("w.lw.disclaimer")}</p>
      </>
    </EmployeeScreen>
  );
}

export default function LaborLawPage() {
  const role = useAuthStore((s) => s.user?.role);
  return role === "EMPLOYEE" ? <EmployeeView /> : <ManagerView />;
}
