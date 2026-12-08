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
const TOP = [
  { icon: Clock3, title: "Ish vaqti va davomat", art: "181, 191, 198 va 200-moddalar",
    text: "Grafik va haqiqiy kelish-ketish vaqti alohida qayd etiladi. Erta kelish kechikish hisoblanmaydi. Overtime ham alohida yuritiladi.",
    sys: ["Kechikish = kelish − smena boshi − imtiyoz daqiqalari", "Tasdiqlangan «Kechikaman» xabari kechikishni uzrli qiladi"],
    m: ["/dashboard/attendance", "Davomat"], e: ["/dashboard/my-attendance", "Mening davomatim"] },
  { icon: BriefcaseBusiness, title: "Ish haqi hisob-kitobi", art: "246, 248, 249 va 265-moddalar",
    text: "Bazaviy ish haqi, ishlangan vaqt, kafolatli to‘lovlar va o‘zgaruvchan to‘lovlar alohida ko‘rsatiladi. Ishlanmagan vaqt tuzatmasi jarima emas.",
    sys: ["Tasdiqlangan yoki to‘langan oyligi bor xodim o‘chirilmaydi — arxivga o‘tadi", "Hisob-varaqda qo‘shimchalar va ushlanmalar alohida qator"],
    m: ["/dashboard/payroll", "Maosh"], e: ["/dashboard/my-payroll", "Maoshim"] },
  { icon: Trophy, title: "KPI va mukofot", art: "246, 248 va 252-moddalar",
    text: "Oldindan tasdiqlangan KPI mezonlari bo‘yicha bonus va Director qaroridagi bir martalik rag‘bat mukofoti bir-biridan ajratiladi.",
    sys: ["KPI bonusi KPI nizomi bandisiz yaratilmaydi", "Hisoblangan KPI summasi qarorda o‘zgartirilmaydi — faqat dalil bilan rad etiladi"],
    m: ["/dashboard/compensation", "KPI, jarima, avans"], e: ["/dashboard/my-compensation", "Bonus va avans"] },
  { icon: ShieldCheck, title: "Intizomiy choralar", art: "312–314-moddalar",
    text: "Pul jarimasi avtomatik qo‘llanmaydi. Xodimdan tushuntirish olinadi, vakolatli qaror buyruq bilan rasmiylashtiriladi va xodim tanishtiriladi.",
    sys: ["Tushuntirish yoki bosh tortish dalolatnomasisiz qaror berilmaydi", "Buyruq raqami va sanasi majburiy; jarima standart 30%, ko‘pi bilan 50%"],
    m: ["/dashboard/compensation", "Jarimalar"], e: ["/dashboard/my-compensation", "Tushuntirish va buyruqlarim"] },
  { icon: HandCoins, title: "Avans va ushlab qolish", art: "253, 269 va 270-moddalar",
    text: "Avans yakuniy hisob-kitobda alohida ko‘rsatiladi. Jami qonuniy ushlab qolish, odatda, hisoblangan ish haqining 50 foizidan oshmaydi.",
    sys: ["Avans bazaviy oylikdan oshmaydi; so‘rovda oy davomidagi jami ham tekshiriladi", "To‘lov hujjati raqamisiz avans «to‘landi» deb belgilanmaydi"],
    m: ["/dashboard/compensation", "Avanslar"], e: ["/dashboard/my-compensation", "Avans so‘rash"] },
  { icon: Scale, title: "Qo‘shimcha ish vaqti", art: "189, 190 va 262-moddalar",
    text: "Overtime uchun qonuniy asos va tasdiq kerak. Birinchi ikki soat kamida 1,5 hissa, undan keyingi qism kamida 2 hissa to‘lanadi.",
    sys: ["Rozilik/buyruq hujjati va vaqt hisobi dalilisiz yaratilmaydi", "12 soatlik smenada overtimega yo‘l qo‘yilmaydi; summa kamaytirilmaydi"],
    m: ["/dashboard/compensation", "Overtime"], e: ["/dashboard/my-payroll", "Maoshdagi ortiqcha ish"] },
];
const DOCS = [
  [ScrollText, "Ichki mehnat tartibi qoidalari", "Ish vaqti, tanaffus, intizom"],
  [BadgePercent, "Haq to‘lash va KPI nizomi", "Mezonlar va bonus versiyasi"],
  [CalendarClock, "Avans sanalari", "Oyning qaysi kunlari to‘lanadi"],
  [Gavel, "Intizomiy tartib", "Tushuntirish, buyruq, tanishtirish"],
] as const;
const LEX = "https://lex.uz/docs/-6257288";
const MG = "Muassasaning ichki mehnat tartibi, haq to‘lash va KPI nizomi, avans sanalari hamda intizomiy tartibi tasdiqlangan va xodimlarga tanishtirilgan bo‘lishi kerak. Tizimdagi keyingi bosqichda hujjat versiyasi va “tanishdim” tasdig‘i ham audit bilan saqlanadi.";

