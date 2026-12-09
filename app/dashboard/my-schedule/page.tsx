/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import Link from "next/link";
import { toast } from "sonner";
import {
  Activity, AlarmClock, ArrowLeftRight, Baby, Briefcase, CalendarDays, ChevronLeft, ChevronRight, CalendarX, CheckCircle2, CircleSlash, Coffee, GraduationCap, Moon, Palmtree,
  Send, Sparkles, Sun, Thermometer, UserPlus, UserRoundCheck, X, type LucideIcon,
} from "lucide-react";
import { authApi, schedulePlanningApi, schedulesApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import { EmployeeScreen } from "@/components/employee/EmployeeScreen";
import { ECard } from "@/components/employee/ui";
import { t, useT, type PlainKey } from "@/lib/i18n";
import { dayMonth, monthYear, weekday, weekdayShort, dur } from "@/lib/i18n/format";
import { MyOpenShiftOffers } from "@/components/operational/MyOpenShiftOffers";
import { TelegramLinkCard } from "@/components/employee/TelegramLinkCard";

const DAY = "bg-[var(--shift-day-soft)] text-[var(--shift-day-strong)]", NIGHT = "bg-[var(--shift-night-soft)] text-[var(--shift-night-strong)]";
const OFF: Record<string, [PlainKey, LucideIcon, string]> = {
  DAY_OFF: ["attendance.dayOff", Coffee, "var(--text-muted)"],
  VACATION: ["attendance.vacation", Palmtree, "oklch(55% .08 195)"],
  SICK: ["leave.sick", Thermometer, "oklch(58% .13 350)"],
  HOLIDAY: ["schedule.holiday", Sparkles, "oklch(56% .11 305)"],
  MATERNITY_LEAVE: ["leave.maternity", Baby, "oklch(55% .08 195)"],
  TRAINING: ["attendance.training", GraduationCap, "var(--text-muted)"],
  OTHER_ABSENCE: ["w.att.other", CircleSlash, "var(--text-muted)"],
};
const night = (s: any) => s?.shift?.type === "NIGHTTIME" || s?.shift?.isOvernight;
const p2 = (n: number) => String(n).padStart(2, "0");
const span = (sh: any) => { const [a, b] = [sh.startTime, sh.endTime].map((x: string) => { const [h, m] = x.split(":").map(Number); return h * 60 + m; }); return (b - a + (b <= a ? 1440 : 0)) / 60; };
const RT: Record<string, [PlainKey, LucideIcon, string]> = { SUBSTITUTION: ["w.sch.rtSub", UserPlus, DAY], SWAP: ["schedule.swapShift", ArrowLeftRight, NIGHT], ABSENCE: ["w.sch.rtAbs", CalendarX, "bg-[var(--danger-soft)] text-[var(--danger-strong)]"] };
const RS: Record<string, [PlainKey, string]> = {
  PENDING: ["status.pending", "bg-[var(--warning-soft)] text-[var(--warning-strong)]"], REQUESTED: ["status.pending", "bg-[var(--warning-soft)] text-[var(--warning-strong)]"],
  ACCEPTED: ["w.st.accepted", "bg-[var(--brand-soft)] text-[var(--brand-strong)]"], APPROVED: ["status.approved", "bg-[var(--success-soft)] text-[var(--success-strong)]"],
  REJECTED: ["status.rejected", "bg-[var(--danger-soft)] text-[var(--danger-strong)]"], CANCELLED: ["status.cancelled", "bg-[var(--bg-soft)] text-[var(--text-muted)]"],
};

/** Keyingi (yoki joriy) smena va unga qolgan vaqt — har soniyada yangilanadi */
function NextShift({ list }: { list: any[] }) {
  useT();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const iv = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(iv); }, []);
  const ups = useMemo(() => list.filter((s) => s.status === "WORKING" && s.shift).map((s) => {
    const st = dayjs(`${dayjs(s.date).format("YYYY-MM-DD")}T${s.shift.startTime}`);
    return { s, st: +st, en: +st.add(span(s.shift), "hour") };
  }).sort((a, b) => a.st - b.st), [list]);
  const cur = ups.find((o) => now >= o.st && now < o.en), o = cur ?? ups.find((x) => x.st > now);
  if (!o) return <div className="rounded-[18px] border border-[var(--border)] bg-[var(--bg-card)] p-4 text-[13px] text-[var(--text-muted)]">{t("w.sch.noUpcoming")}</div>;
  const ms = (cur ? o.en : o.st) - now, dd = Math.floor(ms / 864e5), hh = Math.floor(ms / 36e5) % 24, mi = Math.floor(ms / 6e4) % 60, ss = Math.floor(ms / 1e3) % 60;
  const d = dayjs(o.st), tday = dayjs().startOf("day"), diff = d.startOf("day").diff(tday, "day");
  const label = diff === 0 ? t("attendance.today") : diff === 1 ? t("common.tomorrow") : `${weekday(d.day())}, ${dayMonth(d)}`, nt = night(o.s), I = nt ? Moon : Sun;
  return (
    <div className="relative z-[1] flex flex-col gap-2.5 rounded-[18px] border border-[var(--border)] bg-[var(--bg-card)] px-[18px] py-4 shadow-card">
      <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--text-muted)]">{cur ? <Activity className="h-[15px] w-[15px]" /> : <AlarmClock className="h-[15px] w-[15px]" />}{t(cur ? "w.sch.onShift" : "w.sch.next")}</div>
      <div className="flex items-center gap-2.5">
        <span className={cn("grid h-[38px] w-[38px] flex-none place-items-center rounded-[12px]", nt ? NIGHT : DAY)}><I className="h-[18px] w-[18px]" /></span>
        <div><b className="block font-semibold">{label}, {o.s.shift.startTime}</b><span className="text-[12.5px] text-[var(--text-muted)]">{o.s.shift.name ?? t(nt ? "shift.nightShort" : "w.sch.dayShort")} · {o.s.shift.startTime}–{o.s.shift.endTime}{o.s.shift.isOvernight ? " (+1)" : ""}</span></div>
      </div>
      <div className="flex gap-1.5">
        {([...(dd ? [[dd, t("w.cd.day")]] : []), [p2(hh), t("w.cd.hour")], [p2(mi), t("w.cd.min")], [p2(ss), t("w.cd.sec")]] as [any, string][]).map(([v, l]) => (
          <span key={l} className="flex-1 rounded-[12px] bg-[var(--bg-soft)] px-1 py-2 text-center text-[10.5px] text-[var(--text-muted)]"><b className="block text-[22px] font-semibold tabular-nums tracking-[-.02em] text-[var(--text-primary)]">{v}</b>{l}</span>
        ))}
      </div>
      {cur && <><div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-soft)]"><i className="block h-full rounded-full bg-[var(--success)] transition-[width] duration-1000" style={{ width: `${((now - o.st) / (o.en - o.st)) * 100}%` }} /></div><span className="text-[12.5px] text-[var(--text-muted)]">{t("w.sch.left")}</span></>}
    </div>
  );
}

