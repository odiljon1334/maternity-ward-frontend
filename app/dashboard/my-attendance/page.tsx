/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import {
  AlertTriangle, Baby, CalendarCheck, CalendarClock, CalendarX, CheckCircle2, CircleSlash, ClipboardX, Clock, GraduationCap,
  Hourglass, LogIn, LogOut, Moon, Palmtree, ScanFace, Smartphone, Sparkles, Thermometer, Timer, Utensils, XCircle, type LucideIcon,
} from "lucide-react";
import { attendanceApi, schedulesApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import { EmployeeScreen } from "@/components/employee/EmployeeScreen";
import { ECard, MonthNav, Ring, mm } from "@/components/employee/ui";
import { useT, type PlainKey } from "@/lib/i18n";
import { dateWeekday, dayMonth } from "@/lib/i18n/format";

// Davomat va grafik holatlari: nom, ikonka, belgi rangi, katak klassi (dizayn .dy.*)
const SM: Record<string, [PlainKey, LucideIcon, string, string]> = {
  PRESENT: ["attendance.present", CheckCircle2, "var(--success)", "bg-[var(--success-soft)] text-[var(--success-strong)]"],
  LATE: ["attendance.late", AlertTriangle, "var(--warning)", "bg-[var(--warning-soft)] text-[var(--warning-strong)]"],
  INCOMPLETE: ["w.att.incomplete", AlertTriangle, "var(--warning)", "bg-[var(--warning-soft)] text-[var(--warning-strong)] [&_i]:!bg-transparent [&_i]:shadow-[inset_0_0_0_1.5px_currentColor]"],
  ABSENT: ["attendance.absent", XCircle, "var(--danger)", "bg-[var(--danger-soft)] text-[var(--danger-strong)]"],
  EARLY_LEAVE: ["attendance.earlyLeave", Clock, "oklch(60% .12 255)", "bg-[oklch(94%_.03_250)] text-[oklch(46%_.11_255)] dark:bg-[oklch(32%_.05_255)] dark:text-[oklch(86%_.06_255)]"],
  LATE_EARLY: ["w.att.lateEarly", AlertTriangle, "oklch(58% .13 300)", "bg-[oklch(94%_.035_300)] text-[oklch(46%_.12_300)] dark:bg-[oklch(32%_.05_300)] dark:text-[oklch(86%_.06_300)]"],
  DAY_OFF: ["attendance.dayOff", Moon, "var(--border)", "text-[var(--text-muted)] [&_i]:hidden"],
  VACATION: ["attendance.vacation", Palmtree, "var(--brand)", "bg-[var(--brand-soft)] text-[var(--brand-strong)]"],
  MATERNITY_LEAVE: ["leave.maternity", Baby, "var(--brand)", "bg-[var(--brand-soft)] text-[var(--brand-strong)]"],
  SICK: ["leave.sick", Thermometer, "oklch(62% .13 350)", "bg-[oklch(95%_.03_340)] text-[oklch(48%_.12_350)] dark:bg-[oklch(32%_.04_350)] dark:text-[oklch(86%_.06_350)]"],
  HOLIDAY: ["schedule.holiday", Sparkles, "oklch(72% .12 80)", "bg-[oklch(95%_.05_85)] text-[oklch(48%_.1_70)] dark:bg-[oklch(33%_.05_85)] dark:text-[oklch(88%_.07_85)]"],
  TRAINING: ["attendance.training", GraduationCap, "var(--text-muted)", ""],
  OTHER_ABSENCE: ["w.att.other", CircleSlash, "var(--text-muted)", ""],
};
const hm = (iso?: string | null) => (iso ? dayjs(iso).format("HH:mm") : null);
const SRC: Record<string, [PlainKey, LucideIcon]> = { TERMINAL: ["w.src.terminal", ScanFace], MOBILE: ["w.src.mobile", Smartphone], MANUAL: ["w.src.manual", ClipboardX] };

export default function MyAttendancePage() {
  const t = useT();
  const now = dayjs();
  const [month, setMonth] = useState(now.month() + 1);
  const [year, setYear] = useState(now.year());
  const [sel, setSel] = useState<number | null>(null);
  const cur = month === now.month() + 1 && year === now.year();

  const recQ = useQuery({ queryKey: ["my-attendance", month, year], queryFn: () => attendanceApi.my({ month, year }), staleTime: 120_000 });
  const schQ = useQuery({ queryKey: ["my-schedule", month, year], queryFn: () => schedulesApi.my({ month, year }), staleTime: 300_000 });
  const loading = recQ.isLoading || schQ.isLoading;
  const stats = (recQ.data as any)?.stats ?? {};

  const days = useMemo(() => {
    const recs = new Map<string, any>((((recQ.data as any)?.records ?? []) as any[]).filter((r) => r.status !== "PLANNED").map((r) => [dayjs(r.workDate).format("YYYY-MM-DD"), r]));
    const sch = new Map<string, any>(((Array.isArray(schQ.data) ? schQ.data : []) as any[]).map((s) => [dayjs(s.date).format("YYYY-MM-DD"), s]));
    const first = dayjs(`${year}-${String(month).padStart(2, "0")}-01`);
    return Array.from({ length: first.daysInMonth() }, (_, i) => {
      const dt = first.add(i, "day"), key = dt.format("YYYY-MM-DD"), s = sch.get(key), r = recs.get(key);
      const schStatus: string = s?.status ?? (dt.day() === 0 ? "DAY_OFF" : "WORKING");
      return { d: i + 1, dt, wd: dt.day(), rec: r, sch: s, schStatus, fut: dt.isAfter(now, "day"), today: dt.isSame(now, "day") };
    });
  }, [recQ.data, schQ.data, month, year]); // eslint-disable-line react-hooks/exhaustive-deps

  const lead = days.length ? (days[0].wd + 6) % 7 : 0;
  const pick = sel && days[sel - 1] ? sel : cur ? now.date() : [...days].reverse().find((x) => x.rec)?.d ?? 1;
  const x = days[pick - 1];
  const hasAny = days.some((d) => d.rec) || days.some((d) => d.sch);
  const total = stats.totalDays ?? 0, late = stats.late ?? 0, present = stats.present ?? 0;
  const pct = total ? Math.round((present / total) * 100) : 0;
  const used = Array.from(new Set(days.map((d) => d.rec?.status ?? (d.schStatus !== "WORKING" ? d.schStatus : "")).filter((k) => SM[k])));

  return (
    <EmployeeScreen title={t("attendance.title")} action={<MonthNav month={month} year={year} max={{ month: now.month() + 1, year: now.year() }} onChange={(m, y) => { setMonth(m); setYear(y); setSel(null); }} />}>
      {loading ? (
        <>
          <ECard><div className="flex items-center gap-4"><div className="h-[84px] w-[84px] animate-pulse rounded-full bg-[var(--bg-soft)]" /><div className="grid flex-1 grid-cols-2 gap-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-[52px] animate-pulse rounded-[14px] bg-[var(--bg-soft)]" />)}</div></div></ECard>
          <ECard><div className="h-[250px] animate-pulse rounded-[14px] bg-[var(--bg-soft)]" /></ECard>
        </>
      ) : !hasAny ? (
        <ECard className="flex flex-col items-center gap-2 px-2.5 py-[26px] text-center text-[13.5px] text-[var(--text-muted)]">
          <CalendarX className="h-[34px] w-[34px] text-[var(--border)]" />
          <b className="text-[var(--text-primary)]">{t("month.noData")}</b>{t("w.att.emptySub")}
        </ECard>
      ) : (
        <>
          <ECard delay={40}>
            <div className="flex items-center gap-4">
              <Ring pct={pct} label={t("w.att.workDays")} color={pct >= 90 ? "var(--success)" : pct >= 75 ? "var(--warning)" : "var(--danger)"} />
              <div className="grid flex-1 grid-cols-2 gap-2">
                {([[t("attendance.present"), present - late, "var(--success)"], [t("attendance.late"), late, "var(--warning)"], [t("attendance.absent"), stats.absent ?? 0, "var(--danger)"], [t("month.totalLate"), mm(stats.totalLateMin ?? 0), "var(--text-muted)"]] as const).map(([l, v, c]) => (
                  <div key={l} className="rounded-[14px] bg-[var(--bg-soft)] px-[11px] py-[9px]">
                    <small className="flex items-center gap-[5px] text-[11.5px] text-[var(--text-muted)]"><i className="h-[7px] w-[7px] rounded-full" style={{ background: c }} />{l}</small>
                    <b className="mt-px block text-[18px] font-semibold tabular-nums">{v}</b>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2 border-t border-dashed border-[var(--border)] pt-3 text-[12.5px] text-[var(--text-muted)]">
              <CalendarCheck className="h-[15px] w-[15px]" /><span>{t("w.att.recorded", { n: total })}</span>
              {(stats.totalOvertimeMin ?? 0) > 0 && <span className="ml-auto font-semibold text-[var(--success-strong)]">{t("attendance.overtime", { duration: mm(stats.totalOvertimeMin) })}</span>}
            </div>
          </ECard>

          <ECard delay={80}>
            <div role="grid" aria-label={t("attendance.calendar")} className="grid grid-cols-7 gap-[5px]">
              {[1, 2, 3, 4, 5, 6, 0].map((n) => t(`weekdayShort.${n}` as PlainKey)).map((w) => <div key={w} className="pb-1 text-center text-[11px] font-semibold text-[var(--text-muted)]">{w}</div>)}
              {Array.from({ length: lead }, (_, i) => <span key={`e${i}`} />)}
              {days.map((d, i) => {
                const k: string = d.rec?.status ?? (d.schStatus !== "WORKING" ? d.schStatus : "");
                const lab = t(k && SM[k] ? SM[k][0] : d.fut ? "day.future" : "w.att.none");
                return (
                  <button key={d.d} type="button" onClick={() => setSel(d.d)} aria-label={`${dayMonth(d.dt)}: ${lab}`} aria-pressed={pick === d.d}
                    style={{ animationDelay: `${i * 12}ms` }}
                    className={cn("emp-dy relative flex aspect-[1/1.08] flex-col items-center justify-center gap-[3px] rounded-[12px] text-[13.5px] font-semibold tabular-nums transition-transform active:scale-[.92]",
                      k && SM[k] ? SM[k][3] || "bg-[var(--bg-soft)]" : d.fut ? "text-[var(--text-muted)] shadow-[inset_0_0_0_1px_var(--border)] [&_i]:hidden" : "bg-[var(--bg-soft)]",
                      pick === d.d && "shadow-[0_0_0_2px_var(--text-primary)]",
                      d.today && "after:absolute after:-inset-[3px] after:rounded-[14px] after:border-2 after:border-[var(--brand)]")}>
                    {d.d}<i className="h-1.5 w-1.5 rounded-full bg-current opacity-90" />
                  </button>
                );
              })}
            </div>
            {used.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 text-[11.5px] text-[var(--text-muted)]">
                {used.map((k) => <span key={k} className="flex items-center gap-[5px]"><i className="h-[9px] w-[9px] rounded-[3px]" style={{ background: SM[k][2] }} />{t(SM[k][0])}</span>)}
              </div>
            )}
          </ECard>

          {x && <DayCard key={`${month}-${pick}`} x={x} />}
        </>
      )}
    </EmployeeScreen>
  );
}

function DayCard({ x }: { x: any }) {
  const t = useT();
  const r = x.rec, sh = x.sch?.shift, k: string = r?.status ?? x.schStatus;
  const c = SM[k];
  const head = (Icon: LucideIcon, color: string, title: string, s?: string) => (
    <div className="-mx-4 -mt-4 mb-3.5 flex items-center gap-3 border-b border-[var(--border)] px-4 py-3.5">
      <span className="grid h-10 w-10 flex-none place-items-center rounded-[13px] bg-[var(--bg-soft)]" style={{ color }}><Icon className="h-5 w-5" /></span>
      <div><b className="block text-[15px] font-semibold">{dateWeekday(x.dt)}</b><small className="text-[12.5px] text-[var(--text-muted)]">{title}{s ? ` · ${s}` : ""}</small></div>
    </div>
  );
  const shiftName = sh ? t(sh.type === "NIGHTTIME" || sh.isOvernight ? "shift.night" : "shift.day") : "";
  const row = (Icon: LucideIcon, l: string, v: React.ReactNode, i: number) => (
    <div key={l} className={cn("grid grid-cols-[auto_1fr_auto] items-center gap-3 py-2.5 text-[13.5px]", i > 0 ? "border-t border-[var(--border)]" : "pt-0")}>
      <Icon className="h-[17px] w-[17px] text-[var(--text-muted)]" /><span className="text-[var(--text-muted)]">{l}</span><b className="text-right font-semibold tabular-nums">{v}</b>
    </div>
  );
  let body: React.ReactNode;
  if (r && c) {
    const late = r.lateMinutes ?? 0, early = r.earlyLeaveMin ?? 0;
    const lunch = r.lunchOut && r.lunchIn ? `${hm(r.lunchOut)} – ${hm(r.lunchIn)}` : null;
    const worked = r.netWorkMin || (r.checkIn && r.checkOut ? dayjs(r.checkOut).diff(r.checkIn, "minute") : 0);
    const src = r.checkInSource ? SRC[r.checkInSource] : null;
    const rows: [LucideIcon, string, React.ReactNode][] = [];
    if (sh) rows.push([CalendarClock, t("attendance.planned"), <>{sh.startTime} – {sh.endTime}{sh.isOvernight && <small className="ml-1 font-medium text-[var(--text-muted)]">({t("w.nextDay")})</small>}</>]);
    rows.push([LogIn, t("attendance.checkIn"), <>{hm(r.checkIn) ?? "—"}{late > 0 ? <em className="block text-[11.5px] font-semibold not-italic text-[var(--warning-strong)]">{t("attendance.lateMin", { n: late })}</em> : r.checkIn ? <em className="block text-[11.5px] font-semibold not-italic text-[var(--success-strong)]">{t("attendance.onTime")}</em> : r.status === "INCOMPLETE" ? <em className="block text-[11.5px] font-semibold not-italic text-[var(--warning-strong)]">{t("w.att.incomplete")}</em> : null}</>]);
    rows.push([LogOut, t("attendance.checkOut"), <>{hm(r.checkOut) ?? (x.today && r.checkIn ? <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--success-soft)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--success-strong)]"><i className="h-[7px] w-[7px] rounded-full bg-current motion-safe:animate-pulse" />{t("w.att.notLeft")}</span> : "—")}{early > 0 && <em className="block text-[11.5px] font-semibold not-italic text-[var(--danger-strong)]">{t("attendance.earlyMin", { n: early })}</em>}</>]);
    if (lunch) rows.push([Utensils, t("attendance.lunch"), lunch]);
    if (worked > 0) rows.push([Timer, t("attendance.totalWork"), mm(worked)]);
    if (src) rows.push([src[1], t("w.att.source"), <span key="src" className="font-medium">{t(src[0])}</span>]);
    body = <>{head(c[1], c[2], t(c[0]), shiftName)}<div className="flex flex-col">{rows.map(([I, l, v], i) => row(I, l, v, i))}</div></>;
  } else if (x.schStatus !== "WORKING" && SM[x.schStatus]) {
    const s = SM[x.schStatus];
    body = <>{head(s[1], s[2], t(s[0]), x.sch?.note ?? "")}<p className="text-[13.5px] text-[var(--text-muted)]">{t(x.schStatus === "DAY_OFF" ? "day.dayOff" : x.schStatus === "HOLIDAY" ? "day.holiday" : "w.att.scheduled")}</p></>;
  } else {
    body = head(x.fut ? Hourglass : ClipboardX, "var(--text-muted)", t(x.fut ? "day.future" : x.today ? "day.todayPending" : "w.att.noRecord"), sh ? `${shiftName} · ${sh.startTime}–${sh.endTime}` : "");
  }
  return <ECard delay={120} aria-live="polite" className="overflow-hidden"><div className="emp-ddin">{body}</div></ECard>;
}
