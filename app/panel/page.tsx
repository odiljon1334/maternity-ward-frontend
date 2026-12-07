/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, Building2, CalendarRange, Download, Hourglass, PartyPopper, TrendingUp, UserCheck,
} from "lucide-react";
import { hospitalsApi, paymentsApi } from "@/lib/api";
import { getStaffPricing } from "@/lib/pricing";
import { cn, groupThousands } from "@/lib/utils";

const OY = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"];
const n = (v: any) => Number(v || 0);
const mshort = (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(2).replace(".", ",")} mlrd` : v >= 1e6 ? `${(v / 1e6).toFixed(1).replace(".", ",")} mln` : v >= 1e3 ? `${Math.round(v / 1e3)} ming` : String(Math.round(v)));
const perLabel = (p: string) => OY[+p.slice(5) - 1].slice(0, 3) + (p.slice(5) === "01" ? ` ${p.slice(2, 4)}` : "");
const perFull = (p: string) => `${OY[+p.slice(5) - 1]} ${p.slice(0, 4)}`;
const ST: Record<string, [string, string]> = {
  PAID: ["To‘langan", "var(--success)"], PENDING: ["Kutilmoqda", "var(--warning)"], OVERDUE: ["Muddati o‘tgan", "var(--danger)"], SETUP: ["Sozlanmoqda (0 xodim)", "var(--border-strong)"],
};
const PILL: Record<string, string> = {
  PAID: "bg-[var(--success-soft)] text-[var(--success-strong)]", PENDING: "bg-[var(--warning-soft)] text-[var(--warning-strong)]",
  OVERDUE: "bg-[var(--danger-soft)] text-[var(--danger-strong)]", SETUP: "bg-[var(--bg-soft)] text-[var(--text-muted)]",
};
const PLAN_CLS: Record<string, string> = {
  start: "bg-[var(--bg-soft)] text-[var(--text-primary)]", biznes: "bg-[var(--brand-soft)] text-[var(--brand-strong)]",
  korporativ: "bg-[var(--text-primary)] text-[var(--bg-card)]", kelishiladi: "bg-[var(--warning-soft)] text-[var(--warning-strong)]",
};
const ROLES: [string, string][] = [["DIRECTOR", "Direktor"], ["ADMIN", "Admin"], ["DEPARTMENT_HEAD", "Bo‘lim boshlig‘i"], ["ASSISTANT_ADMIN", "Yordamchi admin"], ["MINISTRY", "Vazirlik"], ["SUPER_ADMIN", "Super admin"]];
const LOGO_BG = ["oklch(52% .08 200)", "oklch(55% .08 165)", "oklch(60% .1 70)", "oklch(50% .07 250)", "oklch(56% .1 25)", "oklch(45% .04 245)"];
const HospLogo = ({ code }: { code: string }) => (
  <span className="grid h-[38px] w-[38px] flex-shrink-0 place-items-center rounded-[12px] text-xs font-bold text-white"
    style={{ background: LOGO_BG[Array.from(code || "?").reduce((a, c) => a + c.charCodeAt(0), 0) % LOGO_BG.length] }}>{(code || "?").split("-")[0].slice(0, 3)}</span>
);

function CountUp({ value, fmt }: { value: number; fmt: (v: number) => string }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setV(value); return; }
    let raf = 0; const t0 = performance.now();
    const step = (t: number) => { const k = Math.min(1, (t - t0) / 800); setV(value * (1 - Math.pow(1 - k, 3))); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{fmt(v)}</>;
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function MrrChart({ trend }: { trend: { period: string; amount: number; collected: number }[] }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const [tip, setTip] = useState<{ x: number; y: number; i: number } | null>(null);
  const H = 250, pl = 54, pr = 10, pt = 16, pb = 28;
  const raw = Math.max(1, ...trend.flatMap((t) => [t.amount, t.collected]));
  const unit = raw > 1e9 ? 5e8 : raw > 2e8 ? 1e8 : raw > 2e7 ? 1e7 : 1e6;
  const mx = Math.ceil(raw / unit) * unit;
  const step = (W - pl - pr) / Math.max(1, trend.length), bw = Math.min(40, step * 0.55);
  const y = (v: number) => pt + (1 - v / mx) * (H - pt - pb);
  const cx = (i: number) => pl + step * i + step / 2;
  const line = trend.map((t, i) => `${i ? "L" : "M"}${cx(i)},${y(t.collected)}`).join("");
  return (
    <div ref={ref} className="relative" style={{ height: H }} role="img" aria-label="Oylik daromad dinamikasi">
      {W > 0 && trend.length > 0 && (
        <svg width={W} height={H} className="overflow-visible" onMouseLeave={() => setTip(null)}>
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <g key={t}><line x1={pl} x2={W - pr} y1={y(t * mx)} y2={y(t * mx)} stroke="var(--border)" />
              <text x={pl - 8} y={y(t * mx) + 4} textAnchor="end" className="fill-[var(--text-muted)] text-[11px] tabular-nums">{t ? mshort(t * mx) : "0"}</text></g>
          ))}
          {trend.map((t, i) => (
            <g key={t.period}>
              <rect x={cx(i) - bw / 2} y={y(t.amount)} width={bw} height={H - pb - y(t.amount)} rx={4}
                fill={i === trend.length - 1 || tip?.i === i ? "var(--brand)" : "var(--brand-soft)"} className="ct-grow transition-[fill]" style={{ animationDelay: `${i * 45}ms` }} />
              <text x={cx(i)} y={H - 8} textAnchor="middle" className="fill-[var(--text-muted)] text-[11px]">{perLabel(t.period)}</text>
            </g>
          ))}
          <path d={line} pathLength={1} fill="none" stroke="var(--text-primary)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="spark-line" />
          {trend.map((t, i) => <circle key={i} cx={cx(i)} cy={y(t.collected)} r={3.5} fill="var(--bg-card)" stroke="var(--text-primary)" strokeWidth={2} className="spark-dot" />)}
          {trend.map((t, i) => (
            <rect key={`h${i}`} x={cx(i) - step / 2} y={0} width={step} height={H} fill="transparent"
              onMouseMove={(e) => { const r = ref.current!.getBoundingClientRect(); setTip({ x: e.clientX - r.left, y: e.clientY - r.top, i }); }} />
          ))}
        </svg>
      )}
      {tip && (
        <div className="pointer-events-none absolute z-10 rounded-[12px] border border-[var(--border)] bg-[var(--bg-card)] px-3 py-2 text-xs leading-relaxed shadow-lg"
          style={{ left: Math.min(tip.x + 12, W - 200), top: Math.max(0, tip.y - 70) }}>
          <b>{perFull(trend[tip.i].period)}</b><br />Tan olingan: <b>{groupThousands(trend[tip.i].amount)} so‘m</b><br />Yig‘ilgan: {groupThousands(trend[tip.i].collected)} so‘m
        </div>
      )}
    </div>
  );
}

const Card = ({ title, sub, right, children, delay = 0, className }: { title: string; sub?: React.ReactNode; right?: React.ReactNode; children: React.ReactNode; delay?: number; className?: string }) => (
  <section className={cn("card oc-row flex min-w-0 flex-col gap-4 p-5", className)} style={{ animationDelay: `${delay}ms` }}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h3 className="text-[15px] font-semibold">{title}</h3>{sub && <p className="mt-0.5 text-xs text-[var(--text-muted)]">{sub}</p>}</div>{right}
    </div>
    {children}
  </section>
);
const GhostLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="inline-flex h-8 items-center gap-1.5 rounded-[10px] px-2.5 text-[12.5px] font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]">{children}<ArrowRight className="h-3.5 w-3.5" /></Link>
);

export default function PanelOverviewPage() {
  const [months, setMonths] = useState(8);
  const [tab, setTab] = useState<"debt" | "churn">("debt");
  const statsQ = useQuery({ queryKey: ["panel-platform-stats", months], queryFn: () => paymentsApi.platformStats(months) });
  const hospQ = useQuery({ queryKey: ["hospitals"], queryFn: () => hospitalsApi.list() });
  const debtQ = useQuery({ queryKey: ["panel-debtors", 6], queryFn: () => paymentsApi.debtors(6) });
  const ovQ = useQuery({ queryKey: ["payments-overview"], queryFn: () => paymentsApi.overview() });
  const S: any = statsQ.data ?? {};
  const H: any[] = useMemo(() => (Array.isArray(hospQ.data) ? hospQ.data : []), [hospQ.data]);
  const trend: { period: string; amount: number; collected: number }[] = S.trend ?? [];
  const now = new Date();
  const curPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const active = H.filter((h) => h.isActive && !h.isBlocked);
  const empTotal = H.reduce((s, h) => s + n(h._count?.employees), 0);
  const newThisMonth = H.filter((h) => String(h.createdAt ?? "").startsWith(curPeriod)).length;
  const mrr = n(S.mrr), prev = trend.length > 1 ? trend[trend.length - 2].amount : 0;
  const d = prev ? ((mrr - prev) / prev) * 100 : 0;
  const counts = S.paymentStatusCounts ?? {};
  const ov: any[] = Array.isArray(ovQ.data) ? ovQ.data : [];
  const ovById = new Map(ov.map((o) => [o.id, o]));
  const setup = ov.filter((o) => n(o.employeeCount) === 0).length;
  const statusCounts: Record<string, number> = { PAID: n(counts.PAID), PENDING: n(counts.PENDING), OVERDUE: n(counts.OVERDUE), ...(setup ? { SETUP: setup } : {}) };
  const statusTotal = Object.values(statusCounts).reduce((a, b) => a + b, 0) || 1;
  const debtors: any[] = ((debtQ.data as any[]) ?? []).filter((h) => n(h.consecutiveUnpaidMonths) > 0 && n(h.expectedAmountPerMonth) > 0);
  const churn: any[] = S.churn ?? [];
  const roles: { role: string; count: number }[] = S.roleDistribution ?? [];
  const roleCount = (r: string) => n(roles.find((x) => x.role === r)?.count);
  const roleMax = Math.max(1, ...ROLES.map(([r]) => roleCount(r)));
  const recent = [...H].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).slice(0, 6);
  const spark = trend.map((t) => t.amount), smx = Math.max(1, ...spark);
  const sparkPts = spark.map((v, i) => `${(i / Math.max(1, spark.length - 1)) * 100},${36 - (v / smx) * 32}`).join(" ");
  const loading = statsQ.isLoading || hospQ.isLoading;

  const csv = () => {
    const rows = [["Davr", "Tan olingan", "Yig'ilgan"], ...trend.map((t) => [t.period, t.amount, t.collected])];
    const blob = new Blob(["﻿" + rows.map((r) => r.join(";")).join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `Platforma MRR ${curPeriod}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const K = [
    { l: "Oylik daromad (MRR)", v: mrr, f: (x: number) => `${mshort(x)} so‘m`, I: TrendingUp, ic: "bg-[var(--brand-soft)] text-[var(--brand-strong)]",
      ft: <><span className={cn("inline-flex items-center gap-[3px] font-semibold tabular-nums", d > 0 ? "text-[var(--success-strong)]" : d < 0 ? "text-[var(--danger-strong)]" : "text-[var(--text-muted)]")}>{d >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}{Math.abs(d).toFixed(1).replace(".", ",")}%</span> o‘tgan oyga nisbatan</>,
      spark: true },
    { l: "Yillik daromad (ARR)", v: n(S.arr), f: (x: number) => `${mshort(x)} so‘m`, I: CalendarRange, ic: "bg-[var(--bg-soft)] text-[var(--text-primary)]", ft: "MRR × 12" },
    { l: "Faol muassasalar", v: active.length, f: (x: number) => String(Math.round(x)), I: Building2, ic: "bg-[var(--success-soft)] text-[var(--success-strong)]",
      ft: newThisMonth ? <><span className="font-semibold text-[var(--success-strong)]">+{newThisMonth}</span> shu oy qo‘shildi</> : `${H.length - active.length} ta faol emas` },
    { l: "Faol foydalanuvchilar", v: n(S.activeUsersCount), f: (x: number) => String(Math.round(x)), I: UserCheck, ic: "bg-[var(--bg-soft)] text-[var(--text-primary)]", ft: "so‘nggi 7 kunda kirgan" },
    { l: "Joriy oy qoldig‘i", v: n(S.currentMonthOutstanding), f: (x: number) => `${mshort(x)} so‘m`, I: Hourglass, ic: "bg-[var(--warning-soft)] text-[var(--warning-strong)]",
      ft: `${n(counts.PENDING) + n(counts.OVERDUE)} ta muassasa to‘lamagan`, warn: true },
  ];

  return (
    <>
      <section className="card oc-row flex flex-wrap items-center gap-3 px-[18px] py-3.5">
        <div>
          <b className="text-[15px] font-semibold">{OY[now.getMonth()]} {now.getFullYear()} — platforma holati</b>
          <div className="text-[13px] text-[var(--text-muted)]">{H.length} muassasa · {groupThousands(empTotal)} faol xodim · narxlar: Start / Biznes / Korporativ</div>
        </div>
        <span className="flex-1" />
        <div className="flex gap-1 rounded-[14px] bg-[var(--bg-soft)] p-1" role="group" aria-label="Davr">
          {[6, 8, 12].map((m) => (
            <button key={m} type="button" aria-pressed={months === m} onClick={() => setMonths(m)}
              className={cn("h-8 rounded-[10px] px-3 text-[13px] font-semibold transition-colors", months === m ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-card" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]")}>{m} oy</button>
          ))}
        </div>
        <button type="button" onClick={csv} disabled={!trend.length} className="btn-secondary !min-h-9 !px-3 !text-[13px]"><Download className="h-4 w-4" />CSV</button>
      </section>

      <section className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3.5">
        {K.map((k, i) => (
          <div key={k.l} className="card oc-row flex flex-col gap-1.5 px-[18px] py-4" style={{ animationDelay: `${i * 40}ms` }}>
            <div className="flex items-center justify-between text-[12.5px] font-medium text-[var(--text-muted)]">{k.l}<span className={cn("grid h-8 w-8 place-items-center rounded-[10px]", k.ic)}><k.I className="h-4 w-4" /></span></div>
            <div className={cn("text-[24px] font-semibold tracking-[-.02em] tabular-nums", k.warn && k.v > 0 && "text-[var(--warning-strong)]")}>{loading ? "—" : <CountUp value={k.v} fmt={k.f} />}</div>
            {k.spark && spark.length > 1 && (
              <svg viewBox="0 0 100 38" preserveAspectRatio="none" className="h-8 w-full" aria-hidden><polyline points={sparkPts} fill="none" stroke="var(--brand)" strokeWidth={2} vectorEffect="non-scaling-stroke" /></svg>
            )}
            <div className="text-xs text-[var(--text-muted)]">{k.ft}</div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card delay={120} title="Oylik daromad dinamikasi (MRR)" sub="Tan olingan daromad va amalda yig‘ilgan to‘lovlar"
          right={<div className="flex items-center gap-3.5 text-xs text-[var(--text-muted)]">
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px] bg-[var(--brand)]" />Tan olingan</span>
            <span className="flex items-center gap-1.5"><i className="h-0.5 w-3 bg-[var(--text-primary)]" />Yig‘ilgan</span>
          </div>}>
          {statsQ.isLoading ? <div className="h-[250px] animate-pulse rounded-[12px] bg-[var(--bg-soft)]" /> : <MrrChart trend={trend} />}
        </Card>
        <Card delay={160} title="To‘lov holati" sub={`${OY[now.getMonth()]} ${now.getFullYear()} · ${active.length} ta faol muassasa`} right={<GhostLink href="/panel/payments">Batafsil</GhostLink>}>
          <div className="flex items-baseline gap-2">
            <b className="text-[30px] font-semibold leading-none tracking-[-.02em] tabular-nums">{loading ? "—" : <CountUp value={n(S.currentMonthOutstanding)} fmt={(x) => `${mshort(x)} so‘m`} />}</b>
            <span className="text-[12.5px] text-[var(--text-muted)]">joriy oy qoldig‘i</span>
          </div>
          <div className="flex h-3 gap-[3px] overflow-hidden rounded-full bg-[var(--bg-soft)]">
            {Object.entries(statusCounts).filter(([, c]) => c).map(([k, c]) => <i key={k} className="lv-grow block h-full" style={{ width: `${(c / statusTotal) * 100}%`, background: ST[k][1] }} />)}
          </div>
          <div className="flex flex-col gap-1">
            {Object.entries(statusCounts).filter(([, c]) => c).map(([k, c]) => (
              <Link key={k} href="/panel/payments" className="grid grid-cols-[12px_minmax(0,1fr)_auto_auto] items-center gap-2.5 rounded-[12px] p-2.5 font-medium hover:bg-[var(--bg-soft)]">
                <i className="h-2.5 w-2.5 rounded-[3px]" style={{ background: ST[k][1] }} />{ST[k][0]}
                <b className="tabular-nums">{c}</b><span className="min-w-9 text-right text-xs text-[var(--text-muted)]">{Math.round((c / statusTotal) * 100)}%</span>
              </Link>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card delay={200} title="E’tibor talab qiladi" sub="Ketma-ket to‘lanmagan oylar va to‘lovsiz qolgan muassasalar"
          right={<div className="flex gap-1 rounded-[14px] bg-[var(--bg-soft)] p-1" role="tablist">
            {([["debt", "Qarzdorlar", debtors.length], ["churn", "Churn xavfi", churn.length]] as const).map(([k, l, c]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                className={cn("flex h-8 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-semibold", tab === k ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-card" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]")}>
                {l}<em className="not-italic tabular-nums opacity-60">{c}</em>
              </button>
            ))}
          </div>}>
          <div className="flex flex-col" key={tab}>
            {(tab === "debt" ? debtors : churn).length ? (tab === "debt" ? debtors : churn).slice(0, 8).map((h, i) => (
              <div key={h.id} className="oc-row grid grid-cols-[38px_minmax(0,1fr)_auto_auto] items-center gap-3 border-t border-[var(--border)] px-1 py-3 first:border-t-0" style={{ animationDelay: `${i * 40}ms` }}>
                <HospLogo code={h.code} />
                <div className="min-w-0">
                  <b className="block truncate font-semibold">{h.name}</b>
                  <span className="flex items-center gap-1.5 text-[13px] text-[var(--text-muted)]"><span className="font-mono text-xs">{h.code}</span>·
                    {tab === "debt" ? `${h.consecutiveUnpaidMonths} oy ketma-ket to‘lanmagan` : h.reason === "INACTIVE" ? "Faolsizlantirilgan" : "So‘nggi 2 oyda to‘lov yo‘q"}</span>
                </div>
                {tab === "debt" ? (
                  <div className="flex gap-[3px]" aria-label="Oxirgi 6 oy holati">
                    {(h.monthly ?? []).slice(-6).map((m: any) => <i key={m.period} title={`${perLabel(m.period)}: ${ST[m.status]?.[0] ?? m.status}`} className="h-3.5 w-[9px] rounded-[3px]" style={{ background: ST[m.status]?.[1] ?? "var(--bg-soft)" }} />)}
                  </div>
                ) : <span />}
                <div className="text-right font-semibold tabular-nums">
                  {tab === "debt"
                    ? (n(h.totalDebt) ? `${groupThousands(n(h.totalDebt))} so‘m` : <span className={cn("rounded-full px-[9px] py-[3px] text-[11.5px] font-semibold", PILL.PENDING)}>Joriy oy</span>)
                    : <span className={cn("rounded-full px-[9px] py-[3px] text-[11.5px] font-semibold", h.reason === "INACTIVE" ? PILL.SETUP : PILL.OVERDUE)}>{h.reason === "INACTIVE" ? "Faol emas" : "Xavf"}</span>}
                </div>
              </div>
            )) : (
              <div className="flex flex-col items-center px-5 py-10 text-center text-[13px] text-[var(--text-muted)]"><PartyPopper className="mb-2 h-8 w-8 opacity-60" />{tab === "debt" ? "Hammasi joyida — qarzdor muassasa yo‘q" : "Churn xavfidagi muassasa yo‘q"}</div>
            )}
          </div>
        </Card>
        <Card delay={240} title="Foydalanuvchilar rollari" sub={<><b className="text-[var(--text-primary)]">{n(S.activeUsersCount)}</b> nafari so‘nggi 7 kunda kirgan</>}>
          <div className="flex items-baseline gap-2">
            <b className="text-[30px] font-semibold leading-none tracking-[-.02em] tabular-nums">{loading ? "—" : <CountUp value={roleCount("EMPLOYEE")} fmt={(x) => groupThousands(Math.round(x))} />}</b>
            <span className="text-[12.5px] text-[var(--text-muted)]">xodim hisobi (EMPLOYEE)</span>
          </div>
          <div className="flex flex-col gap-2.5">
            {ROLES.map(([r, l], i) => (
              <div key={r} title={r} className="grid grid-cols-[130px_minmax(0,1fr)_40px] items-center gap-3 text-[13px]">
                <span className="truncate">{l}</span>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-soft)]"><i className="lv-grow block h-full rounded-full bg-[var(--brand)]" style={{ width: `${(roleCount(r) / roleMax) * 100}%`, animationDelay: `${i * 40}ms` }} /></div>
                <b className="text-right font-semibold tabular-nums">{roleCount(r)}</b>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <section className="card oc-row overflow-hidden" style={{ animationDelay: "280ms" }}>
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-3 pt-5">
          <div><h3 className="text-[15px] font-semibold">So‘nggi qo‘shilgan muassasalar</h3><p className="mt-0.5 text-xs text-[var(--text-muted)]">Tarif faol xodimlar soniga qarab avtomatik belgilanadi</p></div>
          <GhostLink href="/panel/hospitals">Barcha muassasalar</GhostLink>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead><tr className="border-y border-[var(--border)] text-xs font-semibold text-[var(--text-muted)]">
              {["Muassasa", "Xodimlar", "Tarif", "Oylik to‘lov", "Joriy oy", "Qo‘shilgan"].map((t, i) => <th key={t} className={cn("whitespace-nowrap px-5 py-3", (i === 1 || i === 3) && "text-right")}>{t}</th>)}
            </tr></thead>
            <tbody>
              {recent.map((h, i) => {
                const emp = n(h._count?.employees), p = getStaffPricing(emp), plan = p.negotiated ? "kelishiladi" : p.plan, o = ovById.get(h.id);
                const status = !h.isActive || h.isBlocked ? null : emp === 0 ? "SETUP" : o?.status;
                return (
                  <tr key={h.id} className="oc-row border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg-soft)]" style={{ animationDelay: `${i * 30}ms` }}>
                    <td className="px-5 py-3"><div className="flex items-center gap-3"><HospLogo code={h.code} /><div className="min-w-0"><b className="block font-semibold">{h.name}</b><span className="font-mono text-xs text-[var(--text-muted)]">{h.code}</span></div></div></td>
                    <td className="px-5 py-3 text-right font-semibold tabular-nums">{emp}</td>
                    <td className="px-5 py-3"><span className={cn("whitespace-nowrap rounded-full px-[9px] py-[3px] text-[11.5px] font-semibold", PLAN_CLS[plan])}>{p.negotiated ? "Kelishiladi" : p.planLabel}</span></td>
                    <td className="px-5 py-3 text-right font-semibold tabular-nums">{emp && p.monthlyTotal ? `${groupThousands(p.monthlyTotal)} so‘m` : "—"}</td>
                    <td className="px-5 py-3">{status ? <span className={cn("whitespace-nowrap rounded-full px-[9px] py-[3px] text-[11.5px] font-semibold", PILL[status])}>{ST[status][0].replace(" (0 xodim)", "")}</span>
                      : <span className={cn("rounded-full px-[9px] py-[3px] text-[11.5px] font-semibold", PILL.SETUP)}>{!h.isActive || h.isBlocked ? "Faol emas" : "—"}</span>}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-[13px] text-[var(--text-muted)]">{h.createdAt ? new Date(h.createdAt).toLocaleDateString("ru-RU") : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