function ChangeForm({ s, onClose }: { s: any; onClose: () => void }) {
  useT();
  const qc = useQueryClient();
  const [type, setType] = useState("SUBSTITUTION");
  const [rep, setRep] = useState("");
  const [cp, setCp] = useState("");
  const [abs, setAbs] = useState("SICK");
  const [reason, setReason] = useState("");
  const opt = useQuery<any>({ queryKey: ["my-schedule-change-options", s.sourceEntryId], queryFn: () => schedulePlanningApi.myChangeOptions(s.sourceEntryId) });
  const m = useMutation({
    mutationFn: () => schedulePlanningApi.createChange({ type, primaryEntryId: s.sourceEntryId, ...(type === "SUBSTITUTION" && { replacementEmployeeId: rep }), ...(type === "SWAP" && { counterpartEntryId: cp }), ...(type !== "SWAP" && { absenceEntryType: abs }), reason: reason.trim() }),
    onSuccess: () => { toast.success(t("w.sch.changeSent")); onClose(); qc.invalidateQueries({ queryKey: ["my-schedule-change-requests"] }); },
    onError: (e: any) => toast.error(e?.response?.data?.message || t("w.sch.notSent")),
  });
  const sel = "input-field font-normal";
  const ok = reason.trim() && !(type === "SUBSTITUTION" && !rep) && !(type === "SWAP" && !cp);
  return (
    <div className="emp-ddin flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">{t("w.sch.changeType")}
        <select value={type} onChange={(e) => setType(e.target.value)} className={sel}><option value="SUBSTITUTION">{t("w.sch.optSub")}</option><option value="SWAP">{t("w.sch.optSwap")}</option><option value="ABSENCE">{t("w.sch.optAbs")}</option></select>
      </label>
      {type === "SUBSTITUTION" && <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">{t("w.sch.replacement")}
        <select value={rep} onChange={(e) => setRep(e.target.value)} disabled={opt.isLoading} className={sel}><option value="">{t(opt.isLoading ? "w.loading" : "w.sch.pickEmp")}</option>{(opt.data?.replacementEmployees ?? []).map((x: any) => <option key={x.id} value={x.id}>{x.fullName}{x.position?.name ? ` — ${x.position.name}` : ""}</option>)}</select></label>}
      {type === "SWAP" && <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">{t("w.sch.swapWith")}
        <select value={cp} onChange={(e) => setCp(e.target.value)} disabled={opt.isLoading} className={sel}><option value="">{t(opt.isLoading ? "w.loading" : "w.sch.pickShift")}</option>{(opt.data?.counterpartEntries ?? []).map((x: any) => <option key={x.id} value={x.id}>{x.employee.fullName} — {dayjs(x.workDate).format("DD.MM")} · {x.shift?.startTime}–{x.shift?.endTime}</option>)}</select></label>}
      {type !== "SWAP" && <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">{t("w.sch.reasonType")}
        <select value={abs} onChange={(e) => setAbs(e.target.value)} className={sel}><option value="SICK">{t("leave.sick")}</option><option value="DAY_OFF">{t("w.sch.excusedDay")}</option><option value="VACATION">{t("leave.vacationSub")}</option><option value="MATERNITY_LEAVE">{t("leave.maternity")}</option><option value="TRAINING">{t("attendance.training")}</option><option value="OTHER_ABSENCE">{t("w.sch.otherReason")}</option></select></label>}
      <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">{t("w.note")}<textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} placeholder={t("w.sch.reasonPh")} className="input-field resize-none py-2.5 font-normal" /></label>
      <div className="flex gap-2">
        <button type="button" onClick={onClose} className="btn-secondary flex-1 justify-center"><X className="h-4 w-4" />{t("common.cancel")}</button>
        <button type="button" disabled={!ok || m.isPending} onClick={() => m.mutate()} className="btn-primary flex-[2] justify-center"><Send className="h-4 w-4" />{t(m.isPending ? "w.sending" : "w.sendRequest")}</button>
      </div>
    </div>
  );
}

