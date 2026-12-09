/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import dayjs from "dayjs";
import { Users, Clock, DollarSign, CheckCircle2, Sparkles, Monitor, ArrowRight, RefreshCw } from "lucide-react";
import { dashboardApi } from "@/lib/api";
import { Topbar } from "@/components/layout/Topbar";
import { groupThousands, isSuperLike, cn } from "@/lib/utils";
import { rich, t, tn, useT } from "@/lib/i18n";
import { monthName } from "@/lib/i18n/format";
import { useAuthStore } from "@/stores/auth";
import TopLateCard from "@/components/dashboard/TopLateCard";
import { AttendanceDots } from "@/components/dashboard/AttendanceDots";
import { Sparkline } from "@/components/dashboard/Sparkline";
import { WeatherCard, type WxChip } from "@/components/dashboard/WeatherCard";


const Skeleton = ({ className }: { className: string }) => (
  <div className={cn("card animate-pulse bg-[var(--bg-soft)]", className)} />
);

// Lazy-loaded chartlar
const DashboardCharts = dynamic(() => import("@/components/dashboard/DashboardCharts"), {
  ssr: false,
  loading: () => (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
      <Skeleton className="h-72" /><Skeleton className="h-72" />
    </div>
  ),
});
const DashboardDeptChart = dynamic(() => import("@/components/dashboard/DashboardDeptChart"), {
  ssr: false,
  loading: () => <Skeleton className="h-80" />,
});

