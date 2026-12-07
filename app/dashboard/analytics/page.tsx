/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { ArrowDownRight, ArrowUpRight, Info, Sunrise, Table2 } from "lucide-react";
import { Topbar } from "@/components/layout/Topbar";
import { dashboardApi, hospitalsApi, photoThumbUrl } from "@/lib/api";
import { cn, getAvatarColor, getInitials, groupThousands, isSuperLike } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import { StatePanel } from "@/components/ui";

const MN = ["Yan", "Fev", "Mar", "Apr", "May", "Iyn", "Iyl", "Avg", "Sen", "Okt", "Noy", "Dek"];
const MF = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"];
const LEAVE: Record<string, string> = { VACATION: "Yillik ta’til", SICK: "Kasallik", PERSONAL: "Shaxsiy sabab", MATERNITY: "Tug‘ruq ta’tili", UNPAID: "Haqsiz ta’til" };
const n = (v: any) => Number(v || 0);
const fmt = (v: number) => groupThousands(Math.round(v));
const mln = (v: number) => `${(v / 1e6).toFixed(Math.abs(v) >= 1e8 ? 0 : 1).replace(".", ",")} mln`;
const p2 = (h: number) => String(h).padStart(2, "0");
const mOf = (k: string) => Number(k.split("-")[1]) - 1;
const isNow = (k: string) => k === dayjs().format("YYYY-MM");

// ─── Grafik qobig'i: kenglik o'lchash + tooltip ──────────────────────────────