export default function MySchedulePage() {
  useT();
  const qc = useQueryClient();
  const now = dayjs();
  const [month, setMonth] = useState(now.month() + 1);
  const [year, setYear] = useState(now.year());
  const [sel, setSel] = useState<number | null>(null);
  const [form, setForm] = useState(false);
  const maxIdx = now.add(2, "month"), idx = dayjs(`${year}-${p2(month)}-01`);
  const isCur = month === now.month() + 1 && year === now.year();
  const go = (d: number) => { const n = idx.add(d, "month"); if (d > 0 && !n.isBefore(maxIdx.add(1, "month"), "month")) return; setMonth(n.month() + 1); setYear(n.year()); setSel(null); setForm(false); };

  const { data: list = [], isLoading } = useQuery<any[]>({ queryKey: ["my-schedule", month, year], queryFn: () => schedulesApi.my({ month, year }), staleTime: 300_000 });
  // Keyingi smena sanog'i oy chegarasida ham ishlashi uchun joriy va keyingi oy
  const nx = now.add(1, "month");
  const { data: curList = [] } = useQuery<any[]>({ queryKey: ["my-schedule", now.month() + 1, now.year()], queryFn: () => schedulesApi.my({ month: now.month() + 1, year: now.year() }), staleTime: 300_000 });
  const { data: nxList = [] } = useQuery<any[]>({ queryKey: ["my-schedule", nx.month() + 1, nx.year()], queryFn: () => schedulesApi.my({ month: nx.month() + 1, year: nx.year() }), staleTime: 300_000 });
  const { data: cfg } = useQuery<any>({ queryKey: ["my-schedule-planning-config"], queryFn: () => schedulePlanningApi.config() });
  const { data: reqs = [] } = useQuery<any[]>({ queryKey: ["my-schedule-change-requests"], queryFn: () => schedulePlanningApi.myChanges(), enabled: cfg?.postCoverageEnabled === true });
  const { data: profile } = useQuery({ queryKey: ["auth-profile"], queryFn: () => authApi.profile() });
  const emp = (profile as any)?.employee;
  const accept = useMutation({
    mutationFn: (id: string) => schedulePlanningApi.acceptChange(id),
    onSuccess: () => { toast.success(t("w.sch.accepted")); qc.invalidateQueries({ queryKey: ["my-schedule-change-requests"] }); },
    onError: (e: any) => toast.error(e?.response?.data?.message || t("w.sch.notAccepted")),
  });

  const map = useMemo(() => new Map(list.map((s) => [dayjs(s.date).date(), s])), [list]);
  const first = idx.startOf("month"), lead = (first.day() + 6) % 7, nDays = first.daysInMonth();
  const pick = sel ?? (isCur ? now.date() : 1);
  const work = list.filter((s) => s.status === "WORKING"), nt = work.filter(night).length;
  const x = map.get(pick), d = first.date(pick), fut = !d.isBefore(now, "day");
  const stats = [[Briefcase, t("w.sch.workDays"), work.length, "bg-[var(--brand-soft)] text-[var(--brand-strong)]"], [Coffee, t("attendance.dayOff"), list.filter((s) => s.status === "DAY_OFF").length, "bg-[var(--warning-soft)] text-[var(--warning-strong)]"], [Sun, t("w.sch.dayShort"), work.length - nt, DAY], [Moon, t("shift.night"), nt, NIGHT]] as const;

  return (
    <EmployeeScreen title={t("schedule.title")}>
      <ECard delay={80} className="relative flex flex-col gap-4 overflow-hidden bg-[linear-gradient(120deg,var(--brand-soft),var(--bg-card)_65%)] p-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--brand-strong)]"><CalendarDays className="h-3.5 w-3.5" />{t("schedule.title")}</span>
          <h2 className="mb-0.5 mt-2 text-[22px] font-semibold">{monthYear(month, year)}</h2>
          {emp && <p className="text-[13px] text-[var(--text-muted)]">{[emp.department?.name, emp.position?.name].filter(Boolean).join(" · ")}</p>}
          <div className="mt-2.5 flex items-center gap-2">
            <div className="flex overflow-hidden rounded-[12px] border border-[var(--border)] bg-[var(--bg-card)]">
              <button type="button" onClick={() => go(-1)} aria-label={t("common.prevMonth")} className="grid h-9 w-9 place-items-center hover:bg-[var(--bg-soft)]"><ChevronLeft className="h-[18px] w-[18px]" /></button>
              <button type="button" onClick={() => go(1)} aria-label={t("common.nextMonth")} disabled={!idx.isBefore(maxIdx, "month")} className="grid h-9 w-9 place-items-center border-l border-[var(--border)] hover:bg-[var(--bg-soft)] disabled:opacity-30"><ChevronRight className="h-[18px] w-[18px]" /></button>
            </div>
            {!isCur && <button type="button" onClick={() => { setMonth(now.month() + 1); setYear(now.year()); setSel(null); }} className="btn-secondary !min-h-9 !px-3 text-[13px]">{t("w.sch.thisMonth")}</button>}
          </div>
        </div>
        <NextShift list={[...curList, ...nxList]} />
      </ECard>

      <MyOpenShiftOffers />

      <ECard delay={120} className="p-3">
        <div className="grid grid-cols-7 gap-1">
          {[1, 2, 3, 4, 5, 6, 0].map(weekdayShort).map((w) => <div key={w} className="pb-1.5 pt-1 text-center text-xs font-semibold text-[var(--text-muted)]">{w}</div>)}
          {Array.from({ length: lead }, (_, i) => <span key={`e${i}`} />)}
          {Array.from({ length: nDays }, (_, i) => {
            const dn = i + 1, s = map.get(dn), dt = first.date(dn), past = dt.isBefore(now, "day"), tod = dt.isSame(now, "day"), w = s?.status === "WORKING", n = w && night(s), off = s && !w ? OFF[s.status] : null, OI = off?.[1];
            return (
              <button key={dn} type="button" onClick={() => { setSel(dn); setForm(false); }} style={{ animationDelay: `${(i + lead) * 12}ms` }}
                className={cn("emp-dy relative flex min-h-[62px] flex-col items-center justify-between overflow-hidden rounded-[12px] border border-[var(--border)] bg-[var(--bg-card)] p-[5px] transition hover:-translate-y-0.5",
                  past && "opacity-50", tod && "border-2 border-[var(--brand)]", pick === dn && "border-[var(--brand)] shadow-[0_0_0_4px_var(--brand-soft)]", n && "bg-[linear-gradient(180deg,var(--bg-card)_40%,var(--shift-night-soft))]")}>
                <span className={cn("grid h-[22px] w-[22px] place-items-center rounded-lg text-[12.5px] font-semibold", tod && "bg-[var(--brand)] text-white")}>{dn}</span>
                {isLoading ? <i className="h-5 w-full animate-pulse rounded-lg bg-[var(--bg-soft)]" />
                  : w ? <span className={cn("grid w-full place-items-center rounded-[10px] px-1.5 py-1", n ? NIGHT : DAY)}>{n ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}</span>
                  : OI ? <span className="grid place-items-center py-1" style={{ color: off![2] }}><OI className="h-3.5 w-3.5" /></span> : <span />}
              </button>
            );
          })}
        </div>
        <div className="mt-3.5 flex flex-wrap gap-3 text-xs text-[var(--text-muted)]">
          {([[t("w.sch.dayShort"), "var(--shift-day)"], [t("shift.nightShort"), "var(--shift-night)"], [t("attendance.dayOff"), "var(--border)"], [t("attendance.vacation"), "oklch(55% .08 195)"], [t("schedule.holiday"), "oklch(56% .11 305)"]] as const).map(([l, c]) => <span key={l} className="flex items-center gap-1.5"><i className="h-3 w-3 rounded" style={{ background: c }} />{l}</span>)}
        </div>
      </ECard>

      <ECard delay={160} className="flex flex-col gap-3.5 p-[18px]">
        <div><span className="text-[13px] text-[var(--text-muted)]">{weekday(d.day())}{d.isSame(now, "day") ? ` · ${t("attendance.today")}` : ""}</span><h3 className="text-[22px] font-semibold">{dayMonth(d)} {d.year()}</h3></div>
        {x?.status === "WORKING" && x.shift ? (
          <>
            <div className={cn("flex items-center gap-3 rounded-[16px] p-3.5", night(x) ? NIGHT : DAY)}>
              {night(x) ? <Moon className="h-[26px] w-[26px]" /> : <Sun className="h-[26px] w-[26px]" />}
              <div><b className="block font-semibold">{x.shift.name ?? t(night(x) ? "shift.night" : "shift.day")}</b><span className="text-[13px] opacity-85">{x.shift.startTime} — {x.shift.endTime}{x.shift.isOvernight ? ` ${t("w.sch.nextDayParen")}` : ""}</span></div>
            </div>
            <div>
              {([[t("w.sch.duration"), dur(Math.round(span(x.shift) * 60))], [t("w.sch.grace"), x.shift.graceMinutes != null ? dur(x.shift.graceMinutes) : "—"], [t("attendance.lunch"), x.shift.lunchStart ? `${x.shift.lunchStart}–${x.shift.lunchEnd}` : "—"]] as const).map(([l, v], i) => (
                <div key={l} className={cn("flex justify-between py-[9px] text-[13px]", i > 0 && "border-t border-[var(--border)]")}><span className="text-[var(--text-muted)]">{l}</span><b className="font-semibold">{v}</b></div>
              ))}
            </div>
            {fut && x.sourceEntryId && (form ? <ChangeForm key={x.sourceEntryId} s={x} onClose={() => setForm(false)} />
              : <button type="button" onClick={() => setForm(true)} className="btn-secondary justify-center"><ArrowLeftRight className="h-4 w-4" />{t("w.sch.requestChange")}</button>)}
            {fut && !x.sourceEntryId && <Link href="/dashboard/my-swaps/new" className="btn-secondary justify-center"><ArrowLeftRight className="h-4 w-4" />{t("swap.title")}</Link>}
          </>
        ) : x && OFF[x.status] ? (
          <div className="flex items-center gap-3 rounded-[16px] bg-[var(--bg-soft)] p-3.5" style={{ color: OFF[x.status][2] }}>
            {(() => { const I = OFF[x.status][1]; return <I className="h-[26px] w-[26px]" />; })()}
            <div><b className="block font-semibold">{t(OFF[x.status][0])}</b><span className="text-[13px] text-[var(--text-muted)]">{x.note || t("w.sch.noShift")}</span></div>
          </div>
        ) : <span className="text-[13px] text-[var(--text-muted)]">{t("shift.notSet")}</span>}
      </ECard>

      <section className="grid grid-cols-2 gap-2.5">
        {stats.map(([I, l, v, c], k) => (
          <ECard key={l} delay={120 + k * 30} className="flex items-center gap-3 p-3.5">
            <span className={cn("grid h-10 w-10 flex-none place-items-center rounded-[12px]", c)}><I className="h-[18px] w-[18px]" /></span>
            <div><span className="text-[12.5px] text-[var(--text-muted)]">{l}</span><b className="block text-[20px] font-semibold tabular-nums">{v}</b></div>
          </ECard>
        ))}
      </section>

      {reqs.length > 0 && (
        <ECard delay={200} className="flex flex-col gap-2.5">
          <div><h3 className="flex items-center gap-2 font-semibold"><UserRoundCheck className="h-[18px] w-[18px] text-[var(--brand-strong)]" />{t("w.sch.changes")}</h3><p className="text-[12.5px] text-[var(--text-muted)]">{t("w.sch.changesSub")}</p></div>
          {reqs.map((r: any) => {
            const rt = RT[r.type] ?? RT.ABSENCE, TI = rt[1], st = RS[r.status];
            return (
              <div key={r.id} className="grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 rounded-[16px] border border-[var(--border)] px-3.5 py-3">
                <span className={cn("grid h-10 w-10 place-items-center rounded-[12px]", rt[2])}><TI className="h-[18px] w-[18px]" /></span>
                <div className="min-w-0"><b className="block text-[13.5px] font-semibold">{t(r.canAccept ? "w.sch.incoming" : rt[0])}</b><span className="text-[12.5px] text-[var(--text-muted)]">{r.primaryEntry?.employee?.fullName} · {dayjs(r.primaryEntry?.workDate).format("DD.MM.YYYY")}{r.reason ? ` · ${r.reason}` : ""}</span></div>
                {r.canAccept ? <button type="button" disabled={accept.isPending} onClick={() => accept.mutate(r.id)} className="btn-primary !min-h-8 !px-2.5 text-[12.5px]"><CheckCircle2 className="h-4 w-4" />{t("w.accept")}</button>
                  : <span className={cn("whitespace-nowrap rounded-full px-[9px] py-[3px] text-[11.5px] font-semibold", st?.[1] ?? "bg-[var(--bg-soft)]")}>{st ? t(st[0]) : r.status}</span>}
              </div>
            );
          })}
        </ECard>
      )}

      <TelegramLinkCard compact />
    </EmployeeScreen>
  );
}