function Hl({ s, q }: { s: string; q: string }) {
  if (!q) return <>{s}</>;
  const re = new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi");
  return <>{s.split(re).map((p, i) => (i % 2 ? <mark key={i} className="rounded bg-[var(--warning-soft)] px-0.5 text-inherit">{p}</mark> : p))}</>;
}
const match = (t: (typeof TOP)[number], q: string, sys: boolean) =>
  !q || [t.title, t.art, t.text, ...(sys ? t.sys : [])].join(" ").toLowerCase().includes(q.toLowerCase());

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
  const [q, setQ] = useState("");
  const list = TOP.filter((t) => match(t, q.trim(), true));
  const qq = q.trim();
  return (
    <div className="min-h-screen">
      <Topbar title="Mehnat huquqi" subtitle="O‘zbekiston Mehnat kodeksi va ish haqi bo‘yicha qisqa yo‘riqnoma" />
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 p-4 lg:p-6">
        <section className="oc-row relative grid items-center gap-[18px] overflow-hidden rounded-[var(--radius-card)] bg-[linear-gradient(135deg,var(--brand),oklch(46%_.08_218))] px-[26px] py-6 text-white shadow-card lg:grid-cols-[auto_minmax(0,1fr)_auto]">
          <span aria-hidden className="pointer-events-none absolute -bottom-[60px] right-[-10px] text-[190px] font-bold leading-none opacity-[.07] lg:right-[170px]">§</span>
          <span className="grid h-[54px] w-[54px] place-items-center rounded-[18px] bg-white/15"><BookOpen className="h-[26px] w-[26px]" /></span>
          <div>
            <h2 className="text-xl font-semibold">Amaldagi Mehnat kodeksi</h2>
            <p className="mt-1 max-w-[640px] text-[13.5px] leading-[1.55] opacity-90">Quyidagi izohlar tushunishni osonlashtiradi. Huquqiy masalada doimo LexUZdagi amaldagi rasmiy matn asos bo‘ladi.</p>
          </div>
          <a href={LEX} target="_blank" rel="noreferrer" className="relative z-[1] inline-flex h-11 w-fit items-center gap-[7px] whitespace-nowrap rounded-[13px] bg-white px-4 text-[13.5px] font-semibold text-[var(--brand-strong)] hover:bg-white/90">
            Rasmiy kodeks<ExternalLink className="h-[15px] w-[15px]" />
          </a>
        </section>

        <section className="card oc-row flex flex-wrap items-center gap-2.5 px-3.5 py-3" style={{ animationDelay: "40ms" }}>
          <div className="flex max-w-[460px] flex-1"><SearchBox q={q} setQ={setQ} /></div>
          {qq && <span className="text-[13px] text-[var(--text-muted)]">{list.length} ta mavzu</span>}
        </section>

        <div className="grid grid-cols-1 gap-3.5 min-[1000px]:grid-cols-2">
          {list.length ? list.map((t, k) => (
            <article key={t.title} className="card oc-row flex flex-col gap-3 p-5" style={{ animationDelay: `${60 + k * 40}ms` }}>
              <div className="flex items-start gap-3.5">
                <span className="grid h-11 w-11 flex-none place-items-center rounded-[14px] bg-[var(--brand-soft)] text-[var(--brand-strong)]"><t.icon className="h-[21px] w-[21px]" /></span>
                <div><b className="block text-[15px] font-semibold"><Hl s={t.title} q={qq} /></b><small className="text-xs font-semibold text-[var(--brand-strong)]"><Hl s={t.art} q={qq} /></small></div>
              </div>
              <p className="text-[13.5px] leading-[1.6]"><Hl s={t.text} q={qq} /></p>
              <div className="flex flex-col gap-1.5 rounded-[14px] bg-[var(--bg-soft)] px-3 py-2.5">
                <h4 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[.06em] text-[var(--text-muted)]"><Cpu className="h-[13px] w-[13px]" />Tizimda shunday ta’minlanadi</h4>
                <ul className="flex flex-col gap-1.5">
                  {t.sys.map((x) => <li key={x} className="flex gap-2 text-[12.5px] leading-[1.45]"><Check className="mt-0.5 h-3.5 w-3.5 flex-none text-[var(--success)]" /><span><Hl s={x} q={qq} /></span></li>)}
                </ul>
              </div>
              <Link href={t.m[0]} className="group mt-auto inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-[var(--brand-strong)]">
                {t.m[1]}<ArrowRight className="h-[15px] w-[15px] transition-transform group-hover:translate-x-[3px]" />
              </Link>
            </article>
          )) : <div className="card col-span-full p-7 text-center text-[13.5px] text-[var(--text-muted)]">“{q}” bo‘yicha mavzu topilmadi</div>}
        </div>

        <section className="card oc-row grid gap-[22px] p-[22px] min-[1000px]:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]" style={{ animationDelay: "200ms" }}>
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold"><FileCheck2 className="h-5 w-5 text-[var(--success)]" />Rahbar uchun</h3>
            <p className="mt-2 text-[13.5px] leading-[1.6] text-[var(--text-muted)]">{MG}</p>
          </div>
          <div className="flex flex-col gap-2">
            {DOCS.map(([I, b, s]) => (
              <div key={b} className="flex items-center gap-3 rounded-[14px] border border-[var(--border)] px-3.5 py-3">
                <span className="grid h-9 w-9 flex-none place-items-center rounded-[11px] bg-[var(--bg-soft)] text-[var(--text-muted)]"><I className="h-[18px] w-[18px]" /></span>
                <div className="min-w-0"><b className="block text-[13.5px] font-semibold">{b}</b><small className="text-xs text-[var(--text-muted)]">{s}</small></div>
                <span className="ml-auto whitespace-nowrap rounded-full border border-dashed border-[var(--border)] px-[9px] py-[3px] text-[11px] font-semibold text-[var(--text-muted)]">keyingi bosqich</span>
              </div>
            ))}
          </div>
        </section>
        <p className="pb-2 text-center text-xs text-[var(--text-muted)]">Bu ma’lumot huquqiy maslahat emas. Savol bo‘lsa — yuristga murojaat qiling.</p>
      </div>
    </div>
  );
}

// Xodim ko'rinishi — mobil ilovadagi `labor.*` matnlari (3 tilda); ikonka va havola TOP dan
const EMP = (["workTime", "salary", "kpi", "discipline", "advance", "overtime"] as const).map((b, i) => ({
  icon: TOP[i].icon, href: TOP[i].e[0],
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
