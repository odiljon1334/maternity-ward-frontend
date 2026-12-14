/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { t, tn, useT } from "@/lib/i18n";
import { monthName } from "@/lib/i18n/format";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { Building2, CalendarClock, CalendarOff, MapPin, Phone, Router, Stethoscope, Flame, Percent, Trophy, ChevronLeft, ChevronRight, Clock3, Eye, FileSpreadsheet, Hourglass, LayoutGrid, UserCheck, UserX, Users, Wallet } from "lucide-react";
import { toast } from "sonner";
import { downloadBlob, ministryApi } from "@/lib/api";
import RealtimeAttendanceFeed from "@/components/dashboard/RealtimeAttendanceFeed";
import { cn, groupThousands } from "@/lib/utils";
import { Topbar } from "@/components/layout/Topbar";
import { Ava, HospLogo, Modal } from "@/components/panel/ui";
import { EmployeeSheet, Photo } from "@/components/ministry/EmployeeSheet";

const fmtN = (v: number) => groupThousands(Math.round(v || 0));
const mshort = (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(2).replace(".", ",")} mlrd` : v >= 1e6 ? `${(v / 1e6).toFixed(1).replace(".", ",")} mln` : fmtN(v));
const rc = (r: number) => (r < 85 ? "text-[var(--danger-strong)]" : r < 93 ? "text-[var(--warning-strong)]" : "text-[var(--success-strong)]");
const hm = (d?: string | null) => (d ? dayjs(d).format("HH:mm") : "—");
const WAIT_C = "var(--border-strong)";
const meta = (h: any) => `${t("m.g10.x.meta", { d: h.departmentsCount ?? 0, n: h.terminalsCount ?? 0 })}${h.lastCheckInAt ? ` · ${t("m.g10.x.lastIn", { v: hm(h.lastCheckInAt) })}` : ""}`;
const Tel = ({ v }: { v?: string | null }) => (v ? <a href={`tel:${v.replace(/[^+\d]/g, "")}`} className="font-medium text-[var(--brand-strong)] tabular-nums hover:underline">{v}</a> : null);
const EXPORTS = [["attendance", "m.g10.x.exAtt"], ["departments", "m.g10.x.exDept"], ["active", "m.g10.x.exActive"], ["no-photo", "m.g10.x.exNoPhoto"], ["absent", "m.g10.x.exAbsent"]] as const;

function Bars({ parts, h = 12 }: { parts: [number, string][]; h?: number }) {
  const [on, setOn] = useState(false);
  useEffect(() => { const tx = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(tx); }, []);
  const tot = parts.reduce((a, [v]) => a + v, 0) || 1;
  return <div className="flex gap-0.5 overflow-hidden rounded-full bg-[var(--bg-soft)]" style={{ height: h }}>{parts.map(([v, c], i) => <i key={i} className="block h-full transition-[width] duration-[900ms] ease-[cubic-bezier(.2,.8,.2,1)]" style={{ width: on ? `${(v / tot) * 100}%` : 0, background: c }} />)}</div>;
}

const MEDAL = ["oklch(80% .15 85)", "oklch(80% .02 250)", "oklch(68% .12 50)"];
const minTx = (v: number) => (v < 60 ? t("m.lf3.1", { totalLateMin: v }) : v % 60 ? t("m.g10.x.e.hm", { h: Math.floor(v / 60), m: v % 60 }) : t("m.g10.x.e.h", { h: v / 60 }));

/** Shu oy eng ko'p kechikkanlar: 3 kishilik shohsupa + qolganlari issiqlik chizig'i bilan */
function LateBoard({ list, onPick }: { list: any[]; onPick: (id: string) => void }) {
  const [on, setOn] = useState(false);
  useEffect(() => { const tx = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(tx); }, []);
  const max = list[0]?.totalLateMin || 1;
  const total = list.reduce((a, x) => a + x.totalLateMin, 0);
  return (
    <section className="overflow-hidden rounded-[20px] border border-[var(--border)]">
      <div className="flex items-center gap-3 px-4 py-3.5" style={{ background: "linear-gradient(90deg, var(--warning-soft), transparent 75%)" }}>
        <span className="grid h-10 w-10 place-items-center rounded-[12px] bg-[var(--warning-strong)] text-white shadow-card"><Flame className="h-5 w-5" /></span>
        <div className="min-w-0"><h4 className="text-[14.5px] font-semibold">{t("m.g10.13")}</h4><p className="text-[12px] text-[var(--text-muted)]">{t("m.g10.x.lb.sub", { total: minTx(total), n: list.length })}</p></div>
        <Trophy className="ml-auto h-5 w-5 text-[var(--warning-strong)] opacity-60" aria-hidden />
      </div>
      <div className="grid grid-cols-3 items-end gap-2.5 px-4 pb-2 pt-4">
        {list.slice(0, 3).map((x, k) => (
          <button key={x.employeeId} type="button" onClick={() => onPick(x.employeeId)} aria-label={`${t("m.g10.x.e.open")}: ${x.fullName}`}
            className={cn("group relative flex min-w-0 flex-col items-center rounded-[18px] border px-2 pb-3 text-center transition hover:-translate-y-0.5 hover:shadow-card [animation:lb-rise_.5s_both]", k === 0 ? "order-2 border-[var(--warning-strong)]/40 bg-[var(--warning-soft)] pt-5" : "border-[var(--border)] pt-3.5", k === 1 && "order-1", k === 2 && "order-3")}
            style={{ animationDelay: `${[120, 0, 240][k]}ms` }}>
            <div className="relative">
              <Photo name={x.fullName} url={x.photoUrl} size={k === 0 ? 72 : 56} ring={MEDAL[k]} />
              <span className="absolute -bottom-1.5 left-1/2 grid h-6 w-6 -translate-x-1/2 place-items-center rounded-full text-[12px] font-bold text-[oklch(25%_.03_60)] shadow-card" style={{ background: MEDAL[k] }}>{k + 1}</span>
            </div>
            <b className="mt-3 line-clamp-2 text-[12.5px] font-semibold leading-tight group-hover:underline">{x.fullName}</b>
            <small className="mt-0.5 line-clamp-1 text-[11px] text-[var(--text-muted)]">{x.position ?? x.department}</small>
            <b className={cn("mt-1.5 font-bold tabular-nums text-[var(--danger-strong)]", k === 0 ? "text-[20px]" : "text-[16px]")}>{minTx(x.totalLateMin)}</b>
            <small className="text-[11px] text-[var(--text-muted)]">{tn("m.pl.times", x.lateCount)}</small>
          </button>
        ))}
      </div>
      {list.length > 3 && (
        <div className="flex flex-col px-2 pb-2">
          {list.slice(3).map((x, k) => (
            <button key={x.employeeId} type="button" onClick={() => onPick(x.employeeId)} aria-label={`${t("m.g10.x.e.open")}: ${x.fullName}`}
              className="grid grid-cols-[22px_32px_minmax(0,1fr)_minmax(60px,30%)_auto] items-center gap-2.5 rounded-[12px] px-2 py-2 text-left text-[12.5px] hover:bg-[var(--bg-soft)]">
              <span className="text-center font-bold text-[var(--text-muted)]">{k + 4}</span>
              <Photo name={x.fullName} url={x.photoUrl} size={32} />
              <div className="min-w-0"><b className="block truncate font-semibold">{x.fullName}</b><small className="block truncate text-[var(--text-muted)]">{tn("m.pl.times", x.lateCount)} · {x.department}</small></div>
              <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-soft)]"><i className="block h-full rounded-full transition-[width] duration-700" style={{ width: on ? `${(x.totalLateMin / max) * 100}%` : 0, background: "linear-gradient(90deg, var(--warning-strong), var(--danger-strong))" }} /></div>
              <b className="whitespace-nowrap text-right tabular-nums">{minTx(x.totalLateMin)}</b>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function Detail({ id, date, onClose, onPick }: { id: string; date: string; onClose: () => void; onPick: (id: string) => void }) {
  useT();
  const { data, isLoading } = useQuery({ queryKey: ["ministry-detail", id, date], queryFn: () => ministryApi.hospitalDetail(id, { date }) });
  const d = data as any, s = d?.summary ?? {};
  const [w, setW] = useState(false);
  useEffect(() => { if (d) { const tx = setTimeout(() => setW(true), 60); return () => clearTimeout(tx); } }, [d]);
  const h4 = "mb-2 text-xs font-semibold uppercase tracking-[.06em] text-[var(--text-muted)]";
  const [xt, setXt] = useState<string>("attendance");
  const [per, setPer] = useState("month");
  const [busy, setBusy] = useState(false);
  const periodic = xt === "attendance" || xt === "departments";
  const dl = async () => {
    setBusy(true);
    try {
      const r = await ministryApi.exportExcel(id, { type: xt, period: per, date });
      downloadBlob(r.data, `${d?.hospital?.code ?? "muassasa"}-${xt}${periodic ? `-${per}` : ""}-${date}.xlsx`);
    } catch { toast.error(t("m.g10.x.exFail")); } finally { setBusy(false); }
  };
  const isToday = date === dayjs().format("YYYY-MM-DD");
  return (
    <Modal xl title={d?.hospital?.name ?? t("m.g10.1")} sub={d ? t("m.g10.2", { code: d.hospital.code, v1: s.totalEmployees ?? 0, v2: dayjs(date).format("DD.MM.YYYY") }) : undefined} onClose={onClose}
      footer={<button type="button" className="btn-secondary col-span-2 justify-center" onClick={onClose}>{t("m.g10.3")}</button>}>
      {isLoading || !d ? <div className="h-64 animate-pulse rounded-[14px] bg-[var(--bg-soft)]" /> : (
        <>
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="grid gap-3 rounded-[14px] border border-[var(--border)] p-3 text-[13px] sm:grid-cols-3">
            <div className="min-w-0"><small className="flex items-center gap-1.5 text-[11.5px] text-[var(--text-muted)]"><Stethoscope className="h-3.5 w-3.5" />{t("m.g10.x.head")}</small>
              <b className="block truncate font-semibold">{s.headDoctor?.name ?? t("m.g10.x.noHead")}</b><Tel v={s.headDoctor?.phone} /></div>
            <div className="min-w-0"><small className="flex items-center gap-1.5 text-[11.5px] text-[var(--text-muted)]"><MapPin className="h-3.5 w-3.5" />{t("m.g10.x.contact")}</small>
              <span className="block">{s.address || (s.phone ? "" : t("m.g10.x.noContact"))}</span><Tel v={s.phone} /></div>
            <div className="min-w-0"><small className="flex items-center gap-1.5 text-[11.5px] text-[var(--text-muted)]"><Router className="h-3.5 w-3.5" />{t("m.g10.x.infra")}</small>
              <span className="block">{meta(s)}</span></div>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start rounded-[14px] border border-[var(--border)] p-2 lg:max-w-[420px]">
            <select value={xt} onChange={(e) => setXt(e.target.value)} aria-label={t("m.g10.x.excel")} className="input-field !h-[34px] !w-auto min-w-0 flex-1">
              {EXPORTS.map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}
            </select>
            <div role="radiogroup" className={cn("flex gap-0.5 rounded-[10px] bg-[var(--bg-soft)] p-0.5", !periodic && "opacity-40")}>
              {(["week", "month", "year"] as const).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={per === k} disabled={!periodic} onClick={() => setPer(k)}
                  className={cn("h-[30px] rounded-[8px] px-3 text-[12.5px] font-semibold", per === k ? "bg-[var(--bg-card)] shadow-card" : "text-[var(--text-muted)]")}>{t(`m.g10.x.${k}`)}</button>
              ))}
            </div>
            <button type="button" onClick={dl} disabled={busy} className="btn-secondary !h-[34px] gap-1.5 disabled:opacity-50">
              <FileSpreadsheet className="h-4 w-4 text-[var(--success-strong)]" aria-hidden />{t("m.g10.x.excel")}
            </button>
          </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {([[t("m.g10.4"), `${s.attendanceRate ?? 0}%`, Percent, rc(s.attendanceRate ?? 0).replace("text-", "")], [t("m.g10.5"), s.todayPresent, UserCheck, "[var(--success-strong)]"], [t("m.g10.6"), s.todayAbsent, UserX, "[var(--danger-strong)]"], [t("m.g10.7"), s.todayLate, Clock3, "[var(--warning-strong)]"], [t("m.g10.x.waitL"), s.todayWaiting, Hourglass, "[var(--text-muted)]"], [t("m.g10.x.noschL"), s.todayNoSchedule, CalendarOff, "[var(--text-muted)]"]] as const).map(([l, v, I, c]) => (
              <div key={l} className="flex items-center gap-3 rounded-[16px] border border-[var(--border)] px-3.5 py-3">
                <span className={`grid h-10 w-10 flex-shrink-0 place-items-center rounded-[12px] bg-[var(--bg-soft)] text-${c}`}><I className="h-5 w-5" /></span>
                <div className="min-w-0"><small className="block truncate text-[11.5px] text-[var(--text-muted)]">{l}</small><b className={`block text-[20px] font-bold leading-tight tabular-nums text-${c}`}>{v ?? 0}</b></div>
              </div>
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
            <div className="flex min-w-0 flex-col gap-4">
            <div className="rounded-[20px] border border-[var(--border)] p-4"><h4 className={h4}>{t("m.g10.8")}</h4>
              <div className="flex flex-col gap-[9px]">
                {(d.departmentStats ?? []).map((x: any) => (
                  <div key={x.id} className="grid grid-cols-[minmax(0,1fr)_110px_40px] items-center gap-2.5 text-[13px]">
                    <span className="truncate">{x.name} <small className="text-[var(--text-muted)]">· {x.employeeCount}</small></span>
                    <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-soft)]"><i className="block h-full rounded-full bg-[var(--brand)] transition-[width] duration-700" style={{ width: w ? `${x.attendanceRate}%` : 0 }} /></div>
                    <b className="text-right tabular-nums">{x.present + x.absent ? `${x.attendanceRate}%` : "—"}</b>
                  </div>
                ))}
              </div>
            </div>
            {(d.topLate ?? []).length > 0 ? <LateBoard list={d.topLate} onPick={onPick} />
              : <div className="rounded-[20px] border border-dashed border-[var(--border)] p-5 text-center text-[13px] text-[var(--text-muted)]">{t("m.g10.x.lb.none")}</div>}
            </div>
            <div className="min-w-0 lg:sticky lg:top-0 lg:self-start">
            {isToday ? (
              <RealtimeAttendanceFeed hospitalId={id} initialEvents={(d.recentAttendance ?? []).map((r: any) => ({ ...r, employeeName: r.fullName }))} />
            ) : <div><h4 className={h4}>{t("m.g10.9")}</h4>
              <div className="flex max-h-[300px] flex-col gap-1 overflow-auto">
                {(d.recentAttendance ?? []).length ? d.recentAttendance.map((r: any) => (
                  <div key={r.id} className="grid grid-cols-[30px_minmax(0,1fr)_auto] items-center gap-2.5 px-1 py-1.5 text-[12.5px]">
                    <Ava name={r.fullName} size={30} />
                    <div className="min-w-0"><b className="block truncate font-semibold">{r.fullName}</b><small className="text-[var(--text-muted)]">{r.lateMinutes ? t("m.g10.10", { lateMinutes: r.lateMinutes }) : t("m.g10.11")}</small></div>
                    <span className="font-semibold tabular-nums">{hm(r.checkIn)}</span>
                  </div>
                )) : <p className="text-[13px] text-[var(--text-muted)]">{t("m.g10.12")}</p>}
              </div>
            </div>}
            </div>
          </div>
        </>
      )}
    </Modal>
  );
}

export default function MinistryPage() {
  useT();
  const today = dayjs().format("YYYY-MM-DD");
  const [tab, setTab] = useState<"ov" | "ab" | "pr">("ov");
  const [date, setDate] = useState(today);
  const [hf, setHf] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [emp, setEmp] = useState<string | null>(null);
  // Bildirishnomadan (?hospital=id) kelganda shu muassasa oynasi ochiladi
  useEffect(() => { const h = new URLSearchParams(window.location.search).get("hospital"); if (h) setOpen(h); }, []);
  const [pm, setPm] = useState(dayjs().month() + 1);
  const [py, setPy] = useState(dayjs().year());

  const ovQ = useQuery({ queryKey: ["ministry-overview", date], queryFn: () => ministryApi.overview({ date }), refetchInterval: 120_000 });
  const abQ = useQuery({ queryKey: ["ministry-absent", date], queryFn: () => ministryApi.absentToday({ date }) });
  const prQ = useQuery({ queryKey: ["ministry-payroll", pm, py], queryFn: () => ministryApi.payrollSummary({ month: pm, year: py }), enabled: tab === "pr" });
  const o = (ovQ.data ?? {}) as any;
  const H: any[] = useMemo(() => [...(o.hospitals ?? [])].sort((a, b) => Number(!(a.todayPresent + a.todayAbsent + a.todayIncomplete)) - Number(!(b.todayPresent + b.todayAbsent + b.todayIncomplete)) || a.attendanceRate - b.attendanceRate), [o.hospitals]);
  const abs: any[] = (abQ.data as any[]) ?? [];
  const isToday = date === today, nowMs = Date.now();
  const started = (a: any) => (a.awaiting !== undefined ? !a.awaiting : !isToday || !a.expectedCheckIn || +new Date(a.expectedCheckIn) <= nowMs);
  const absL = abs.filter((a) => !hf || a.hospitalId === hf).sort((a, b) => +new Date(a.expectedCheckIn ?? 0) - +new Date(b.expectedCheckIn ?? 0));
  const late = absL.filter(started), wait = absL.filter((a) => !started(a));
  const rate = o.attendanceRate ?? 0, C = 2 * Math.PI * 52;
  const [ring, setRing] = useState(0);
  useEffect(() => { const tx = setTimeout(() => setRing(rate), 60); return () => clearTimeout(tx); }, [rate]);
  const curIdx = dayjs().year() * 12 + dayjs().month() + 1;
  const goPm = (d: number) => { let m = pm + d, y = py; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } if (y * 12 + m > curIdx) return; setPm(m); setPy(y); };
  const ago = (a: any) => { if (!a.expectedCheckIn) return ""; const m = Math.max(0, Math.round((nowMs - +new Date(a.expectedCheckIn)) / 6e4)); return isToday ? t("m.g10.15", { v1: Math.floor(m / 60), v2: m % 60 }) : ""; };
  const p = (prQ.data ?? {}) as any;
  const [xl, setXl] = useState<string | null>(null); // yuklanayotgan fayl: "all" yoki hospitalId
  const payXls = async (hid?: string) => {
    setXl(hid ?? "all");
    try {
      const mm = String(pm).padStart(2, "0");
      const r = hid ? await ministryApi.hospitalPayrollExcel(hid, { month: pm, year: py }) : await ministryApi.payrollExcel({ month: pm, year: py });
      downloadBlob(r.data, hid ? `maosh-${(p.hospitals ?? []).find((x: any) => x.hospitalId === hid)?.hospitalName ?? hid}-${py}-${mm}.xlsx` : `maosh-xulosa-${py}-${mm}.xlsx`);
    } catch { toast.error(t("m.g10.x.exFail")); } finally { setXl(null); }
  };

  return (
    <div className="min-h-screen">
      <Topbar title={t("m.g10.16")} subtitle={t("m.g10.17")} />
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 p-4 lg:p-6">
        <section className="card oc-row flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-3">
          <div role="tablist" className="flex flex-wrap gap-1 rounded-[14px] bg-[var(--bg-soft)] p-1">
            {([["ov", t("m.g10.18"), LayoutGrid], ["ab", t("m.g10.19"), UserX], ["pr", t("m.g10.20"), Wallet]] as const).map(([k, l, I]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                className={cn("flex h-[34px] items-center gap-[7px] rounded-[10px] px-3.5 text-[13px] font-semibold", tab === k ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-card" : "text-[var(--text-muted)]")}>
                <I className="h-4 w-4" />{l}
                {k === "ab" && late.length > 0 && <em className="grid h-5 min-w-5 place-items-center rounded-full bg-[var(--danger)] px-1.5 text-[11px] not-italic text-white">{late.length}</em>}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2.5 text-[12.5px] text-[var(--text-muted)]">
            {o.asOf && <span>{t("m.g10.21", { v1: dayjs(o.asOf).format("HH:mm") })}</span>}
            <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value || today)} aria-label={t("m.g10.22")} className="input-field !h-[38px] !w-auto" />
          </div>
        </section>

        {tab === "ov" && (ovQ.isLoading ? <div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-[var(--bg-soft)]" /> : (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 2xl:grid-cols-8">
              {([[Building2, t("m.g10.23"), o.activeHospitals, t("m.g10.24", { v1: o.totalHospitals ?? 0 })], [Users, t("m.g10.25"), o.totalEmployees, t("m.g10.26")], [UserCheck, t("m.g10.5"), o.todayPresent, t("m.r2.1")], [UserX, t("m.g10.6"), o.todayAbsent, t("m.g10.x.absentSub")], [CalendarClock, t("m.g10.x.waitL"), o.todayWaiting, t("m.g10.x.waitSub")], [CalendarOff, t("m.g10.x.noschL"), o.todayNoSchedule, t("m.g10.x.noschSub")], [Clock3, t("m.g10.7"), o.todayLate, t("m.r2.1")], [Hourglass, t("m.g10.28"), o.todayIncomplete, t("m.g10.29")]] as const).map(([I, l, v, s], k) => (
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
                <h2 className="text-[15px] font-semibold">{t("m.g10.30")}</h2>
                <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">{t("m.g10.31")}</p>
                <div className="mt-3"><Bars parts={[[o.todayPresent ?? 0, "var(--success)"], [o.todayIncomplete ?? 0, "var(--warning)"], [o.todayAbsent ?? 0, "var(--danger)"], [o.todayWaiting ?? 0, WAIT_C]]} /></div>
                <div className="mt-2.5 flex flex-wrap gap-4 text-[12.5px]">
                  {([[t("m.g10.5"), o.todayPresent, "var(--success)"], [t("m.g10.28"), o.todayIncomplete, "var(--warning)"], [t("m.g10.6"), o.todayAbsent, "var(--danger)"], [t("m.g10.x.waitL"), o.todayWaiting, WAIT_C]] as const).map(([l, v, c]) => <span key={l} className="flex items-center gap-[7px]"><i className="h-2.5 w-2.5 rounded-[3px]" style={{ background: c }} />{l} <b className="tabular-nums">{fmtN(v ?? 0)}</b></span>)}
                </div>
                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {([[t("m.g10.32"), o.expectedMonthlySalary], [t("m.g10.33"), o.approvedMonthlySalary], [t("m.g10.34"), o.totalMonthlyFines]] as const).map(([l, v]) => (
                    <div key={l} className="rounded-[14px] border border-[var(--border)] px-3 py-2.5"><small className="text-[11.5px] text-[var(--text-muted)]">{l}</small><b className="mt-0.5 block text-base font-semibold tabular-nums">{t("m.g10.35", { v1: mshort(v ?? 0) })}</b></div>
                  ))}
                </div>
              </div>
            </section>

            <div className="mx-0.5 flex items-center justify-between"><h2 className="text-[15px] font-semibold">{t("m.g10.36")}</h2><span className="text-[13px] text-[var(--text-muted)]">{t("m.lf3.2", { length: H.length })}</span></div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(290px,1fr))] gap-3">
              {H.map((h, i) => {
                const due = h.todayPresent + h.todayAbsent + h.todayIncomplete, sch = due + (h.todayWaiting ?? 0), blk = h.isBlocked || !h.isActive;
                return (
                  <button key={h.id} type="button" onClick={() => setOpen(h.id)} style={{ animationDelay: `${100 + Math.min(i, 10) * 30}ms` }}
                    className={cn("card oc-row flex flex-col gap-3 border border-[var(--border)] p-4 text-left transition hover:-translate-y-0.5 hover:border-[var(--brand)] hover:shadow-dialog", blk && "opacity-60")}>
                    <div className="flex items-center gap-[11px]">
                      <HospLogo code={h.code} />
                      <div className="min-w-0 flex-1"><b className="line-clamp-2 text-[13.5px] font-semibold leading-tight">{h.name}</b><small className="text-[11.5px] text-[var(--text-muted)]">{t("m.lf3.3", { code: h.code, totalEmployees: h.totalEmployees })}</small></div>
                      {blk ? <span className="rounded-full bg-[var(--danger-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--danger-strong)]">{t("m.g10.37")}</span>
                        : due ? <span className={cn("text-[20px] font-bold tabular-nums", rc(h.attendanceRate))}>{h.attendanceRate}%</span> : <span className="text-[13px] text-[var(--text-muted)]">—</span>}
                    </div>
                    <div className="flex flex-col gap-1 text-[12px] text-[var(--text-muted)]">
                      <span className="flex min-w-0 items-center gap-1.5"><Stethoscope className="h-3.5 w-3.5 shrink-0" aria-label={t("m.g10.x.head")} />
                        <span className="truncate">{h.headDoctor ? <><b className="font-semibold text-[var(--text-primary)]">{h.headDoctor.name}</b>{h.headDoctor.phone ? ` · ${h.headDoctor.phone}` : ""}</> : t("m.g10.x.noHead")}</span></span>
                      {h.address && <span className="flex min-w-0 items-center gap-1.5"><MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{h.address}</span></span>}
                      {h.phone && <span className="flex min-w-0 items-center gap-1.5"><Phone className="h-3.5 w-3.5 shrink-0" /><span className="truncate tabular-nums">{h.phone}</span></span>}
                      <span className="flex min-w-0 items-center gap-1.5"><Router className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{meta(h)}</span></span>
                    </div>
                    {sch ? (
                      <>
                        <Bars h={6} parts={[[h.todayPresent, "var(--success)"], [h.todayIncomplete, "var(--warning)"], [h.todayAbsent, "var(--danger)"], [h.todayWaiting ?? 0, WAIT_C]]} />
                        <div className="grid grid-cols-3 gap-1.5 text-[11.5px] text-[var(--text-muted)]">
                          {([[h.todayPresent, t("m.g10.x.present")], [h.todayAbsent, t("m.g10.x.absent")], [h.todayWaiting ?? 0, t("m.g10.x.wait")], [h.todayNoSchedule ?? 0, t("m.g10.x.nosch")], [h.todayLate, t("m.g10.x.late")], [h.todayOnBreak, t("m.g10.x.break")]] as const).map(([v, l]) => <span key={l}><b className="block text-sm text-[var(--text-primary)] tabular-nums">{v}</b>{l}</span>)}
                        </div>
                      </>
                    ) : <p className="text-[13px] text-[var(--text-muted)]">{blk ? t("m.g10.38") : t("m.g10.39")}{!blk && h.todayNoSchedule ? <b className="mt-1 block text-[var(--text-primary)] tabular-nums">{h.todayNoSchedule} {t("m.g10.x.nosch")}</b> : null}</p>}
                  </button>
                );
              })}
            </div>
          </>
        ))}

        {tab === "ab" && (
          <section className="card oc-row overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border)] px-4 py-3.5">
              <div><h2 className="text-[15px] font-semibold">{t("m.g10.40")}</h2><p className="text-[13px] text-[var(--text-muted)]">{t("m.g10.41", { length: late.length })}{wait.length ? t("m.g10.42", { length: wait.length }) : ""}</p></div>
              <select value={hf} onChange={(e) => setHf(e.target.value)} aria-label={t("m.g10.1")} className="input-field !h-[38px] !w-auto"><option value="">{t("m.g10.43")}</option>{H.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select>
            </div>
            {abQ.isLoading ? <div className="m-4 h-48 animate-pulse rounded-[14px] bg-[var(--bg-soft)]" /> : absL.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead><tr className="border-b border-[var(--border)] text-xs font-semibold text-[var(--text-muted)]">{[t("m.g10.44"), t("m.g10.45"), t("m.g10.46"), t("m.g10.47"), t("m.g10.48")].map((tx, i) => <th key={tx} className={cn("whitespace-nowrap px-[18px] py-3", i === 2 && "hidden md:table-cell")}>{tx}</th>)}</tr></thead>
                  <tbody>
                    {[...late, ...(wait.length && late.length ? [null] : []), ...wait].map((a, i) => a === null ? (
                      <tr key="sep"><td colSpan={5} className="bg-[var(--bg-soft)] px-[18px] py-2 text-[11.5px] font-bold uppercase tracking-[.06em] text-[var(--text-muted)]">{t("m.g10.49")}</td></tr>
                    ) : (
                      <tr key={`${a.employeeId}-${i}`} tabIndex={0} aria-label={`${t("m.g10.x.e.open")}: ${a.fullName}`} onClick={() => setEmp(a.employeeId)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setEmp(a.employeeId))}
                        className="group cursor-pointer border-b border-[var(--border)] outline-none last:border-0 hover:bg-[var(--bg-soft)] focus-visible:bg-[var(--bg-soft)]">
                        <td className="px-[18px] py-2.5"><div className="flex items-center gap-3"><Photo name={a.fullName} url={a.photoUrl} size={40} ring={started(a) ? "var(--danger-strong)" : "var(--border-strong)"} /><div><b className="block whitespace-nowrap font-semibold group-hover:text-[var(--brand-strong)]">{a.fullName}</b><small className="whitespace-nowrap text-xs text-[var(--text-muted)]">{a.position}</small></div></div></td>
                        <td className="px-[18px] py-2.5"><b className="block whitespace-nowrap font-medium">{a.hospitalName}</b><small className="text-xs text-[var(--text-muted)]">{a.department}</small></td>
                        <td className="hidden whitespace-nowrap px-[18px] py-2.5 tabular-nums md:table-cell">{a.phone ?? "—"}</td>
                        <td className="whitespace-nowrap px-[18px] py-2.5 tabular-nums">{hm(a.expectedCheckIn)}</td>
                        <td className="px-[18px] py-2.5">{started(a) ? <span className="whitespace-nowrap rounded-full bg-[var(--danger-soft)] px-[9px] py-[3px] text-[11.5px] font-semibold text-[var(--danger-strong)]">{t("m.g10.50", { v1: ago(a) })}</span>
                          : <span className="whitespace-nowrap rounded-full bg-[var(--bg-soft)] px-[9px] py-[3px] text-[11.5px] font-semibold text-[var(--text-muted)]">{t("m.g10.51")}</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <div className="p-10 text-center text-[var(--text-muted)]">{t("m.g10.52")}</div>}
          </section>
        )}

        {tab === "pr" && (
          <section className="card oc-row overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border)] px-4 py-3.5">
              <div><h2 className="text-[15px] font-semibold">{t("m.g10.20")}</h2><p className="text-[13px] text-[var(--text-muted)]">{t("m.g10.53")}</p></div>
              <div className="flex items-center gap-1 rounded-[12px] bg-[var(--bg-soft)] p-1">
                <button type="button" onClick={() => goPm(-1)} aria-label={t("m.g10.54")} className="grid h-8 w-8 place-items-center rounded-[10px] hover:bg-[var(--bg-card)]"><ChevronLeft className="h-4 w-4" /></button>
                <b className="min-w-[120px] text-center text-[13.5px] font-semibold">{monthName((pm - 1) + 1)} {py}</b>
                <button type="button" onClick={() => goPm(1)} disabled={py * 12 + pm >= curIdx} aria-label={t("m.g10.55")} className="grid h-8 w-8 place-items-center rounded-[10px] hover:bg-[var(--bg-card)] disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button>
              </div>
              <button type="button" onClick={() => payXls()} disabled={!!xl} className="btn-secondary !h-[40px] gap-1.5 disabled:opacity-50">
                <FileSpreadsheet className="h-4 w-4 text-[var(--success-strong)]" aria-hidden />{t("m.g10.x.excel")}
              </button>
            </div>
            {prQ.isLoading ? <div className="m-4 h-48 animate-pulse rounded-[14px] bg-[var(--bg-soft)]" /> : (
              <>
                <div className="grid grid-cols-2 gap-3 px-4 pt-3.5 lg:grid-cols-4">
                  {([[t("m.g10.56"), p.totals?.totalBaseSalary], [t("m.g10.57"), p.totals?.totalNetSalary], [t("m.g10.58"), p.totals?.totalBonuses], [t("m.g10.59"), p.totals?.totalDeductions]] as const).map(([l, v]) => (
                    <div key={l} className="rounded-[14px] border border-[var(--border)] px-4 py-3"><small className="text-xs text-[var(--text-muted)]">{l}</small><b className="mt-1 block text-[19px] font-bold tabular-nums">{mshort(v ?? 0)}</b><p className="text-[11.5px] text-[var(--text-muted)]">{t("m.g10.60")}</p></div>
                  ))}
                </div>
                <div className="mt-3.5 overflow-x-auto">
                  <table className="w-full min-w-[720px] text-sm">
                    <thead><tr className="border-b border-[var(--border)] text-xs font-semibold text-[var(--text-muted)]">
                      {[t("m.g10.1"), t("m.g10.44"), t("m.g10.61"), t("m.g10.62"), t("m.g10.63"), t("m.g10.64"), t("m.g10.48"), ""].map((tx, i) => <th key={tx} className={cn("whitespace-nowrap px-[18px] py-3", i === 0 || i === 6 ? "text-left" : "text-right", (i === 4 || i === 5) && "hidden md:table-cell")}>{tx}</th>)}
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
                          <td className="whitespace-nowrap px-[18px] py-2.5 text-xs"><span title={t("m.g10.65")}>✓ {x.paidCount}</span> · <span className="text-[var(--brand-strong)]">{t("m.lf3.4", { approvedCount: x.approvedCount })}</span> · <span className="text-[var(--text-muted)]">{t("m.lf3.5", { draftCount: x.draftCount })}</span></td>
                          <td className="px-2 py-1.5 text-right"><button type="button" onClick={() => payXls(x.hospitalId)} disabled={!!xl} title={t("m.g10.x.payXls")} aria-label={t("m.g10.x.payXls")} className="grid h-8 w-8 place-items-center rounded-[10px] hover:bg-[var(--bg-card)] disabled:opacity-40"><FileSpreadsheet className="h-4 w-4 text-[var(--success-strong)]" /></button></td>
                        </tr>
                      ))}
                      {p.totals && (
                        <tr className="bg-[var(--bg-soft)] font-bold">
                          <td className="px-[18px] py-2.5">{t("m.g10.66")}</td>
                          <td className="px-[18px] py-2.5 text-right tabular-nums">{(p.hospitals ?? []).reduce((a: number, x: any) => a + x.employeeCount, 0)}</td>
                          <td className="px-[18px] py-2.5 text-right tabular-nums">{fmtN(p.totals.totalBaseSalary)}</td>
                          <td className="px-[18px] py-2.5 text-right tabular-nums">{fmtN(p.totals.totalNetSalary)}</td>
                          <td className="hidden px-[18px] py-2.5 text-right tabular-nums md:table-cell">+{fmtN(p.totals.totalBonuses)}</td>
                          <td className="hidden px-[18px] py-2.5 text-right tabular-nums md:table-cell">−{fmtN(p.totals.totalDeductions)}</td>
                          <td /><td />
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        )}

        <p className="flex items-center justify-center gap-1.5 pb-2 text-xs text-[var(--text-muted)]"><Eye className="h-[13px] w-[13px]" />{t("m.g10.67")}</p>
      </div>
      {open && <Detail id={open} date={date} onClose={() => setOpen(null)} onPick={setEmp} />}
      <EmployeeSheet id={emp} date={date} onClose={() => setEmp(null)} />
    </div>
  );
}
