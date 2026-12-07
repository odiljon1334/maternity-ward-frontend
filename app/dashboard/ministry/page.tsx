/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { Building2, ChevronLeft, ChevronRight, Clock3, Eye, Hourglass, LayoutGrid, UserCheck, UserX, Users, Wallet } from "lucide-react";
import { ministryApi } from "@/lib/api";
import { cn, groupThousands } from "@/lib/utils";
import { Topbar } from "@/components/layout/Topbar";
import { Ava, HospLogo, Modal } from "@/components/panel/ui";

const OYN = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentyabr", "Oktyabr", "Noyabr", "Dekabr"];
const fmtN = (v: number) => groupThousands(Math.round(v || 0));
const mshort = (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(2).replace(".", ",")} mlrd` : v >= 1e6 ? `${(v / 1e6).toFixed(1).replace(".", ",")} mln` : fmtN(v));
const rc = (r: number) => (r < 85 ? "text-[var(--danger-strong)]" : r < 93 ? "text-[var(--warning-strong)]" : "text-[var(--success-strong)]");
const hm = (d?: string | null) => (d ? dayjs(d).format("HH:mm") : "—");

function Bars({ parts, h = 12 }: { parts: [number, string][]; h?: number }) {
  const [on, setOn] = useState(false);
  useEffect(() => { const t = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(t); }, []);
  const tot = parts.reduce((a, [v]) => a + v, 0) || 1;
  return <div className="flex gap-0.5 overflow-hidden rounded-full bg-[var(--bg-soft)]" style={{ height: h }}>{parts.map(([v, c], i) => <i key={i} className="block h-full transition-[width] duration-[900ms] ease-[cubic-bezier(.2,.8,.2,1)]" style={{ width: on ? `${(v / tot) * 100}%` : 0, background: c }} />)}</div>;
}

function Detail({ id, date, onClose }: { id: string; date: string; onClose: () => void }) {
  const { data, isLoading } = useQuery({ queryKey: ["ministry-detail", id, date], queryFn: () => ministryApi.hospitalDetail(id, { date }) });
  const d = data as any, s = d?.summary ?? {};
  const [w, setW] = useState(false);
  useEffect(() => { if (d) { const t = setTimeout(() => setW(true), 60); return () => clearTimeout(t); } }, [d]);
  const h4 = "mb-2 text-xs font-semibold uppercase tracking-[.06em] text-[var(--text-muted)]";
  return (
    <Modal wide title={d?.hospital?.name ?? "Muassasa"} sub={d ? `${d.hospital.code} · ${s.totalEmployees ?? 0} xodim · ${dayjs(date).format("DD.MM.YYYY")}` : undefined} onClose={onClose}
      footer={<button type="button" className="btn-secondary col-span-2 justify-center" onClick={onClose}>Yopish</button>}>
      {isLoading || !d ? <div className="h-64 animate-pulse rounded-[14px] bg-[var(--bg-soft)]" /> : (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {([["Davomat", `${s.attendanceRate ?? 0}%`], ["Keldi", s.todayPresent], ["Kelmadi", s.todayAbsent], ["Kechikdi", s.todayLate]] as const).map(([l, v]) => (
              <div key={l} className="rounded-[14px] border border-[var(--border)] px-3 py-2.5"><small className="text-[11.5px] text-[var(--text-muted)]">{l}</small><b className="block text-base font-semibold tabular-nums">{v ?? 0}</b></div>
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><h4 className={h4}>Bo‘limlar bo‘yicha</h4>
              <div className="flex flex-col gap-[9px]">
                {(d.departmentStats ?? []).map((x: any) => (
                  <div key={x.id} className="grid grid-cols-[minmax(0,1fr)_110px_40px] items-center gap-2.5 text-[13px]">
                    <span className="truncate">{x.name} <small className="text-[var(--text-muted)]">· {x.employeeCount}</small></span>
                    <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-soft)]"><i className="block h-full rounded-full bg-[var(--brand)] transition-[width] duration-700" style={{ width: w ? `${x.attendanceRate}%` : 0 }} /></div>
                    <b className="text-right tabular-nums">{x.attendanceRate}%</b>
                  </div>
                ))}
              </div>
            </div>
            <div><h4 className={h4}>Bugungi check-in’lar</h4>
              <div className="flex max-h-[300px] flex-col gap-1 overflow-auto">
                {(d.recentAttendance ?? []).length ? d.recentAttendance.map((r: any) => (
                  <div key={r.id} className="grid grid-cols-[30px_minmax(0,1fr)_auto] items-center gap-2.5 px-1 py-1.5 text-[12.5px]">
                    <Ava name={r.fullName} size={30} />
                    <div className="min-w-0"><b className="block truncate font-semibold">{r.fullName}</b><small className="text-[var(--text-muted)]">{r.lateMinutes ? `${r.lateMinutes} daq kechikdi` : "o‘z vaqtida"}</small></div>
                    <span className="font-semibold tabular-nums">{hm(r.checkIn)}</span>
                  </div>
                )) : <p className="text-[13px] text-[var(--text-muted)]">Hali check-in yo‘q</p>}
              </div>
            </div>
          </div>
          {(d.topLate ?? []).length > 0 && (
            <div><h4 className={h4}>Bu oy eng ko‘p kechikkanlar</h4>
              {d.topLate.slice(0, 5).map((x: any, k: number) => (
                <div key={x.employeeId} className="grid grid-cols-[30px_minmax(0,1fr)_auto] items-center gap-2.5 px-1 py-1.5 text-[12.5px]">
                  <span className="text-center font-bold text-[var(--text-muted)]">{k + 1}</span>
                  <div className="min-w-0"><b className="block truncate font-semibold">{x.fullName}</b><small className="text-[var(--text-muted)]">{x.lateCount} marta · {x.department}</small></div>
                  <span className="font-semibold tabular-nums">{x.totalLateMin} daq</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </Modal>
  );
}

export default function MinistryPage() {
  const today = dayjs().format("YYYY-MM-DD");
  const [tab, setTab] = useState<"ov" | "ab" | "pr">("ov");
  const [date, setDate] = useState(today);
  const [hf, setHf] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [pm, setPm] = useState(dayjs().month() + 1);
  const [py, setPy] = useState(dayjs().year());

  const ovQ = useQuery({ queryKey: ["ministry-overview", date], queryFn: () => ministryApi.overview({ date }), refetchInterval: 120_000 });
  const abQ = useQuery({ queryKey: ["ministry-absent", date], queryFn: () => ministryApi.absentToday({ date }) });
  const prQ = useQuery({ queryKey: ["ministry-payroll", pm, py], queryFn: () => ministryApi.payrollSummary({ month: pm, year: py }), enabled: tab === "pr" });
  const o = (ovQ.data ?? {}) as any;
  const H: any[] = useMemo(() => [...(o.hospitals ?? [])].sort((a, b) => Number(!(a.todayPresent + a.todayAbsent + a.todayIncomplete)) - Number(!(b.todayPresent + b.todayAbsent + b.todayIncomplete)) || a.attendanceRate - b.attendanceRate), [o.hospitals]);
  const abs: any[] = (abQ.data as any[]) ?? [];
  const isToday = date === today, nowMs = Date.now();
  const started = (a: any) => !isToday || !a.expectedCheckIn || +new Date(a.expectedCheckIn) <= nowMs;
  const absL = abs.filter((a) => !hf || a.hospitalId === hf).sort((a, b) => +new Date(a.expectedCheckIn ?? 0) - +new Date(b.expectedCheckIn ?? 0));
  const late = absL.filter(started), wait = absL.filter((a) => !started(a));
  const rate = o.attendanceRate ?? 0, C = 2 * Math.PI * 52;
  const [ring, setRing] = useState(0);
  useEffect(() => { const t = setTimeout(() => setRing(rate), 60); return () => clearTimeout(t); }, [rate]);
  const curIdx = dayjs().year() * 12 + dayjs().month() + 1;
  const goPm = (d: number) => { let m = pm + d, y = py; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } if (y * 12 + m > curIdx) return; setPm(m); setPy(y); };
  const ago = (a: any) => { if (!a.expectedCheckIn) return ""; const m = Math.max(0, Math.round((nowMs - +new Date(a.expectedCheckIn)) / 6e4)); return isToday ? ` · ${Math.floor(m / 60)} s ${m % 60} daq` : ""; };
  const p = (prQ.data ?? {}) as any;

  return (
    <div className="min-h-screen">
      <Topbar title="Vazirlik paneli" subtitle="Barcha muassasalar monitoringi — faqat ko‘rish" />
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 p-4 lg:p-6">
        <section className="card oc-row flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-3">
          <div role="tablist" className="flex flex-wrap gap-1 rounded-[14px] bg-[var(--bg-soft)] p-1">
            {([["ov", "Umumiy ko‘rinish", LayoutGrid], ["ab", "Kelmaganlar", UserX], ["pr", "Maosh xulosasi", Wallet]] as const).map(([k, l, I]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                className={cn("flex h-[34px] items-center gap-[7px] rounded-[10px] px-3.5 text-[13px] font-semibold", tab === k ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-card" : "text-[var(--text-muted)]")}>
                <I className="h-4 w-4" />{l}
                {k === "ab" && late.length > 0 && <em className="grid h-5 min-w-5 place-items-center rounded-full bg-[var(--danger)] px-1.5 text-[11px] not-italic text-white">{late.length}</em>}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2.5 text-[12.5px] text-[var(--text-muted)]">
            {o.asOf && <span>Holat: {dayjs(o.asOf).format("HH:mm")}</span>}
            <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value || today)} aria-label="Sana" className="input-field !h-[38px] !w-auto" />
          </div>
        </section>

        {tab === "ov" && (ovQ.isLoading ? <div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-[var(--bg-soft)]" /> : (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
              {([[Building2, "Muassasalar", o.activeHospitals, `jami ${o.totalHospitals ?? 0}, faol`], [Users, "Xodimlar", o.totalEmployees, "ishdagi xodimlar"], [UserCheck, "Keldi", o.todayPresent, "bugun"], [UserX, "Kelmadi", o.todayAbsent, "rejada bor edi"], [Clock3, "Kechikdi", o.todayLate, "bugun"], [Hourglass, "Yakunlanmagan", o.todayIncomplete, "check-out yo‘q"]] as const).map(([I, l, v, s], k) => (
                <div key={l} className="card oc-row px-4 py-3.5" style={{ animationDelay: `${40 + k * 30}ms` }}>
                  <small className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]"><I className="h-3.5 w-3.5" />{l}</small>
                  <b className="mt-1 block text-[24px] font-bold tabular-nums">{fmtN(v ?? 0)}</b><p className="text-[11.5px] text-[var(--text-muted)]">{s}</p>
                </div>
              ))}
            </div>

            <section className="card oc-row grid items-center gap-[22px] px-[22px] py-5 md:grid-cols-[auto_minmax(0,1fr)]" style={{ animationDelay: "80ms" }}>
              <div className="relative h-[118px] w-[118px]">
                <svg width="118" height="118" className="-rotate-90"><circle cx="59" cy="59" r="52" fill="none" strokeWidth="11" className="stroke-[var(--bg-soft)]" />
                  <circle cx="59" cy="59" r="52" fill="none" strokeWidth="11" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - ring / 100)} className="stroke-[var(--brand)] transition-[stroke-dashoffset] duration-[1100ms] ease-[cubic-bezier(.2,.8,.2,1)]" /></svg>
                <div className="absolute inset-0 grid place-items-center text-center"><span><b className="text-[26px] font-bold leading-none">{rate}%</b><small className="mt-[3px] block text-[11px] text-[var(--text-muted)]">davomat</small></span></div>
              </div>
              <div>
                <h2 className="text-[15px] font-semibold">Bugungi holat · barcha muassasalar</h2>
                <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">Kelganlar ÷ (kelgan + kelmagan + yakunlanmagan)</p>
                <div className="mt-3"><Bars parts={[[o.todayPresent ?? 0, "var(--success)"], [o.todayIncomplete ?? 0, "var(--warning)"], [o.todayAbsent ?? 0, "var(--danger)"]]} /></div>
                <div className="mt-2.5 flex flex-wrap gap-4 text-[12.5px]">
                  {([["Keldi", o.todayPresent, "var(--success)"], ["Yakunlanmagan", o.todayIncomplete, "var(--warning)"], ["Kelmadi", o.todayAbsent, "var(--danger)"]] as const).map(([l, v, c]) => <span key={l} className="flex items-center gap-[7px]"><i className="h-2.5 w-2.5 rounded-[3px]" style={{ background: c }} />{l} <b className="tabular-nums">{fmtN(v ?? 0)}</b></span>)}
                </div>
                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {([["Kutilgan oylik fond", o.expectedMonthlySalary], ["Tasdiqlangan sof maosh", o.approvedMonthlySalary], ["Bu oy jarimalar", o.totalMonthlyFines]] as const).map(([l, v]) => (
                    <div key={l} className="rounded-[14px] border border-[var(--border)] px-3 py-2.5"><small className="text-[11.5px] text-[var(--text-muted)]">{l}</small><b className="mt-0.5 block text-base font-semibold tabular-nums">{mshort(v ?? 0)} so‘m</b></div>
                  ))}
                </div>
              </div>
            </section>

            <div className="mx-0.5 flex items-center justify-between"><h2 className="text-[15px] font-semibold">Muassasalar · davomat bo‘yicha (pastdan)</h2><span className="text-[13px] text-[var(--text-muted)]">{H.length} ta</span></div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(290px,1fr))] gap-3">
              {H.map((h, i) => {
                const sch = h.todayPresent + h.todayAbsent + h.todayIncomplete, blk = h.isBlocked || !h.isActive;
                return (
                  <button key={h.id} type="button" onClick={() => setOpen(h.id)} style={{ animationDelay: `${100 + Math.min(i, 10) * 30}ms` }}
                    className={cn("card oc-row flex flex-col gap-3 border border-[var(--border)] p-4 text-left transition hover:-translate-y-0.5 hover:border-[var(--brand)] hover:shadow-dialog", blk && "opacity-60")}>
                    <div className="flex items-center gap-[11px]">
                      <HospLogo code={h.code} />
                      <div className="min-w-0 flex-1"><b className="line-clamp-2 text-[13.5px] font-semibold leading-tight">{h.name}</b><small className="text-[11.5px] text-[var(--text-muted)]">{h.code} · {h.totalEmployees} xodim</small></div>
                      {blk ? <span className="rounded-full bg-[var(--danger-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--danger-strong)]">Bloklangan</span>
                        : sch ? <span className={cn("text-[20px] font-bold tabular-nums", rc(h.attendanceRate))}>{h.attendanceRate}%</span> : <span className="text-[13px] text-[var(--text-muted)]">—</span>}
                    </div>
                    {sch ? (
                      <>
                        <Bars h={6} parts={[[h.todayPresent, "var(--success)"], [h.todayIncomplete, "var(--warning)"], [h.todayAbsent, "var(--danger)"]]} />
                        <div className="grid grid-cols-4 gap-1.5 text-[11.5px] text-[var(--text-muted)]">
                          {([[h.todayPresent, "keldi"], [h.todayAbsent, "kelmadi"], [h.todayLate, "kechikdi"], [h.todayOnBreak, "tanaffusda"]] as const).map(([v, l]) => <span key={l}><b className="block text-sm text-[var(--text-primary)] tabular-nums">{v}</b>{l}</span>)}
                        </div>
                      </>
                    ) : <p className="text-[13px] text-[var(--text-muted)]">{blk ? "Muassasa bloklangan" : "Bugun rejada xodim yo‘q"}</p>}
                  </button>
                );
              })}
            </div>
          </>
        ))}

        {tab === "ab" && (
          <section className="card oc-row overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border)] px-4 py-3.5">
              <div><h2 className="text-[15px] font-semibold">Bugun rejada bor, lekin kelmaganlar</h2><p className="text-[13px] text-[var(--text-muted)]">{late.length} ta kelmagan{wait.length ? ` · ${wait.length} tasining smenasi hali boshlanmagan` : ""}</p></div>
              <select value={hf} onChange={(e) => setHf(e.target.value)} aria-label="Muassasa" className="input-field !h-[38px] !w-auto"><option value="">Barcha muassasalar</option>{H.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select>
            </div>
            {abQ.isLoading ? <div className="m-4 h-48 animate-pulse rounded-[14px] bg-[var(--bg-soft)]" /> : absL.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead><tr className="border-b border-[var(--border)] text-xs font-semibold text-[var(--text-muted)]">{["Xodim", "Muassasa · bo‘lim", "Telefon", "Smena boshi", "Holat"].map((t, i) => <th key={t} className={cn("whitespace-nowrap px-[18px] py-3", i === 2 && "hidden md:table-cell")}>{t}</th>)}</tr></thead>
                  <tbody>
                    {[...late, ...(wait.length && late.length ? [null] : []), ...wait].map((a, i) => a === null ? (
                      <tr key="sep"><td colSpan={5} className="bg-[var(--bg-soft)] px-[18px] py-2 text-[11.5px] font-bold uppercase tracking-[.06em] text-[var(--text-muted)]">Keyinroq boshlanadigan smenalar</td></tr>
                    ) : (
                      <tr key={`${a.employeeId}-${i}`} className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg-soft)]">
                        <td className="px-[18px] py-2.5"><div className="flex items-center gap-2.5"><Ava name={a.fullName} size={32} /><div><b className="block whitespace-nowrap font-semibold">{a.fullName}</b><small className="whitespace-nowrap text-xs text-[var(--text-muted)]">{a.position}</small></div></div></td>
                        <td className="px-[18px] py-2.5"><b className="block whitespace-nowrap font-medium">{a.hospitalName}</b><small className="text-xs text-[var(--text-muted)]">{a.department}</small></td>
                        <td className="hidden whitespace-nowrap px-[18px] py-2.5 tabular-nums md:table-cell">{a.phone ?? "—"}</td>
                        <td className="whitespace-nowrap px-[18px] py-2.5 tabular-nums">{hm(a.expectedCheckIn)}</td>
                        <td className="px-[18px] py-2.5">{started(a) ? <span className="whitespace-nowrap rounded-full bg-[var(--danger-soft)] px-[9px] py-[3px] text-[11.5px] font-semibold text-[var(--danger-strong)]">Kelmadi{ago(a)}</span>
                          : <span className="whitespace-nowrap rounded-full bg-[var(--bg-soft)] px-[9px] py-[3px] text-[11.5px] font-semibold text-[var(--text-muted)]">Smena hali boshlanmagan</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <div className="p-10 text-center text-[var(--text-muted)]">Barcha xodimlar kelgan!</div>}
          </section>
        )}

        {tab === "pr" && (
          <section className="card oc-row overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border)] px-4 py-3.5">
              <div><h2 className="text-[15px] font-semibold">Maosh xulosasi</h2><p className="text-[13px] text-[var(--text-muted)]">Muassasalar kesimida hisoblangan maosh</p></div>
              <div className="flex items-center gap-1 rounded-[12px] bg-[var(--bg-soft)] p-1">
                <button type="button" onClick={() => goPm(-1)} aria-label="Oldingi oy" className="grid h-8 w-8 place-items-center rounded-[10px] hover:bg-[var(--bg-card)]"><ChevronLeft className="h-4 w-4" /></button>
                <b className="min-w-[120px] text-center text-[13.5px] font-semibold">{OYN[pm - 1]} {py}</b>
                <button type="button" onClick={() => goPm(1)} disabled={py * 12 + pm >= curIdx} aria-label="Keyingi oy" className="grid h-8 w-8 place-items-center rounded-[10px] hover:bg-[var(--bg-card)] disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button>
              </div>
            </div>
            {prQ.isLoading ? <div className="m-4 h-48 animate-pulse rounded-[14px] bg-[var(--bg-soft)]" /> : (
              <>
                <div className="grid grid-cols-2 gap-3 px-4 pt-3.5 lg:grid-cols-4">
                  {([["Umumiy base maosh", p.totals?.totalBaseSalary], ["Umumiy net maosh", p.totals?.totalNetSalary], ["Umumiy bonuslar", p.totals?.totalBonuses], ["Umumiy jarimalar va ushlanmalar", p.totals?.totalDeductions]] as const).map(([l, v]) => (
                    <div key={l} className="rounded-[14px] border border-[var(--border)] px-4 py-3"><small className="text-xs text-[var(--text-muted)]">{l}</small><b className="mt-1 block text-[19px] font-bold tabular-nums">{mshort(v ?? 0)}</b><p className="text-[11.5px] text-[var(--text-muted)]">so‘m</p></div>
                  ))}
                </div>
                <div className="mt-3.5 overflow-x-auto">
                  <table className="w-full min-w-[720px] text-sm">
                    <thead><tr className="border-b border-[var(--border)] text-xs font-semibold text-[var(--text-muted)]">
                      {["Muassasa", "Xodim", "Base", "Net", "Bonus", "Ushlanma", "Holat"].map((t, i) => <th key={t} className={cn("whitespace-nowrap px-[18px] py-3", i === 0 || i === 6 ? "text-left" : "text-right", (i === 4 || i === 5) && "hidden md:table-cell")}>{t}</th>)}
                    </tr></thead>
                    <tbody>
                      {(p.hospitals ?? []).map((x: any) => (
                        <tr key={x.hospitalId} className="border-b border-[var(--border)] hover:bg-[var(--bg-soft)]">
                          <td className="px-[18px] py-2.5 font-semibold">{x.hospitalName}</td>
                          <td className="px-[18px] py-2.5 text-right tabular-nums">{x.employeeCount}</td>
                          <td className="whitespace-nowrap px-[18px] py-2.5 text-right tabular-nums">{fmtN(x.totalBaseSalary)}</td>
                          <td className="whitespace-nowrap px-[18px] py-2.5 text-right font-semibold tabular-nums">{fmtN(x.totalNetSalary)}</td>
                          <td className="hidden whitespace-nowrap px-[18px] py-2.5 text-right tabular-nums md:table-cell">+{fmtN(x.totalBonuses)}</td>
                          <td className="hidden whitespace-nowrap px-[18px] py-2.5 text-right tabular-nums md:table-cell">−{fmtN(x.totalDeductions)}</td>
                          <td className="whitespace-nowrap px-[18px] py-2.5 text-xs"><span title="To‘langan">✓ {x.paidCount}</span> · <span className="text-[var(--brand-strong)]">{x.approvedCount} tasdiq</span> · <span className="text-[var(--text-muted)]">{x.draftCount} qoralama</span></td>
                        </tr>
                      ))}
                      {p.totals && (
                        <tr className="bg-[var(--bg-soft)] font-bold">
                          <td className="px-[18px] py-2.5">Jami</td>
                          <td className="px-[18px] py-2.5 text-right tabular-nums">{(p.hospitals ?? []).reduce((a: number, x: any) => a + x.employeeCount, 0)}</td>
                          <td className="px-[18px] py-2.5 text-right tabular-nums">{fmtN(p.totals.totalBaseSalary)}</td>
                          <td className="px-[18px] py-2.5 text-right tabular-nums">{fmtN(p.totals.totalNetSalary)}</td>
                          <td className="hidden px-[18px] py-2.5 text-right tabular-nums md:table-cell">+{fmtN(p.totals.totalBonuses)}</td>
                          <td className="hidden px-[18px] py-2.5 text-right tabular-nums md:table-cell">−{fmtN(p.totals.totalDeductions)}</td>
                          <td />
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        )}

        <p className="flex items-center justify-center gap-1.5 pb-2 text-xs text-[var(--text-muted)]"><Eye className="h-[13px] w-[13px]" />Vazirlik roli faqat ko‘rish huquqiga ega — ma’lumotlarni o‘zgartirib bo‘lmaydi</p>
      </div>
      {open && <Detail id={open} date={date} onClose={() => setOpen(null)} />}
    </div>
  );
}