type Tip = { x: number; y: number; node: React.ReactNode } | null;
function ChartBox({ height, label, children }: { height: number; label: string; children: (w: number, tip: (e: React.MouseEvent, node: React.ReactNode) => void, off: () => void) => React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const [t, setT] = useState<Tip>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const tip = (e: React.MouseEvent, node: React.ReactNode) => {
    const r = ref.current!.getBoundingClientRect();
    setT({ x: e.clientX - r.left, y: e.clientY - r.top, node });
  };
  return (
    <div ref={ref} className="relative" style={{ height }} role="img" aria-label={label}>
      {w > 0 && children(w, tip, () => setT(null))}
      {t && (
        <div className="pointer-events-none absolute z-10 min-w-[160px] rounded-[12px] border border-[var(--border)] bg-[var(--bg-card)] px-3 py-2 text-xs leading-relaxed shadow-lg"
          style={{ left: Math.min(t.x + 12, w - 190), top: Math.max(0, t.y - 70) }}>{t.node}</div>
      )}
    </div>
  );
}
const AX = "fill-[var(--text-muted)] text-[11px] font-medium tabular-nums";

function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setV(value); return; }
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 700);
      setV(Math.round(value * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{fmt(v)}{suffix}</>;
}

function Avatar({ name, photo }: { name: string; photo?: string | null }) {
  const src = photo ? photoThumbUrl(photo) : undefined;
  return src ? <img src={src} alt={name} className="h-8 w-8 rounded-full object-cover" loading="lazy" />
    : <span className={cn("grid h-8 w-8 place-items-center rounded-full text-[11px] font-semibold text-white", getAvatarColor(name))}>{getInitials(name)}</span>;
}

const Skel = ({ h }: { h: number }) => <div className="animate-pulse rounded-[12px] bg-[var(--bg-soft)]" style={{ height: h }} />;
const Card = ({ title, sub, right, children, delay = 0 }: { title: string; sub?: React.ReactNode; right?: React.ReactNode; children: React.ReactNode; delay?: number }) => (
  <section className="card oc-row flex min-w-0 flex-col gap-3 px-5 py-[18px]" style={{ animationDelay: `${delay}ms` }}>
    <header className="flex flex-wrap items-start justify-between gap-2.5">
      <div><h2 className="text-[15px] font-semibold">{title}</h2>{sub && <p className="mt-0.5 text-xs text-[var(--text-muted)]">{sub}</p>}</div>
      {right}
    </header>
    {children}
  </section>
);
function TableView({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <details className="text-xs">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"><Table2 className="h-3.5 w-3.5" />Jadval ko‘rinishi</summary>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full tabular-nums">
          <thead><tr className="text-[var(--text-muted)]">{head.map((h, i) => <th key={h} className={cn("whitespace-nowrap border-b border-[var(--border)] px-2 py-1.5 font-semibold", i ? "text-right" : "text-left")}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={cn("whitespace-nowrap border-b border-[var(--border)] px-2 py-1.5", j ? "text-right" : "text-left")}>{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </details>
  );
}
const seg = (on: boolean) => cn("h-8 rounded-[10px] px-[13px] text-[13px] font-semibold transition-colors", on ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-card" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]");

// ─── SAHIFA ────────────────────────────────────────────────────────────────────

export default function AnalyticsPage() {
  const { user, selectedHospital } = useAuthStore();
  const superLike = isSuperLike(user?.role);
  const [hid, setHid] = useState<string>(selectedHospital?.id ?? "");
  const tHid = superLike ? hid || undefined : undefined;
  const [N, setN] = useState(6);
  const [rt, setRt] = useState<"topPerformers" | "mostAbsent" | "mostLate">("topPerformers");
  const prev = dayjs().subtract(1, "month");

  const hospQ = useQuery({ queryKey: ["hospitals"], queryFn: () => hospitalsApi.list(), enabled: superLike });
  const monQ = useQuery({ queryKey: ["analytics-monthly", N, tHid], queryFn: () => dashboardApi.analyticsMonthly({ months: N, targetHospitalId: tHid }) });
  const payQ = useQuery({ queryKey: ["analytics-payroll", N, tHid], queryFn: () => dashboardApi.analyticsPayrollTrend({ months: N, targetHospitalId: tHid }) });
  const perfQ = useQuery({ queryKey: ["analytics-performance", prev.month(), prev.year(), tHid], queryFn: () => dashboardApi.analyticsPerformance({ month: prev.month() + 1, year: prev.year(), limit: 10, targetHospitalId: tHid }) });
  const lvQ = useQuery({ queryKey: ["analytics-leaves", tHid], queryFn: () => dashboardApi.analyticsLeaves({ year: dayjs().year(), targetHospitalId: tHid }) });
  const hmQ = useQuery({ queryKey: ["analytics-heatmap", tHid], queryFn: () => dashboardApi.analyticsCheckinHeatmap({ days: 30, targetHospitalId: tHid }) });

  const M: any[] = Array.isArray(monQ.data) ? monQ.data : [];
  const P: any[] = Array.isArray(payQ.data) ? payQ.data : [];
  const HM: any[] = Array.isArray(hmQ.data) ? hmQ.data : [];
  const allErr = [monQ, payQ, perfQ, lvQ, hmQ].every((q) => q.isError);

  // KPI: joriy oy to'liq emas — o'tgan to'liq oy, undan oldingisi bilan solishtiriladi
  const filled = (d: any) => (d && n(d.present) + n(d.absent) > 0 ? d : undefined);
  const b = filled(M[M.length - 2]);
  const a = filled(M[M.length - 3]);
  const pb = P.length >= 2 ? P[P.length - 2] : undefined;
  const pa = P.length >= 3 ? P[P.length - 3] : undefined;
  const delta = (x: number, y: number | undefined, inv: boolean, unit: "pp" | "n" | "mln") => {
    if (y == null) return null;
    const d = x - y, good = inv ? d < 0 : d > 0, I = d >= 0 ? ArrowUpRight : ArrowDownRight;
    return (
      <span className={cn("mt-1 inline-flex items-center gap-[3px] text-xs font-semibold", d === 0 ? "text-[var(--text-muted)]" : good ? "text-[var(--success-strong)]" : "text-[var(--danger-strong)]")}>
        <I className="h-[13px] w-[13px]" />{d > 0 ? "+" : ""}{unit === "mln" ? mln(d) : unit === "pp" ? `${d} p.p.` : fmt(d)}
        <span className="ml-1 font-medium text-[var(--text-muted)]">{a ? MN[mOf(a.month)] : ""}ga nisbatan</span>
      </span>
    );
  };
  const kpis = [
    { l: "Davomat darajasi (o‘tgan oy)", v: b ? <CountUp value={n(b.attendanceRate)} suffix="%" /> : "—", d: b && delta(n(b.attendanceRate), a && n(a.attendanceRate), false, "pp") },
    { l: "Uzrsiz kechikishlar", v: b ? <CountUp value={n(b.late)} /> : "—", d: b && delta(n(b.late), a && n(a.late), true, "n") },
    { l: "Kelmagan kunlar", v: b ? <CountUp value={n(b.absent)} /> : "—", d: b && delta(n(b.absent), a && n(a.absent), true, "n") },
    { l: "Sof maosh fondi", v: pb ? mln(n(pb.netSalary)) : "—", d: pb && delta(n(pb.netSalary), pa && n(pa.netSalary), false, "mln") },
  ];

  // Reyting
  const perf: any = perfQ.data ?? {};
  const RK: any[] = perf[rt] ?? [];
  const rv = (r: any) => (rt === "topPerformers" ? n(r.attendanceRate) : rt === "mostAbsent" ? n(r.absent) : n(r.totalLateMin));
  const rmax = Math.max(1, ...RK.map(rv));
  const rlo = Math.min(90, ...RK.map((r) => n(r.attendanceRate) - 2));
  const leaves: any = lvQ.data ?? {};
  const LT: any[] = (leaves.byType ?? []).filter((t: any) => n(t.total) > 0 || n(t.approved) > 0);
  const LM: any[] = leaves.monthlyApproved ?? [];
  const ltMax = Math.max(1, ...LT.map((t) => n(t.approved)));

  return (
    <div className="min-h-screen">
      <Topbar title="Chuqur tahlil" subtitle="Davomat, maosh fondi va ta’tillar — oylar kesimida" />
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 p-4 lg:p-6">
        <section className="card oc-row flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex gap-1 rounded-[14px] bg-[var(--bg-soft)] p-1" role="group" aria-label="Davr">
              {[3, 6, 12].map((m) => <button key={m} type="button" aria-pressed={N === m} onClick={() => setN(m)} className={seg(N === m)}>{m} oy</button>)}
            </div>
            {superLike && (
              <select value={hid} onChange={(e) => setHid(e.target.value)} className="input-field !h-10 !w-auto min-w-[180px]" aria-label="Shifoxona">
                <option value="">Barcha shifoxonalar</option>
                {((hospQ.data as any[]) ?? []).map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
              </select>
            )}
          </div>
          <span className="flex items-center gap-2 text-[12.5px] text-[var(--text-muted)]"><Info className="h-[15px] w-[15px]" />Faqat uzrsiz kechikishlar hisoblanadi · Toshkent vaqti</span>
        </section>

        {allErr ? (
          <StatePanel kind="error" title="Tahlil ma'lumotlarini yuklab bo‘lmadi" actionLabel="Qayta urinish" onAction={() => [monQ, payQ, perfQ, lvQ, hmQ].forEach((q) => void q.refetch())} />
        ) : (
          <>
            <div className="oc-row grid grid-cols-2 gap-3 lg:grid-cols-4" style={{ animationDelay: "40ms" }}>
              {kpis.map((k) => (
                <div key={k.l} className="card px-[18px] py-4">
                  <small className="text-xs text-[var(--text-muted)]">{k.l}</small>
                  <b className="mt-1 block whitespace-nowrap text-[26px] font-bold tabular-nums">{monQ.isLoading || payQ.isLoading ? "—" : k.v}</b>
                  {k.d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
              <Card title="Davomat darajasi" sub="Kelganlar ÷ (kelganlar + kelmaganlar), oy bo‘yicha" delay={80}>
                {monQ.isLoading ? <Skel h={230} /> : monQ.isError ? <StatePanel kind="error" title="Yuklanmadi" actionLabel="Qayta" onAction={() => void monQ.refetch()} /> : !M.length ? <p className="py-16 text-center text-[13px] text-[var(--text-muted)]">Ma’lumot yo‘q</p> : (
                  <>
                    <ChartBox height={230} label="Davomat darajasi chizig‘i">
                      {(W, tip, off) => {
                        const H = 230, pl = 40, pr = 16, pt = 22, pbm = 28;
                        // Davomat yozuvi yo'q oy (tizim ulanmagan) — 0% emas, uzilish: chiziq va shkala faqat ma'lumotli oylardan
                        const has = (d: any) => n(d.present) + n(d.absent) > 0;
                        const rates = M.filter(has).map((d) => n(d.attendanceRate));
                        const lo = rates.length ? Math.max(0, Math.min(90, Math.floor(Math.min(...rates) / 2) * 2 - 2)) : 90, hi = 100;
                        const tstep = [2, 4, 5, 10, 20, 25].find((s) => (hi - lo) / s <= 5) ?? 25;
                        const ticks: number[] = [];
                        for (let v = hi; v >= lo; v -= tstep) ticks.push(v);
                        const step = M.length > 1 ? (W - pl - pr) / (M.length - 1) : 0;
                        const x = (i: number) => pl + i * step, y = (v: number) => pt + ((hi - v) / (hi - lo)) * (H - pt - pbm);
                        const segs: number[][] = [];
                        M.forEach((d, i) => { if (!has(d)) return; const s = segs[segs.length - 1]; if (s && s[s.length - 1] === i - 1) s.push(i); else segs.push([i]); });
                        const line = (s: number[]) => "M" + s.map((i) => `${x(i)},${y(n(M[i].attendanceRate))}`).join("L");
                        const valid = M.map((d, i) => (has(d) ? i : -1)).filter((i) => i >= 0);
                        const hl = [...valid].reverse().find((i) => i <= M.length - 2) ?? valid[valid.length - 1] ?? -1;
                        return (
                          <svg width={W} height={H} className="overflow-visible" onMouseLeave={off}>
                            {ticks.map((v) => <g key={v}><line x1={pl} x2={W - pr} y1={y(v)} y2={y(v)} stroke="var(--border)" /><text x={pl - 8} y={y(v) + 4} textAnchor="end" className={AX}>{v}%</text></g>)}
                            {segs.map((s) => <path key={`a${s[0]}`} d={`${line(s)}L${x(s[s.length - 1])},${H - pbm}L${x(s[0])},${H - pbm}Z`} fill="var(--brand)" className="spark-area" style={{ fillOpacity: 0.1 }} />)}
                            {segs.map((s) => <path key={`l${s[0]}`} d={line(s)} pathLength={1} fill="none" stroke="var(--brand)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="spark-line" />)}
                            {M.map((d, i) => <text key={d.month} x={x(i)} y={H - 8} textAnchor="middle" className={AX}>{MN[mOf(d.month)]}{isNow(d.month) ? "*" : ""}</text>)}
                            {M.map((d, i) => has(d)
                              ? <circle key={i} cx={x(i)} cy={y(n(d.attendanceRate))} r={i >= M.length - 2 ? 4.5 : 3.5} fill="var(--brand)" stroke="var(--bg-card)" strokeWidth={2} className="spark-dot" />
                              : <text key={i} x={x(i)} y={H - pbm - 8} textAnchor="middle" className={AX}>ma’lumot yo‘q</text>)}
                            {hl >= 0 && <text x={x(hl)} y={y(n(M[hl].attendanceRate)) - 11} textAnchor="middle" className="fill-[var(--text-primary)] text-[11px] font-semibold">{n(M[hl].attendanceRate)}%</text>}
                            {M.map((d, i) => (
                              <rect key={i} x={x(i) - (step || W) / 2} y={0} width={step || W} height={H} fill="transparent" className="cursor-crosshair"
                                onMouseMove={(e) => tip(e, <><b>{MF[mOf(d.month)]} {d.month.slice(0, 4)}{isNow(d.month) ? " (davom etmoqda)" : ""}</b><br />{has(d) ? <>Davomat: <b>{n(d.attendanceRate)}%</b><br />Keldi: {fmt(n(d.present))} · Kelmadi: {fmt(n(d.absent))}<br />Uzrsiz kechikish: {fmt(n(d.late))} · Erta ketish: {fmt(n(d.earlyLeave))}</> : "Bu oy uchun davomat yozuvi yo‘q"}</>)} />
                            ))}
                          </svg>
                        );
                      }}
                    </ChartBox>
                    <TableView head={["Oy", "Davomat", "Keldi", "Kelmadi", "Kechikish", "Erta ketish"]}
                      rows={M.map((d) => [`${MF[mOf(d.month)]} ${d.month.slice(0, 4)}`, n(d.present) + n(d.absent) ? `${n(d.attendanceRate)}%` : "—", fmt(n(d.present)), fmt(n(d.absent)), fmt(n(d.late)), fmt(n(d.earlyLeave))])} />
                  </>
                )}
              </Card>

              <Card title="Kelish vaqti" sub="So‘nggi 30 kun · check-in soatlari bo‘yicha" delay={120}>
                {hmQ.isLoading ? <Skel h={200} /> : hmQ.isError ? <StatePanel kind="error" title="Yuklanmadi" actionLabel="Qayta" onAction={() => void hmQ.refetch()} /> : (() => {
                  const tot = HM.reduce((s, d) => s + n(d.count), 0);
                  if (!tot) return <p className="py-16 text-center text-[13px] text-[var(--text-muted)]">So‘nggi 30 kunda check-in yo‘q</p>;
                  const H2 = HM.filter((d) => d.hour >= 5 && d.hour <= 22);
                  const pk = HM.reduce((m, d) => (n(d.count) > n(m.count) ? d : m), HM[0]);
                  const ev = HM.filter((d) => d.hour >= 18 && d.hour <= 21).reduce((s, d) => s + n(d.count), 0);
                  const pct = (v: number) => Math.round((v / tot) * 100);
                  return (
                    <>
                      <ChartBox height={200} label="Check-in soatlari taqsimoti">
                        {(W, tip, off) => {
                          const H = 200, pl = 30, pr = 6, pt = 20, pbm = 24, mx = Math.max(1, ...H2.map((d) => n(d.count)));
                          const step = (W - pl - pr) / H2.length, bw = Math.max(6, step - 4), y = (v: number) => pt + (1 - v / mx) * (H - pt - pbm);
                          return (
                            <svg width={W} height={H} className="overflow-visible" onMouseLeave={off}>
                              <line x1={pl} x2={W - pr} y1={H - pbm} y2={H - pbm} stroke="var(--border)" />
                              <g className="group/h">
                                {H2.map((d, i) => {
                                  const x0 = pl + i * step + (step - bw) / 2, c = n(d.count), isPk = d.hour === pk.hour;
                                  return (
                                    <g key={d.hour} className="[&:hover>rect:first-child]:!opacity-100 group-hover/h:[&>rect:first-child]:opacity-35">
                                      <rect x={x0} y={y(c)} width={bw} height={Math.max(c ? 2 : 0, H - pbm - y(c))} rx={3} fill={isPk ? "var(--brand-strong)" : "var(--brand)"} className="ct-grow transition-opacity" style={{ animationDelay: `${i * 25}ms` }} />
                                      {d.hour % 3 === 0 && <text x={x0 + bw / 2} y={H - 7} textAnchor="middle" className={AX}>{p2(d.hour)}</text>}
                                      {isPk && <text x={x0 + bw / 2} y={y(c) - 7} textAnchor="middle" className="fill-[var(--text-primary)] text-[11px] font-semibold">{pct(c)}%</text>}
                                      <rect x={pl + i * step} y={0} width={step} height={H} fill="transparent" className="cursor-crosshair"
                                        onMouseMove={(e) => tip(e, <><b>{p2(d.hour)}:00 – {p2(d.hour)}:59</b><br />{fmt(c)} ta check-in ({((c / tot) * 100).toFixed(1).replace(".", ",")}%)</>)} />
                                    </g>
                                  );
                                })}
                              </g>
                            </svg>
                          );
                        }}
                      </ChartBox>
                      <div className="flex items-start gap-2.5 rounded-[12px] bg-[var(--bg-soft)] px-3 py-2.5 text-[12.5px] leading-normal">
                        <Sunrise className="mt-px h-4 w-4 flex-shrink-0 text-[var(--brand-strong)]" />
                        <span>Check-in’larning <b className="font-semibold">{pct(n(pk.count))}%</b> — {p2(pk.hour)}:00–{p2(pk.hour)}:59 oralig‘ida.{ev > 0 && <> Kechki 18–21 cho‘qqisi ({pct(ev)}%) — tungi smenalar.</>}</span>
                      </div>
                    </>
                  );
                })()}
              </Card>
            </div>

            <Card title="Maosh fondi" sub="Hisoblangan sof maosh va bazaviy oylik jami" delay={140}
              right={<div className="flex items-center gap-3.5 text-xs text-[var(--text-muted)]">
                <span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-[3px] bg-[var(--brand)]" />Sof maosh</span>
                <span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-[3px] border-[1.5px] border-dashed border-[var(--text-muted)]" />Bazaviy oylik</span>
              </div>}>
              {payQ.isLoading ? <Skel h={240} /> : payQ.isError ? <StatePanel kind="error" title="Yuklanmadi" actionLabel="Qayta" onAction={() => void payQ.refetch()} /> : !P.length ? <p className="py-16 text-center text-[13px] text-[var(--text-muted)]">Ma’lumot yo‘q</p> : (
                <>
                  <ChartBox height={240} label="Maosh fondi ustunlari">
                    {(W, tip, off) => {
                      const H = 240, pl = 56, pr = 10, pt = 16, pbm = 28;
                      const raw = Math.max(1, ...P.map((d) => Math.max(n(d.baseSalary), n(d.netSalary))));
                      const unit = raw > 1e9 ? 5e8 : raw > 2e8 ? 1e8 : 1e7, mx = Math.ceil(raw / unit) * unit;
                      const step = (W - pl - pr) / P.length, bw = Math.min(46, step * 0.5), y = (v: number) => pt + (1 - v / mx) * (H - pt - pbm);
                      return (
                        <svg width={W} height={H} className="group/p overflow-visible" onMouseLeave={off}>
                          {[0, 0.25, 0.5, 0.75, 1].map((t) => <g key={t}><line x1={pl} x2={W - pr} y1={y(t * mx)} y2={y(t * mx)} stroke="var(--border)" /><text x={pl - 8} y={y(t * mx) + 4} textAnchor="end" className={AX}>{t ? `${Math.round((t * mx) / 1e6)} mln` : "0"}</text></g>)}
                          {P.map((d, i) => {
                            const cx = pl + step * i + step / 2, net = n(d.netSalary), base = n(d.baseSalary), lbl = `${MN[mOf(d.month)]}${isNow(d.month) ? "*" : ""}`;
                            if (!net) return <g key={d.month}><text x={cx} y={H - pbm - 8} textAnchor="middle" className={AX}>hisoblanmagan</text><text x={cx} y={H - 8} textAnchor="middle" className={AX}>{lbl}</text></g>;
                            return (
                              <g key={d.month} className="group-hover/p:[&>.ct-b]:opacity-35 [&:hover>.ct-b]:!opacity-100">
                                <rect x={cx - bw / 2 - 3} y={y(base)} width={bw + 6} height={H - pbm - y(base)} rx={5} fill="none" stroke="var(--text-muted)" strokeWidth={1.2} strokeDasharray="3 3" opacity={0.7} />
                                <rect x={cx - bw / 2} y={y(net)} width={bw} height={H - pbm - y(net)} rx={4} fill="var(--brand)" className="ct-b ct-grow transition-opacity" style={{ animationDelay: `${i * 45}ms` }} />
                                <text x={cx} y={H - 8} textAnchor="middle" className={AX}>{lbl}</text>
                                {i === P.length - 2 && <text x={cx} y={y(Math.max(base, net)) - 7} textAnchor="middle" className="fill-[var(--text-primary)] text-[11px] font-semibold">{mln(net)}</text>}
                                <rect x={cx - step / 2} y={0} width={step} height={H} fill="transparent" className="cursor-crosshair"
                                  onMouseMove={(e) => tip(e, <><b>{MF[mOf(d.month)]} {d.month.slice(0, 4)}</b><br />Sof maosh: <b>{fmt(net)} so‘m</b><br />Bazaviy oylik: {fmt(base)}<br />Qo‘shimchalar: +{fmt(n(d.totalBonuses))} · Ushlanmalar: −{fmt(n(d.totalDeductions))}<br />{n(d.employeeCount)} ta hisob-varaq</>)} />
                              </g>
                            );
                          })}
                        </svg>
                      );
                    }}
                  </ChartBox>
                  <TableView head={["Oy", "Sof maosh", "Bazaviy", "Qo‘shimcha", "Ushlanma", "Xodim"]}
                    rows={P.map((d) => n(d.netSalary)
                      ? [`${MF[mOf(d.month)]} ${d.month.slice(0, 4)}`, fmt(n(d.netSalary)), fmt(n(d.baseSalary)), `+${fmt(n(d.totalBonuses))}`, `−${fmt(n(d.totalDeductions))}`, n(d.employeeCount)]
                      : [`${MF[mOf(d.month)]} ${d.month.slice(0, 4)}`, <span key="x" className="text-[var(--text-muted)]">hali hisoblanmagan</span>, "", "", "", ""])} />
                </>
              )}
            </Card>

            <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
              <Card title="Xodimlar reytingi" delay={160}
                sub={`${MF[prev.month()]} ${prev.year()} · ${rt === "topPerformers" ? "davomat foizi bo‘yicha" : rt === "mostAbsent" ? "kelmagan kunlar soni" : "jami uzrsiz kechikish daqiqasi"}`}
                right={<div className="flex gap-1 rounded-[14px] bg-[var(--bg-soft)] p-1" role="tablist">
                  {([["topPerformers", "Intizomli"], ["mostAbsent", "Ko‘p kelmagan"], ["mostLate", "Ko‘p kechikkan"]] as const).map(([k, l]) => (
                    <button key={k} type="button" role="tab" aria-selected={rt === k} onClick={() => setRt(k)} className={seg(rt === k)}>{l}</button>
                  ))}
                </div>}>
                {perfQ.isLoading ? <Skel h={320} /> : perfQ.isError ? <StatePanel kind="error" title="Yuklanmadi" actionLabel="Qayta" onAction={() => void perfQ.refetch()} /> : !RK.length ? <p className="py-12 text-center text-[13px] text-[var(--text-muted)]">Ma’lumot yo‘q</p> : (
                  <div className="flex flex-col gap-0.5" key={rt}>
                    {RK.map((r, i) => {
                      const v = rv(r);
                      const w = rt === "topPerformers" ? Math.max(4, ((v - rlo) / (100 - rlo)) * 100) : (v / rmax) * 100;
                      return (
                        <div key={r.employeeId} className="oc-row grid grid-cols-[22px_32px_minmax(0,1fr)_120px] items-center gap-2.5 rounded-[10px] px-1 py-[7px] hover:bg-[var(--bg-soft)]" style={{ animationDelay: `${i * 30}ms` }}>
                          <em className="text-center text-xs font-bold not-italic tabular-nums text-[var(--text-muted)]">{i + 1}</em>
                          <Avatar name={r.name} photo={r.photoUrl} />
                          <div className="min-w-0">
                            <b className="block truncate text-[13px] font-semibold">{r.name}</b>
                            <small className="block truncate text-[11.5px] text-[var(--text-muted)]">{r.department} · {rt === "topPerformers" ? `${n(r.present)} kun keldi · ${n(r.absent)} kelmagan` : rt === "mostAbsent" ? `davomat ${n(r.attendanceRate)}%` : `${n(r.late)} marta uzrsiz`}</small>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <span className="text-[13px] font-semibold tabular-nums">{fmt(v)}{rt === "topPerformers" ? "%" : rt === "mostAbsent" ? " kun" : " daq"}</span>
                            <div className="h-1.5 w-full rounded-full bg-[var(--bg-soft)]">
                              <i className={cn("lv-grow block h-full rounded-full", rt === "topPerformers" ? "bg-[var(--success)]" : rt === "mostAbsent" ? "bg-[var(--danger)]" : "bg-[var(--warning)]")} style={{ width: `${w}%`, animationDelay: `${i * 30}ms` }} />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>

              <Card title={`Ta’tillar · ${dayjs().year()}`} sub="Turi bo‘yicha tasdiqlangan so‘rovlar" delay={180}>
                {lvQ.isLoading ? <Skel h={280} /> : lvQ.isError ? <StatePanel kind="error" title="Yuklanmadi" actionLabel="Qayta" onAction={() => void lvQ.refetch()} /> : (
                  <>
                    {LT.length ? (
                      <div className="flex flex-col gap-3">
                        {LT.map((t, i) => (
                          <div key={t.type} className="grid grid-cols-[120px_minmax(0,1fr)_36px] items-center gap-x-3 gap-y-0.5 text-[13px]">
                            <span className="truncate">{LEAVE[t.type] ?? t.type}</span>
                            <div className="h-2 rounded-full bg-[var(--bg-soft)]"><i className="lv-grow block h-full rounded-full bg-[var(--brand)]" style={{ width: `${(n(t.approved) / ltMax) * 100}%`, animationDelay: `${i * 40}ms` }} /></div>
                            <b className="text-right font-semibold tabular-nums">{n(t.approved)}</b>
                            {(n(t.pending) > 0 || n(t.rejected) > 0) && (
                              <small className="col-start-2 col-end-4 text-[11.5px] text-[var(--text-muted)]">{[n(t.pending) && `${n(t.pending)} kutilmoqda`, n(t.rejected) && `${n(t.rejected)} rad etilgan`].filter(Boolean).join(" · ")}</small>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : <p className="py-6 text-center text-[13px] text-[var(--text-muted)]">Bu yil ta’til so‘rovi yo‘q</p>}
                    {LM.length > 0 && (
                      <div>
                        <small className="mb-1.5 block text-xs text-[var(--text-muted)]">Tasdiqlangan ta’tillar boshlanishi, oylar bo‘yicha</small>
                        <ChartBox height={96} label="Oylar bo‘yicha ta’tillar">
                          {(W, tip, off) => {
                            const H = 96, step = W / 12, bw = Math.min(22, step - 6), m2 = Math.max(1, ...LM.map((d) => n(d.count)));
                            return (
                              <svg width={W} height={H} className="group/l overflow-visible" onMouseLeave={off}>
                                {LM.slice(0, 12).map((d, i) => {
                                  const c = n(d.count), x0 = i * step + (step - bw) / 2, h = (c / m2) * (H - 34);
                                  return (
                                    <g key={i} className="group-hover/l:[&>.ct-b]:opacity-35 [&:hover>.ct-b]:!opacity-100">
                                      <rect x={x0} y={H - 18 - h} width={bw} height={h} rx={3} fill="var(--brand)" className="ct-b ct-grow transition-opacity" style={{ animationDelay: `${i * 30}ms` }} />
                                      <text x={x0 + bw / 2} y={H - 4} textAnchor="middle" className={AX}>{step >= 30 ? MN[i] : i + 1}</text>
                                      {c === m2 && c > 0 && <text x={x0 + bw / 2} y={H - 23 - h} textAnchor="middle" className="fill-[var(--text-primary)] text-[11px] font-semibold">{c}</text>}
                                      <rect x={i * step} y={0} width={step} height={H} fill="transparent" className="cursor-crosshair" onMouseMove={(e) => tip(e, <><b>{MF[i]}</b><br />{c} ta tasdiqlangan ta’til boshlangan</>)} />
                                    </g>
                                  );
                                })}
                              </svg>
                            );
                          }}
                        </ChartBox>
                      </div>
                    )}
                  </>
                )}
              </Card>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
