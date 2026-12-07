/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ArrowDownRight, ArrowUpRight, BellRing, CalendarRange, CircleCheck, Clock, Hourglass, PartyPopper, PhoneCall, TrendingUp, UserMinus } from "lucide-react";
import { paymentsApi } from "@/lib/api";
import { getStaffPricing } from "@/lib/pricing";
import { cn, groupThousands } from "@/lib/utils";
import { MrrChart } from "@/components/panel/MrrChart";
import { Pill } from "@/components/panel/ui";

const n = (v: any) => Number(v || 0);
const mshort = (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(2).replace(".", ",")} mlrd` : v >= 1e6 ? `${(v / 1e6).toFixed(1).replace(".", ",")} mln` : v >= 1e3 ? `${Math.round(v / 1e3)} ming` : String(Math.round(v)));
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

export default function PanelSubscriptionsPage() {
  const [months, setMonths] = useState(12);
  const sQ = useQuery({ queryKey: ["panel-platform-stats", months], queryFn: () => paymentsApi.platformStats(months) });
  const ovQ = useQuery({ queryKey: ["payments-overview"], queryFn: () => paymentsApi.overview() });
  const S: any = sQ.data ?? {};
  const trend: { period: string; amount: number; collected: number }[] = S.trend ?? [];
  const ovById = useMemo(() => new Map(((ovQ.data as any[]) ?? []).map((o) => [o.id, o])), [ovQ.data]);
  const churn: any[] = (S.churn ?? []).map((h: any) => {
    const o = ovById.get(h.id), emp = n(o?.employeeCount), p = getStaffPricing(emp);
    return { ...h, emp, exp: n(o?.expectedAmount), plan: p.negotiated ? "Kelishiladi" : p.planLabel };
  });
  const mrr = n(S.mrr), prev = trend.length > 1 ? trend[trend.length - 2].amount : 0, d = prev ? ((mrr - prev) / prev) * 100 : 0;
  const counts = S.paymentStatusCounts ?? {};
  const tot = n(counts.PAID) + n(counts.PENDING) + n(counts.OVERDUE) || 1;
  const rec = trend.reduce((s, t) => s + t.amount, 0), col = trend.reduce((s, t) => s + t.collected, 0);
  const risk = churn.reduce((s, h) => s + h.exp, 0);
  const loading = sQ.isLoading;

  const K = [
    { l: "Haqiqiy MRR", v: mrr, f: (x: number) => `${mshort(x)} so‘m`, I: TrendingUp, ic: "bg-[var(--brand-soft)] text-[var(--brand-strong)]",
      ft: <><span className={cn("inline-flex items-center gap-[3px] font-semibold tabular-nums", d >= 0 ? "text-[var(--success-strong)]" : "text-[var(--danger-strong)]")}>{d >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}{Math.abs(d).toFixed(1).replace(".", ",")}%</span> o‘tgan oyga nisbatan</> },
    { l: "ARR proyeksiyasi", v: n(S.arr), f: (x: number) => `${mshort(x)} so‘m`, I: CalendarRange, ic: "bg-[var(--bg-soft)] text-[var(--text-primary)]", ft: "Joriy MRR × 12" },
    { l: "Joriy oy qoldig‘i", v: n(S.currentMonthOutstanding), f: (x: number) => `${mshort(x)} so‘m`, I: Hourglass, ic: "bg-[var(--warning-soft)] text-[var(--warning-strong)]", ft: `${n(counts.PENDING) + n(counts.OVERDUE)} ta muassasa to‘lamagan` },
    { l: "Churn xavfi", v: n(S.churnCount ?? churn.length), f: (x: number) => String(Math.round(x)), I: UserMinus, ic: "bg-[var(--danger-soft)] text-[var(--danger-strong)]", ft: `${mshort(risk)} so‘m/oy daromad xavf ostida` },
  ];

  return (
    <>
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {K.map((k, i) => (
          <div key={k.l} className="card oc-row flex flex-col gap-1.5 px-[18px] py-4" style={{ animationDelay: `${i * 40}ms` }}>
            <div className="flex items-center justify-between text-[12.5px] font-medium text-[var(--text-muted)]">{k.l}<span className={cn("grid h-8 w-8 place-items-center rounded-[10px]", k.ic)}><k.I className="h-4 w-4" /></span></div>
            <div className="truncate text-[24px] font-semibold tracking-[-.02em] tabular-nums">{loading ? "—" : <CountUp value={k.v} fmt={k.f} />}</div>
            <div className="text-xs text-[var(--text-muted)]">{k.ft}</div>
          </div>
        ))}
      </section>

      <section className="card oc-row flex flex-col gap-4 p-5" style={{ animationDelay: "120ms" }}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h3 className="text-[15px] font-semibold">MRR dinamikasi</h3>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">Davr bo‘yicha yig‘ish samaradorligi: {rec ? Math.round((col / rec) * 100) : 0}% · jami tan olingan {mshort(rec)} so‘m</p></div>
          <div className="flex flex-wrap items-center gap-3.5">
            <div className="flex items-center gap-3.5 text-xs text-[var(--text-muted)]">
              <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px] bg-[var(--brand)]" />Tan olingan</span>
              <span className="flex items-center gap-1.5"><i className="h-0.5 w-3 bg-[var(--text-primary)]" />Yig‘ilgan</span>
            </div>
            <select value={months} onChange={(e) => setMonths(Number(e.target.value))} aria-label="Davr" className="input-field !h-9 !min-h-0 !w-auto !py-0">
              <option value={6}>Oxirgi 6 oy</option><option value={12}>Oxirgi 12 oy</option><option value={24}>Oxirgi 24 oy</option>
            </select>
          </div>
        </div>
        {loading ? <div className="h-[260px] animate-pulse rounded-[12px] bg-[var(--bg-soft)]" /> : <MrrChart trend={trend} height={260} />}
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {([["PAID", "To‘langan", CircleCheck, "var(--success)"], ["PENDING", "Kutilmoqda", Clock, "var(--warning)"], ["OVERDUE", "Muddati o‘tgan", AlertCircle, "var(--danger)"]] as const).map(([k, l, I, c], j) => (
          <Link key={k} href="/panel/payments" className="card oc-row flex flex-col gap-2 px-4 py-3.5 transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-lg" style={{ animationDelay: `${160 + j * 40}ms` }}>
            <span className="flex items-center justify-between text-[12.5px] font-medium text-[var(--text-muted)]">{l}<I className="h-4 w-4" /></span>
            <b className="text-[26px] font-semibold leading-none tracking-[-.02em] tabular-nums">{loading ? "—" : n(counts[k])}</b>
            <span className="h-1 overflow-hidden rounded-full bg-[var(--bg-soft)]"><i className="lv-grow block h-full rounded-full" style={{ width: `${(n(counts[k]) / tot) * 100}%`, background: c }} /></span>
          </Link>
        ))}
      </section>

      <section className="card oc-row overflow-hidden" style={{ animationDelay: "200ms" }}>
        <div className="px-5 pb-3 pt-5"><h3 className="text-[15px] font-semibold">Churn xavfi</h3>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">Faolsizlantirilgan yoki so‘nggi 2 oyda to‘lov qilmagan muassasalar (yillik to‘lovchilar hisobga olinmaydi)</p></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead><tr className="border-y border-[var(--border)] text-xs font-semibold text-[var(--text-muted)]">
              {["Kod", "Muassasa", "Oylik daromad", "Sabab", "Tavsiya"].map((t, i) => <th key={t} className={cn("whitespace-nowrap px-5 py-3", i === 2 && "text-right")}>{t}</th>)}
            </tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={5} className="px-5 py-3"><div className="h-20 animate-pulse rounded-[10px] bg-[var(--bg-soft)]" /></td></tr>
                : churn.length ? churn.map((h, i) => {
                  const inactive = h.reason === "INACTIVE";
                  return (
                    <tr key={h.id} className="oc-row border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg-soft)]" style={{ animationDelay: `${i * 30}ms` }}>
                      <td className="px-5 py-3 font-mono text-xs text-[var(--text-muted)]">{h.code}</td>
                      <td className="px-5 py-3"><div className="flex items-center gap-3"><HospLogo code={h.code} /><div className="min-w-0"><b className="block font-semibold">{h.name}</b><span className="text-[13px] text-[var(--text-muted)]">{h.emp} xodim · {h.plan}</span></div></div></td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums">{h.exp ? `${groupThousands(h.exp)} so‘m` : "—"}</td>
                      <td className="px-5 py-3"><Pill className={inactive ? "bg-[var(--bg-soft)] text-[var(--text-muted)]" : "bg-[var(--danger-soft)] text-[var(--danger-strong)]"}>{inactive ? "Faolsizlantirilgan" : "2 oy to‘lovsiz"}</Pill></td>
                      <td className="px-5 py-3">
                        <Link href={inactive ? "/panel/hospitals" : "/panel/payments"} className="inline-flex items-center gap-1.5 rounded-[9px] px-2.5 py-1.5 text-[12.5px] font-semibold text-[var(--brand-strong)] hover:bg-[var(--brand-soft)]">
                          {inactive ? <PhoneCall className="h-4 w-4" /> : <BellRing className="h-4 w-4" />}{inactive ? "Bog‘lanib, qayta faollashtirish" : "To‘lov holatini ko‘rish"}
                        </Link>
                      </td>
                    </tr>
                  );
                }) : <tr><td colSpan={5}><div className="flex flex-col items-center px-5 py-12 text-center text-[13px] text-[var(--text-muted)]"><PartyPopper className="mb-2 h-8 w-8 opacity-60" />Churn xavfi yo‘q</div></td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