const fmtShort = (n: number) =>
  n >= 1e9 ? `${(n / 1e9).toFixed(2).replace(".", ",")} ${t("m.mlrd")}` : n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(".", ",")} ${t("m.mln")}` : groupThousands(n);

// Tailwind dinamik klass nomlarini ko'rmaydi — to'liq nomlar shu yerda
const TONE = {
  brand: "bg-[var(--brand-soft)] text-[var(--brand-strong)]",
  warning: "bg-[var(--warning-soft)] text-[var(--warning-strong)]",
  success: "bg-[var(--success-soft)] text-[var(--success-strong)]",
  danger: "bg-[var(--danger-soft)] text-[var(--danger-strong)]",
} as const;

function StatCard({
  label, icon: Icon, tone, children, footer, spark, delay = 0,
}: {
  label: string; icon: React.ElementType; tone: "brand" | "warning" | "success" | "danger";
  children: React.ReactNode; footer?: React.ReactNode; spark?: React.ReactNode; delay?: number;
}) {
  return (
    <article style={{ animationDelay: `${delay}ms` }} className="card oc-row flex min-w-0 flex-col gap-2.5 px-5 py-[18px] transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-dialog motion-reduce:hover:translate-y-0">
      <div className="flex items-center justify-between text-[13px] font-medium text-[var(--text-muted)]">
        {label}
        <span className={cn("grid h-9 w-9 place-items-center rounded-[11px]", TONE[tone])}>
          <Icon className="h-[18px] w-[18px]" aria-hidden />
        </span>
      </div>
      {children}
      {footer}
      {spark}
    </article>
  );
}

const Big = ({ value, unit }: { value: React.ReactNode; unit?: React.ReactNode }) => (
  <div className="text-[30px] font-semibold leading-none tracking-tight tabular-nums">
    {value}
    {unit ? <small className="ml-1.5 text-[13px] font-medium tracking-normal text-[var(--text-muted)]">{unit}</small> : null}
  </div>
);

const Foot = ({ text, href, link }: { text?: React.ReactNode; href: string; link: string }) => (
  <div className="flex items-center justify-between gap-2 text-[12.5px] text-[var(--text-muted)]">
    <span className="min-w-0">{text}</span>
    <Link href={href} className="inline-flex shrink-0 items-center gap-[3px] font-semibold text-[var(--brand-strong)] hover:text-[var(--text-primary)]">
      {link}<ArrowRight className="h-3.5 w-3.5" aria-hidden />
    </Link>
  </div>
);

export default function DashboardPage() {
  useT();
  const today = dayjs().format("YYYY-MM-DD");
  const now = dayjs();
  const { user, selectedHospital } = useAuthStore();
  const router = useRouter();
  const [wx, setWx] = useState<WxChip | null>(null);
  const targetHospitalId = isSuperLike(user?.role) ? (selectedHospital?.id || undefined) : undefined;

  useEffect(() => {
    if (user?.role === "MINISTRY") router.replace("/dashboard/ministry");
    if (user?.role === "EMPLOYEE") router.replace("/dashboard/my-checkin");
  }, [user?.role, router]);

  const FAST_REFRESH = 2 * 60 * 1000;
  const SLOW_REFRESH = 10 * 60 * 1000;

  const { data: overview, isLoading, dataUpdatedAt } = useQuery({
    queryKey: ["dashboard-overview", today, targetHospitalId],
    queryFn: () => dashboardApi.overview({ date: today, targetHospitalId }),
    refetchInterval: FAST_REFRESH,
  });

  const { data: trend } = useQuery({
    queryKey: ["dashboard-trend", targetHospitalId],
    queryFn: () => dashboardApi.trend({ days: 14, targetHospitalId }),
    refetchInterval: SLOW_REFRESH,
  });

  const { data: topLate } = useQuery({
    queryKey: ["dashboard-top-late", targetHospitalId],
    queryFn: () => dashboardApi.topLate({ limit: 5, targetHospitalId }),
    refetchInterval: SLOW_REFRESH,
  });

  const { data: departments } = useQuery({
    queryKey: ["dashboard-departments", targetHospitalId],
    queryFn: () => dashboardApi.departments({ targetHospitalId }),
    refetchInterval: SLOW_REFRESH,
  });

  const payroll = Number(overview?.monthlyPayrollTotal ?? 0);
  // Joriy oy hali hisoblanmagan bo'lsa — o'tgan oy fondini ko'rsatish uchun
  const { data: payrollTrend } = useQuery({
    queryKey: ["dashboard-payroll-prev", targetHospitalId],
    queryFn: () => dashboardApi.analyticsPayrollTrend({ months: 2, targetHospitalId }),
    enabled: !!overview && payroll === 0,
    staleTime: SLOW_REFRESH,
  });

  if (isLoading) {
    return (
      <div className="space-y-4 p-4 sm:p-6 lg:px-8">
        <Skeleton className="h-48" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-40" />)}
        </div>
      </div>
    );
  }

  const present = overview?.todayPresent ?? 0;
  const late = overview?.todayLate ?? 0;
  const absent = overview?.todayAbsent ?? 0;
  const upcoming = overview?.todayUpcoming ?? 0;
  const incomplete = overview?.todayIncomplete ?? 0;
  // Grafiksiz kelganlar "Keldi" (fakt), lekin reja/foizga kirmaydi. Eski backend: maydonlar yo'q → 0.
  const noPlanCame = overview?.todayNoScheduleCame ?? 0;
  const noPlan = overview?.todayNoSchedule ?? 0;
  const presentPlanned = present - noPlanCame;
  const scheduled = presentPlanned + absent + incomplete + upcoming;
  // Bugun hech kimda grafik yo'q — kelmagan/kechikkan/foizni aniqlab bo'lmaydi
  const noPlanAll = overview?.todayScheduled === 0 && (overview?.totalEmployees ?? 0) > 0;
  const attendanceRate = Math.min(overview?.attendanceRate ?? 0, 100);
  const trendRows: any[] = Array.isArray(trend) ? trend : [];
  const series = (k: "present" | "late" | "absent") => trendRows.map((d) => Number(d[k] ?? 0));
  const prevPay = Array.isArray(payrollTrend) && payrollTrend.length > 1 ? Number(payrollTrend[0]?.netSalary ?? 0) : 0;
  const prevMonth = monthName(((now.month() + 11) % 12) + 1);

  return (
    <div className="min-h-screen">
      <Topbar
        title={t("m.db.title")}
        subtitle={`${now.format("D MMMM YYYY")}${dataUpdatedAt ? ` · ${t("m.db.updated", { time: dayjs(dataUpdatedAt).format("HH:mm:ss") })}` : ""}`}
        clock
        chip={wx && (
          <span className="hidden items-center gap-2 rounded-[12px] bg-[var(--bg-soft)] px-3 py-2 text-[13px] font-semibold md:flex">
            <wx.icon className="h-4 w-4" aria-hidden /><b className="tabular-nums">{wx.temp}°</b><span className="font-medium text-[var(--text-muted)]">{wx.city}</span>
          </span>
        )}
      />

      <div className="mx-auto flex max-w-[1600px] flex-col gap-[18px] p-4 sm:p-6 lg:px-8 lg:pb-10">
        {/* ── 1. Hero ── */}
        <section className="card oc-row relative grid grid-cols-1 items-center gap-5 overflow-hidden px-5 py-6 sm:px-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
          <span aria-hidden className="pointer-events-none absolute -right-[60px] -top-[90px] h-[300px] w-[300px] rounded-full bg-[radial-gradient(circle,var(--brand-soft),transparent_70%)]" />
          <div className="relative min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--brand-strong)]">
              <Monitor className="h-3.5 w-3.5" aria-hidden />{t("m.db.badge")}
            </span>
            <h2 className="mb-1.5 mt-2.5 text-2xl font-semibold tracking-tight sm:text-[28px]">{t("m.db.hello")}</h2>
            <p className="max-w-[560px] text-[var(--text-muted)]">
              {rich(t("m.db.heroText", { emp: tn("m.pl.emp", present) }), (x, i) => <b key={i} className="font-semibold text-[var(--success)]">{x}</b>)}
            </p>
            <div className="mt-[18px] flex flex-wrap gap-2.5">
              <Link href="/dashboard/attendance" className="btn-secondary inline-flex items-center gap-2">
                <Monitor className="h-[18px] w-[18px]" aria-hidden />{t("m.db.kiosk")}
              </Link>
              <Link href="/agent" className="btn-primary inline-flex items-center gap-2">
                <Sparkles className="h-[18px] w-[18px]" aria-hidden />{t("m.db.toAi")}
              </Link>
            </div>
          </div>
          <AttendanceDots total={overview?.totalEmployees ?? 0} present={present} late={late} absent={absent} upcoming={upcoming} />
        </section>

        {/* ── 2. KPI kartalar ── */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard delay={60} label={t("m.db.todayAtt")} icon={Users} tone="brand" spark={<Sparkline values={series("present")} color="var(--brand)" />}
            footer={noPlan > 0 ? <Foot text={t("m.db.noPlan", { n: noPlan, came: noPlanCame })} href="/dashboard/schedules" link={t("m.att.makeSchedule")} /> : undefined}
          >
            <Big value={noPlanAll ? present : presentPlanned} unit={noPlanAll ? t("m.db.people") : t("m.db.planned", { n: scheduled })} />
            <div className="flex items-center gap-2.5">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--bg-soft)]">
                <i className="block h-full rounded-full bg-[var(--success)] transition-[width] duration-1000" style={{ width: `${noPlanAll ? 0 : attendanceRate}%` }} />
              </div>
              <b className="text-[12.5px] font-semibold text-[var(--success-strong)] tabular-nums">{noPlanAll ? "—" : `${attendanceRate}%`}</b>
            </div>
          </StatCard>

          <StatCard delay={120}
            label={t("m.db.lateToday")} icon={Clock} tone="warning"
            footer={<Foot text={overview?.todayLunchLate ? t("m.db.lunchLate", { n: overview.todayLunchLate }) : t("m.db.discipline")} href="/dashboard/attendance" link={t("m.db.view")} />}
            spark={<Sparkline values={series("late")} color="var(--warning)" />}
          >
            <Big value={noPlanAll && !late ? "—" : late} unit={t("m.db.people")} />
          </StatCard>

          <StatCard delay={180}
            label={t("m.db.fund", { month: monthName(now.month() + 1) })} icon={DollarSign} tone="success"
            footer={payroll > 0
              ? <Foot text={t("m.db.netCalc")} href="/dashboard/payroll" link={t("m.db.ledger")} />
              : <Foot text={prevPay > 0 ? t("m.db.notCalcPrev", { month: prevMonth, sum: fmtShort(prevPay) }) : t("m.db.notCalc")} href="/dashboard/payroll" link={t("m.db.calc")} />}
          >
            <Big value={payroll > 0 ? groupThousands(payroll) : "—"} unit={payroll > 0 ? t("unit.som") : undefined} />
          </StatCard>

          <StatCard delay={240}
            label={t("m.db.absent")} icon={CheckCircle2} tone="danger"
            footer={<Foot text={upcoming > 0 ? t("m.db.absentUpcoming", { n: upcoming }) : t("m.db.absentStarted")} href="/dashboard/attendance" link={t("m.db.list")} />}
            spark={<Sparkline values={series("absent")} color="var(--danger)" />}
          >
            <Big value={noPlanAll ? "—" : absent} unit={t("m.db.people")} />
          </StatCard>
        </section>

        {/* ── 3. AI ── */}
        <section className="card oc-row flex flex-wrap items-center justify-between gap-4 px-[22px] py-[18px]" style={{ animationDelay: "300ms" }}>
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-[13px] bg-[var(--brand-soft)] text-[var(--brand-strong)]">
              <Sparkles className="h-[18px] w-[18px]" aria-hidden />
            </span>
            <div className="min-w-0">
              <h3 className="text-[15px] font-semibold">{t("m.db.aiTitle")}</h3>
              <p className="mt-0.5 max-w-[640px] text-[13px] text-[var(--text-muted)]">
                {t("m.db.aiText")}
              </p>
            </div>
          </div>
          <Link href="/agent" className="btn-secondary inline-flex items-center gap-2">
            <RefreshCw className="h-[18px] w-[18px]" aria-hidden />{t("m.db.aiRun")}
          </Link>
        </section>

        {/* ── 4. Ob-havo ── */}
        <WeatherCard onData={setWx} />

        {/* ── 5. Trend + real-time ── */}
        <DashboardCharts trend={trendRows} initialEvents={overview?.todayAttendances} hospitalId={targetHospitalId} />

        {/* ── 6. Bo'limlar ── */}
        {Array.isArray(departments) && departments.length > 0 && <DashboardDeptChart departments={departments} />}

        {/* ── 7. Ko'p kechikkanlar ── */}
        <TopLateCard topLate={topLate} />
      </div>
    </div>
  );
}
