/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import dayjs from "dayjs";
import { t, tn, useT } from "@/lib/i18n";
import { dayMonth, intlLocale, monthName, monthYear } from "@/lib/i18n/format";

import { useState, useMemo, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { employeesApi, attendanceApi, payrollApi, photoUrl as buildPhotoUrl } from "@/lib/api";
import { useAuthStore } from "@/stores/auth";
import { EmployeeTerminalBadge } from "@/components/employees/EmployeeTerminalBadge";
import { EmployeeWorkSitesPanel, WorkSiteChips } from "@/components/employees/EmployeeWorkSites";
import { Topbar } from "@/components/layout/Topbar";
import { downloadYearCsv, monthQuery, yearMonths } from "@/components/employees/profile/year-attendance";
import { LeavesSection, TerminalPhotosSection, YearCalendar } from "@/components/employees/profile/ProfileSections";
import { getInitials, getAvatarColor, formatMoney, formatMinutes, cn } from "@/lib/utils";
import {
  ArrowLeft, Phone, Hash, Briefcase, Building2, Calendar,
  TrendingUp, DollarSign, AlertTriangle, XCircle, Coffee, 
  ChevronLeft, ChevronRight, MapPin, Download, CalendarRange, Palmtree, ScanFace
} from "lucide-react";

// ─── Interfaces ───────────────────────────────────────────────────────────────

interface AttendanceRecord {
  id: string;
  workDate?: string;
  date?: string;
  checkIn?: string | null;
  checkOut?: string | null;
  lunchOut?: string | null;
  lunchIn?: string | null;
  lateMinutes?: number;
  lunchLateMin?: number;
  netWorkMin?: number;
  // Backend davomat statuslari + grafikdan keladigan virtual statuslar
  status:
    | "PRESENT" | "LATE" | "LATE_EARLY" | "ABSENT" | "INCOMPLETE" | "EARLY_LEAVE"
    | "PLANNED" | "DAY_OFF" | "VACATION" | "SICK" | "HOLIDAY"
    | "MATERNITY_LEAVE" | "TRAINING" | "OTHER_ABSENCE";
  schedule?: {
    shift?: {
      startTime?: string;
      endTime?: string;
      lunchStart?: string;
      lunchEnd?: string;
    };
  };
  shift?: {
    startTime?: string;
    endTime?: string;
    lunchStart?: string;
    lunchEnd?: string;
  };
  expectedCheckOut?: string;
}

interface AttendanceResponse {
  records?: AttendanceRecord[];
  stats?: {
    totalDays?: number;
    present?: number;
    late?: number;
    absent?: number;
    /** Kelgusidagi rejalashtirilgan ish kunlari */
    planned?: number;
    totalLateMin?: number;
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(date: string | Date | null | undefined): string {
  if (!date) return "—";
  const d = new Date(date);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString(intlLocale(), { hour: "2-digit", minute: "2-digit" });
}

function fmtTimeVal(val: string | null | undefined): string | null {
  if (!val) return null;
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(val.trim())) return val.trim().slice(0, 5);
  const d = new Date(val);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleTimeString(intlLocale(), { hour: "2-digit", minute: "2-digit" });
}

function fmtDate(date: string | Date | null | undefined): string {
  if (!date) return "—";
  const d = new Date(date);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(intlLocale(), { day: "2-digit", month: "2-digit" });
}


const STATUS_LABELS: Record<string, { label: string; color: string; bg: string; border: string }> = {
  PRESENT:     { get label() { return t("attendance.present"); }, color: "text-[var(--success-strong)]", bg: "bg-[var(--success-soft)]", border: "border-[var(--success)]" },
  LATE:        { get label() { return t("attendance.late"); }, color: "text-[var(--warning-strong)]",   bg: "bg-[var(--warning-soft)]",   border: "border-[var(--warning)]" },
  LATE_EARLY:  { get label() { return t("w.att.lateEarly"); }, color: "text-[var(--warning-strong)]", bg: "bg-[var(--warning-soft)]", border: "border-[var(--warning)]" },
  INCOMPLETE: { get label() { return t("w.att.incomplete"); }, color: "text-[var(--warning-strong)]", bg: "bg-[var(--warning-soft)]", border: "border-[var(--warning)]" },
  ABSENT:      { get label() { return t("attendance.absent"); }, color: "text-[var(--danger-strong)]",     bg: "bg-[var(--danger-soft)]",    border: "border-[var(--danger)]" },
  EARLY_LEAVE: { get label() { return t("attendance.earlyLeave"); }, color: "text-[var(--brand-strong)]",      bg: "bg-[var(--brand-soft)]",     border: "border-[var(--brand)]" },
  // ─── Davomat yozuvi yo'q, faqat grafik bor bo'lgan kunlar ──────────────────
  PLANNED:     { get label() { return t("m.att.scheduled"); }, color: "text-[var(--brand-strong)]", bg: "bg-[var(--brand-soft)]", border: "border-[var(--brand)]" },
  DAY_OFF:     { get label() { return t("attendance.dayOff"); }, color: "text-[var(--text-muted)]",   bg: "bg-[var(--bg-soft)]", border: "border-[var(--border)]" },
  VACATION:    { get label() { return t("attendance.vacation"); }, color: "text-[var(--success-strong)]",     bg: "bg-[var(--success-soft)]",    border: "border-[var(--success)]" },
  SICK:        { get label() { return t("leave.sick"); }, color: "text-[var(--danger-strong)]",     bg: "bg-[var(--danger-soft)]",    border: "border-[var(--danger)]" },
  HOLIDAY:     { get label() { return t("schedule.holiday"); }, color: "text-[var(--brand-strong)]", bg: "bg-[var(--brand-soft)]", border: "border-[var(--brand)]" },
  MATERNITY_LEAVE: { get label() { return t("leave.maternity"); }, color: "text-[var(--accent-strong)]", bg: "bg-[var(--accent-soft)]", border: "border-[var(--accent-soft)]" },
  TRAINING: { get label() { return t("attendance.training"); }, color: "text-[var(--brand-strong)]", bg: "bg-[var(--brand-soft)]", border: "border-[var(--brand)]" },
  OTHER_ABSENCE: { get label() { return t("w.att.other"); }, color: "text-[var(--warning-strong)]", bg: "bg-[var(--warning-soft)]", border: "border-[var(--warning)]" },
};

/** Ishlamaydigan kunlar — jadvalda xiraroq ko'rsatiladi */
const NON_WORK_STATUSES = new Set(["DAY_OFF", "VACATION", "SICK", "HOLIDAY", "MATERNITY_LEAVE", "TRAINING", "OTHER_ABSENCE"]);

// ─── Attendance Tab ───────────────────────────────────────────────────────────
function AttendanceTab({ employeeId, employeeName }: { employeeId: string; employeeName: string }) {
  useT();
  const now = new Date();
  const [view, setView] = useState<"w" | "m">("m");
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [weekOffset, setWeekOffset] = useState(0);
  const [dlYear, setDlYear] = useState(now.getFullYear());
  const [downloading, setDownloading] = useState(false);
  const qc = useQueryClient();

  // Haftalik: dushanbadan yakshanbagacha; hafta ikki oyga tushsa, ikkala oy olinadi
  const week = useMemo(() => {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7) + weekOffset * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return { start, end, from: key(start), to: key(end) };
  }, [weekOffset]); // eslint-disable-line react-hooks/exhaustive-deps

  const months = useMemo(() => {
    if (view === "m") return [{ month, year }];
    const list = [{ month: week.start.getMonth() + 1, year: week.start.getFullYear() }];
    if (week.end.getMonth() !== week.start.getMonth()) list.push({ month: week.end.getMonth() + 1, year: week.end.getFullYear() });
    return list;
  }, [view, month, year, week]);

  const results = useQueries({ queries: months.map((m) => monthQuery(employeeId, m.month, m.year)) });
  const isLoading = results.some((r) => r.isLoading);
  const rawData = view === "m" ? (results[0]?.data as AttendanceResponse | AttendanceRecord[] | undefined) : undefined;

  const arr: AttendanceRecord[] = useMemo(() => {
    const all = results.flatMap((r) => {
      const d = r.data as AttendanceResponse | AttendanceRecord[] | undefined;
      return Array.isArray(d) ? d : d?.records ?? [];
    });
    if (view === "m") return all;
    return all
      .filter((r) => {
        const k = (r.workDate ?? r.date ?? "").slice(0, 10);
        return k >= week.from && k <= week.to;
      })
      .sort((x, y) => (x.workDate ?? x.date ?? "").localeCompare(y.workDate ?? y.date ?? ""));
  }, [results, view, week]);

  const serverStats = view === "m" && !Array.isArray(rawData) ? rawData?.stats : undefined;

  // ── Cheksiz scroll ──────────────────────────────────────────────────────────
  // Butun oy bitta so'rovda keladi, lekin 30+ qator sahifani cho'zib yuborardi.
  // Boshida PAGE_SIZE ta qator ko'rsatiladi, jadval ichida pastga scroll
  // qilinganda keyingi porsiya qo'shiladi.
  const PAGE_SIZE = 7;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const sentinelRef = useRef<HTMLTableRowElement | null>(null);       // jadval ichida (desktop)
  const mobileSentinelRef = useRef<HTMLDivElement | null>(null);      // kartochkalar ostida (mobil)
  const scrollBoxRef = useRef<HTMLDivElement | null>(null);

  // Davr almashganda boshidan boshlanadi
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
    scrollBoxRef.current?.scrollTo({ top: 0 });
  }, [month, year, weekOffset, view, employeeId]);

  const visibleRows = useMemo(() => arr.slice(0, visibleCount), [arr, visibleCount]);
  const hasMore = visibleCount < arr.length;

  useEffect(() => {
    if (!hasMore) return;
    const targets = [sentinelRef.current, mobileSentinelRef.current].filter(
      Boolean,
    ) as Element[];
    if (!targets.length) return;

    // root: viewport.
    // Desktopda jadval sentineli scroll qutisi pastiga yetganda ko'rinadi,
    // mobilda kartochkalar sentineli sahifa scrolli bilan.
    // Ikkinchisi o'sha paytda display:none — u hech qachon ishlamaydi.
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((c) => Math.min(c + PAGE_SIZE, arr.length));
        }
      },
      { rootMargin: "120px" },
    );
    targets.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [hasMore, arr.length, visibleCount]);

  const present        = serverStats?.present     ?? arr.filter((r) => ["PRESENT", "EARLY_LEAVE"].includes(r.status)).length;
  const late           = serverStats?.late        ?? arr.filter((r) => ["LATE", "LATE_EARLY"].includes(r.status)).length;
  const absent         = serverStats?.absent      ?? arr.filter((r) => r.status === "ABSENT").length;
  const totalLateMin   = serverStats?.totalLateMin ?? arr.reduce((s, r) => s + (r.lateMinutes ?? 0), 0);
  const totalLunchLate = arr.reduce((s, r) => s + (r.lunchLateMin ?? 0), 0);
  const totalNetWorkMin = arr.reduce((s, r) => s + (r.netWorkMin ?? 0), 0);

  const periodName = view === "m"
    ? monthYear(month, year)
    : `${dayMonth(dayjs(week.start))} — ${dayMonth(dayjs(week.end))} ${week.end.getFullYear()}`;
  const atLatest = view === "m" ? year === now.getFullYear() && month === now.getMonth() + 1 : weekOffset >= 0;
  const prev = () => {
    if (view === "w") return setWeekOffset((w) => w - 1);
    if (month === 1) { setMonth(12); setYear(y => y - 1); } else setMonth(m => m - 1);
  };
  const next = () => {
    if (atLatest) return;
    if (view === "w") return setWeekOffset((w) => w + 1);
    if (month === 12) { setMonth(1); setYear(y => y + 1); } else setMonth(m => m + 1);
  };

  const downloadYear = async () => {
    setDownloading(true);
    try {
      const raws = await Promise.all(yearMonths(dlYear).map((m) => qc.fetchQuery(monthQuery(employeeId, m.month, m.year))));
      const recs = (raws as (AttendanceResponse | AttendanceRecord[])[]).flatMap((d) => (Array.isArray(d) ? d : d?.records ?? []));
      downloadYearCsv(employeeName, dlYear, recs, (st) => STATUS_LABELS[st]?.label ?? st);
    } catch {
      toast.error(t("m.ep.1"));
    } finally {
      setDownloading(false);
    }
  };

  const chip = "rounded-full bg-[var(--bg-soft)] px-3 py-1.5 text-[12.5px] text-[var(--text-muted)]";
  const iconBtn = "grid h-9 w-9 place-items-center rounded-[10px] border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-soft)] disabled:opacity-40";

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-[22px] py-[18px]">
        <div>
          <h3 className="text-base font-semibold">{t("m.ep.2")}</h3>
          <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">{periodName}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-[12px] bg-[var(--bg-soft)] p-1" role="radiogroup" aria-label={t("m.ep.3")}>
            {([["w", t("m.ep.4")], ["m", t("m.ep.5")]] as const).map(([v, l]) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={view === v}
                onClick={() => { setView(v); setWeekOffset(0); setMonth(now.getMonth() + 1); setYear(now.getFullYear()); }}
                className={cn("rounded-[9px] px-3 py-1.5 text-[13px] font-semibold transition-colors", view === v ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]")}
              >
                {l}
              </button>
            ))}
          </div>
          <button type="button" onClick={prev} className={iconBtn} aria-label={t("m.ep.6")}><ChevronLeft className="h-4 w-4" /></button>
          <button type="button" onClick={next} disabled={atLatest} className={iconBtn} aria-label={t("m.ep.7")}><ChevronRight className="h-4 w-4" /></button>
          <span className="mx-1 hidden h-7 w-px bg-[var(--border)] sm:block" aria-hidden />
          <select value={dlYear} onChange={(e) => setDlYear(Number(e.target.value))} aria-label={t("m.ep.8")} className="input-field !min-h-9 w-[92px] !py-1">
            {[0, 1, 2].map((i) => <option key={i} value={now.getFullYear() - i}>{now.getFullYear() - i}</option>)}
          </select>
          <button type="button" onClick={downloadYear} disabled={downloading} className="btn-primary !min-h-9 !px-3 text-[13px]">
            <Download className="h-4 w-4" aria-hidden /> {downloading ? "Tayyorlanmoqda..." : t("m.ep.9")}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 px-[22px] pb-4">
        <span className={chip}>{t("m.f9b.1")} <b className="font-semibold text-[var(--text-primary)]">{t("m.lf2.1", { v1: present + late })}</b></span>
        <span className={chip}>{t("m.ep.10")} <b className="font-semibold text-[var(--text-primary)]">{t("m.u.hours", { n: Math.floor(totalNetWorkMin / 60) })}</b></span>
        <span className={chip}>{t("m.f9b.2")} <b className="font-semibold text-[var(--text-primary)]">{t("m.f9.x.lateSum", { times: tn("m.pl.times", late), totalLateMin })}</b></span>
        <span className={chip}>{t("m.f9b.3")} <b className="font-semibold text-[var(--text-primary)]">{t("m.lf2.2", { absent })}</b></span>
        {totalLunchLate > 0 && (
          <span className={cn(chip, "flex items-center gap-1.5 bg-[var(--warning-soft)] text-[var(--warning-strong)]")}>
            <Coffee className="h-3.5 w-3.5" aria-hidden /> {t("m.ep.11")} <b className="font-semibold">{t("m.lf2.3", { totalLunchLate })}</b>
          </span>
        )}
      </div>

      {/* Data Grid Table */}
      <div className="border-t border-[var(--border)]">
        {/* Jadval — faqat sm: dan yuqorida (balandligi cheklangan).
            Mobilda kartochkalar: ichki vertikal scroll o'rniga sahifa scrolli */}
        <div ref={scrollBoxRef} className="hidden sm:block overflow-x-auto overflow-y-auto max-h-[62vh]">
          <table className="w-full text-left text-xs text-[var(--text-primary)] min-w-[700px]">
            <thead>
              <tr className="sticky top-0 z-10 border-b border-[var(--border)] text-[var(--text-muted)] font-semibold bg-[var(--bg-soft)] uppercase tracking-wider text-[11px]">
                {[t("m.ep.12"), t("m.ep.13"), t("m.ep.14"), t("m.ep.15"), t("m.ep.16"), t("m.ep.17"), t("m.ep.18"), t("m.ep.19"), t("m.ep.20")].map((h, idx) => (
                  <th key={h} className={cn("px-4 py-3.5", idx === 8 && "text-right")}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {isLoading && [...Array(6)].map((_, i) => (
                <tr key={i}>
                  {[...Array(9)].map((_, j) => (
                    <td key={j} className="px-4 py-3.5"><div className="h-4 rounded bg-[var(--bg-soft)] animate-pulse" /></td>
                  ))}
                </tr>
              ))}

              {!isLoading && visibleRows.map((r) => {
                const s = STATUS_LABELS[r.status] ?? { label: r.status, color: "text-[var(--text-muted)]", bg: "bg-[var(--bg-soft)]", border: "border-[var(--border)]" };
                const shiftStartApi = fmtTimeVal(r.schedule?.shift?.startTime ?? r.shift?.startTime);
                const shiftStartComputed = (r.checkIn && (r.lateMinutes ?? 0) > 0)
                  ? fmt(new Date(new Date(r.checkIn).getTime() - (r.lateMinutes! * 60 * 1000)))
                  : null;
                const shiftStart = shiftStartApi ?? shiftStartComputed;
                const shiftEnd = fmtTimeVal(r.schedule?.shift?.endTime ?? r.shift?.endTime)
                  ?? (r.expectedCheckOut ? fmt(r.expectedCheckOut) : null);
                const isLate = (r.lateMinutes ?? 0) > 0;

                const isNonWork = NON_WORK_STATUSES.has(r.status);

                return (
                  <tr key={r.id} className={cn(
                    "hover:bg-[var(--bg-soft)] transition-colors",
                    isNonWork && "opacity-60"
                  )}>
                    <td className="px-4 py-3.5 font-medium text-[var(--text-primary)] font-mono text-xs whitespace-nowrap">
                      {fmtDate(r.workDate ?? r.date)}
                    </td>
                    <td className="px-4 py-3.5 text-[var(--text-muted)] whitespace-nowrap">{shiftStart ?? "—"}</td>
                    <td className="px-4 py-3.5 text-[var(--text-muted)] whitespace-nowrap">{shiftEnd ?? "—"}</td>
                    <td className="px-4 py-3.5 whitespace-nowrap font-mono font-medium">
                      {r.checkIn ? (
                        <span className={isLate ? "text-[var(--warning-strong)]" : "text-[var(--success-strong)]"}>{fmt(r.checkIn)}</span>
                      ) : <span className="text-[var(--text-muted)]">—</span>}
                    </td>
                    <td className="px-4 py-3.5 text-[var(--text-primary)] font-mono whitespace-nowrap">
                      {r.checkOut ? fmt(r.checkOut) : <span className="text-[var(--text-muted)]">—</span>}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-xs">
                      {r.lunchOut ? (
                        <span className="text-[var(--warning-strong)] font-mono">
                          {fmt(r.lunchOut)}–{fmt(r.lunchIn)}
                          {(r.lunchLateMin ?? 0) > 0 && <span className="ml-1 text-[var(--danger-strong)]">{t("m.lf2.4", { lunchLateMin: r.lunchLateMin })}</span>}
                        </span>
                      ) : r.checkIn && (r.schedule?.shift?.lunchStart ?? r.shift?.lunchStart) ? (
                        <span className="text-[var(--text-muted)] font-mono">
                          {r.schedule?.shift?.lunchStart ?? r.shift?.lunchStart}–{r.schedule?.shift?.lunchEnd ?? r.shift?.lunchEnd}
                        </span>
                      ) : <span className="text-[var(--text-muted)]">—</span>}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap font-medium">
                      {(r.netWorkMin ?? 0) > 0 ? (
                        <span className="text-[var(--brand-strong)]">{formatMinutes(r.netWorkMin!)}</span>
                      ) : <span className="text-[var(--text-muted)]">—</span>}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {isLate ? (
                        <div>
                          <p className="text-[var(--warning-strong)] font-mono text-xs font-semibold">{shiftStart} → {fmt(r.checkIn)}</p>
                          <p className="text-[var(--warning-strong)] text-[10px]">{t("m.f9.2", { lateMinutes: r.lateMinutes })}</p>
                        </div>
                      ) : <span className="text-[var(--text-muted)]">—</span>}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <span className={cn("px-[9px] py-[3px] rounded-full text-[11.5px] font-semibold inline-block", s.color, s.bg)}>
                        {s.label}
                      </span>
                    </td>
                  </tr>
                );
              })}

              {/* Scroll sentinel — ko'ringanda keyingi porsiya yuklanadi */}
              {!isLoading && hasMore && (
                <tr ref={sentinelRef}>
                  <td colSpan={9} className="px-4 py-4 text-center text-[11px] text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full border-2 border-[var(--brand)] border-t-transparent animate-spin" />{t("m.f9.3", { v1: arr.length - visibleCount })}</span>
                  </td>
                </tr>
              )}

              {!isLoading && arr.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-[var(--text-muted)]">
                    {t("m.ep.x.noData")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* ── Mobil ko'rinish: kartochkalar (ichki scroll yo'q) ── */}
        <div className="sm:hidden divide-y divide-[var(--border)]">
          {isLoading && [...Array(4)].map((_, i) => (
            <div key={i} className="p-4 space-y-2">
              <div className="h-4 w-28 rounded bg-[var(--bg-soft)] animate-pulse" />
              <div className="h-3 w-40 rounded bg-[var(--bg-soft)] animate-pulse" />
            </div>
          ))}

          {!isLoading && visibleRows.map((r) => {
            const s = STATUS_LABELS[r.status] ?? { label: r.status, color: "text-[var(--text-muted)]", bg: "bg-[var(--bg-soft)]", border: "border-[var(--border)]" };
            const isNonWork = NON_WORK_STATUSES.has(r.status);
            const shiftStart = fmtTimeVal(r.schedule?.shift?.startTime ?? r.shift?.startTime);
            const shiftEnd   = fmtTimeVal(r.schedule?.shift?.endTime ?? r.shift?.endTime);
            const isLate = (r.lateMinutes ?? 0) > 0;

            return (
              <div key={r.id} className={cn("p-4", isNonWork && "opacity-60")}>
                {/* Sana + holat */}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-sm text-[var(--text-primary)]">
                    {fmtDate(r.workDate ?? r.date)}
                  </span>
                  <span className={cn("px-2 py-0.5 rounded-md border text-[10px] font-semibold", s.color, s.bg, s.border)}>
                    {s.label}
                  </span>
                </div>

                {/* Reja va haqiqat */}
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-[var(--bg-soft)] p-2">
                    <p className="text-[9px] uppercase tracking-wide text-[var(--text-muted)] mb-0.5">{t("m.ep.13")}</p>
                    <p className="text-xs font-mono text-[var(--text-primary)]">{shiftStart ?? "—"}</p>
                    <p className="text-[9px] uppercase tracking-wide text-[var(--text-muted)] mt-1.5 mb-0.5">{t("m.ep.15")}</p>
                    <p className={cn("text-xs font-mono font-semibold", isLate ? "text-[var(--warning-strong)]" : "text-[var(--success-strong)]")}>
                      {r.checkIn ? fmt(r.checkIn) : "—"}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[var(--bg-soft)] p-2">
                    <p className="text-[9px] uppercase tracking-wide text-[var(--text-muted)] mb-0.5">{t("m.ep.14")}</p>
                    <p className="text-xs font-mono text-[var(--text-primary)]">{shiftEnd ?? "—"}</p>
                    <p className="text-[9px] uppercase tracking-wide text-[var(--text-muted)] mt-1.5 mb-0.5">{t("m.ep.16")}</p>
                    <p className="text-xs font-mono text-[var(--text-muted)]">
                      {r.checkOut ? fmt(r.checkOut) : "—"}
                    </p>
                  </div>
                </div>

                {/* Qo'shimcha ma'lumot */}
                {(isLate || (r.netWorkMin ?? 0) > 0) && (
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
                    {isLate && (
                      <span className="text-[var(--warning-strong)] font-medium">{t("m.f9.4", { lateMinutes: r.lateMinutes })}</span>
                    )}
                    {(r.netWorkMin ?? 0) > 0 && (
                      <span className="text-[var(--brand-strong)] font-medium">{t("m.f9.5", { v1: formatMinutes(r.netWorkMin!) })}</span>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {!isLoading && arr.length === 0 && (
            <div className="py-12 text-center text-xs text-[var(--text-muted)]">
              {t("m.ep.x.noMonth")}
            </div>
          )}

          {/* Mobil sentinel — kartochkalar ostida */}
          {!isLoading && hasMore && (
            <div ref={mobileSentinelRef} className="py-3 text-center text-[11px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-2">
                <span className="w-3 h-3 rounded-full border-2 border-[var(--brand)] border-t-transparent animate-spin" />{t("m.f9.3", { v1: arr.length - visibleCount })}</span>
            </div>
          )}
        </div>


      </div>
    </div>
  );
}

// ─── Salary Tab ───────────────────────────────────────────────────────────────
function SalaryTab({ employeeId, baseSalary }: { employeeId: string; baseSalary: number }) {
  useT();
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());

  const { data: payroll, isLoading: payrollLoading } = useQuery({
    queryKey: ["payroll-employee", employeeId, month, year],
    queryFn: () => payrollApi.employee(employeeId, { month, year }).catch(() => null),
  });

  const { data: preview, isLoading: previewLoading } = useQuery({
    queryKey: ["payroll-preview", employeeId, month, year],
    queryFn: () => payrollApi.preview(employeeId, { month, year }).catch(() => null),
    enabled: !payrollLoading && !payroll,
  });

  const rawData = payroll ?? preview;
  const data = rawData?.preview ?? rawData;
  const isSaved = !!payroll;

  const { data: history = [] } = useQuery({
    queryKey: ["payroll-history", employeeId],
    queryFn: async () => {
      const months = Array.from({ length: 6 }, (_, i) => {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        return { month: d.getMonth() + 1, year: d.getFullYear() };
      });
      const results = await Promise.all(
        months.map(({ month: m, year: y }) =>
          payrollApi.employee(employeeId, { month: m, year: y })
            .then((r: any) => r ? { month: m, year: y, ...r } : null)
            .catch(() => null)
        )
      );
      return results.filter(Boolean);
    },
    staleTime: 5 * 60 * 1000,
  });

  const monthTitle = monthYear(month, year);
  const prevMonth = () => { if (month === 1) { setMonth(12); setYear(y => y - 1); } else setMonth(m => m - 1); };
  const nextMonth = () => { if (month === 12) { setMonth(1); setYear(y => y + 1); } else setMonth(m => m + 1); };

  const loading = payrollLoading || (previewLoading && !payroll);

  return (
    <div className="space-y-5">
      {/* Month Navigator */}
      <div className="flex items-center gap-2 card p-2.5 px-4 shadow-sm w-fit">
        <button onClick={prevMonth} className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-soft)] transition-colors">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="text-xs font-semibold text-[var(--text-primary)] capitalize min-w-[120px] text-center tracking-wide">
          {monthTitle}
        </span>
        <button onClick={nextMonth} className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-soft)] transition-colors">
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {loading && (
        <div className="card p-6 space-y-3">
          {[...Array(5)].map((_, i) => <div key={i} className="h-6 rounded-lg bg-[var(--bg-soft)] animate-pulse" />)}
        </div>
      )}

      {!loading && data && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Payroll Breakdown Card */}
          <div className="card overflow-hidden shadow-sm flex flex-col justify-between">
            <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between bg-[var(--bg-soft)]">
              <h3 className="font-semibold text-[var(--text-primary)] text-sm capitalize">{t("m.ep.calc", { month: monthTitle })}</h3>
              {isSaved ? (
                <span className={cn(
                  "text-xs font-semibold px-3 py-1 rounded-full border",
                  data.status === "APPROVED" ? "bg-[var(--success-soft)] text-[var(--success-strong)] border-[var(--success)]" : "bg-[var(--warning-soft)] text-[var(--warning-strong)] border-[var(--warning)]"
                )}>
                  {data.status === "APPROVED" ? t("m.ep.22") : t("m.ep.23")}
                </span>
              ) : (
                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[var(--brand-soft)] text-[var(--brand-strong)] border border-[var(--brand)]">{t("m.f9.6")}</span>
              )}
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div className="flex justify-between py-1.5 text-[var(--text-primary)]">
                <span className="text-[var(--text-muted)]">{t("m.ep.24")}</span>
                <span className="font-semibold">{formatMoney(data.baseSalary ?? baseSalary)}</span>
              </div>

              {Number(data.lateDeduction ?? 0) > 0 && (
                <div className="flex justify-between py-1.5">
                  <span className="text-[var(--text-muted)] flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-[var(--warning-strong)]" /> {t("m.ep.x.lateCut")}
                  </span>
                  <span className="text-[var(--danger-strong)] font-medium">−{formatMoney(data.lateDeduction)}</span>
                </div>
              )}
              {Number(data.absenceDeduction ?? 0) > 0 && (
                <div className="flex justify-between py-1.5">
                  <span className="text-[var(--text-muted)] flex items-center gap-1.5">
                    <XCircle className="w-3.5 h-3.5 text-[var(--danger-strong)]" /> {t("m.ep.x.absCut")}
                  </span>
                  <span className="text-[var(--danger-strong)] font-medium">−{formatMoney(data.absenceDeduction)}</span>
                </div>
              )}
              {Number(data.earlyLeaveDeduction ?? 0) > 0 && (
                <div className="flex justify-between py-1.5">
                  <span className="text-[var(--text-muted)]">{t("m.ep.25")}</span>
                  <span className="text-[var(--danger-strong)] font-medium">−{formatMoney(data.earlyLeaveDeduction)}</span>
                </div>
              )}
              {Number(data.overtimeBonus ?? 0) > 0 && (
                <div className="flex justify-between py-1.5">
                  <span className="text-[var(--text-muted)]">{t("m.ep.26")}</span>
                  <span className="text-[var(--success-strong)] font-medium">+{formatMoney(data.overtimeBonus)}</span>
                </div>
              )}
              {Number(data.manualBonus ?? 0) > 0 && (
                <div className="flex justify-between py-1.5">
                  <span className="text-[var(--text-muted)]">{t("m.ep.x.bonus")}</span>
                  <span className="text-[var(--success-strong)] font-medium">+{formatMoney(data.manualBonus)}</span>
                </div>
              )}

              <div className="border-t border-[var(--border)] pt-4 mt-2 flex justify-between items-baseline">
                <span className="font-semibold text-[var(--text-primary)] text-sm">{t("m.ep.x.net")}</span>
                <span className="font-semibold text-[var(--success-strong)] text-2xl tracking-tight">
                  {formatMoney(data.netSalary)}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Metrics Grid */}
          <div className="grid grid-cols-2 gap-3.5">
            <div className="card p-4 text-center flex flex-col justify-center shadow-sm">
              <p className="text-xs text-[var(--text-muted)] mb-1">{t("m.ep.27")}</p>
              <p className="text-2xl font-bold text-[var(--text-primary)]">{data.totalWorkDays ?? data.workDays ?? "—"}</p>
              <p className="text-[10px] text-[var(--text-muted)]">{t("m.ep.x.days")}</p>
            </div>
            <div className="card p-4 text-center flex flex-col justify-center shadow-sm">
              <p className="text-xs text-[var(--text-muted)] mb-1">{t("m.ep.x.absences")}</p>
              <p className="text-2xl font-bold text-[var(--danger-strong)]">{data.totalAbsences ?? 0}</p>
              <p className="text-[10px] text-[var(--text-muted)]">{t("m.ep.x.days")}</p>
            </div>
            <div className="card p-4 text-center flex flex-col justify-center shadow-sm">
              <p className="text-xs text-[var(--text-muted)] mb-1">{t("m.ep.28")}</p>
              <p className="text-2xl font-bold text-[var(--warning-strong)]">{data.totalLateMinutes ?? data.totalLateMin ?? 0}</p>
              <p className="text-[10px] text-[var(--text-muted)]">{t("m.ep.x.min")}</p>
            </div>
            <div className="card p-4 text-center flex flex-col justify-center shadow-sm">
              <p className="text-xs text-[var(--text-muted)] mb-1">{t("m.ep.29")}</p>
              <p className="text-2xl font-bold text-[var(--brand-strong)]">{data.totalOvertimeMinutes ?? data.totalOvertimeMin ?? 0}</p>
              <p className="text-[10px] text-[var(--text-muted)]">{t("m.ep.x.min")}</p>
            </div>
          </div>
        </div>
      )}

      {/* History Section */}
      {history.length > 0 && (
        <div className="card overflow-hidden shadow-sm">
          <div className="px-5 py-3.5 border-b border-[var(--border)] bg-[var(--bg-soft)]">
            <h3 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">{t("m.ep.30")}</h3>
          </div>
          <div className="divide-y divide-[var(--border)] text-xs">
            {history.map((h: any) => {
              const totalDed = Number(h.lateDeduction ?? 0) + Number(h.absenceDeduction ?? 0) + Number(h.earlyLeaveDeduction ?? 0);
              return (
                <div key={`${h.year}-${h.month}`} className="flex items-center justify-between px-5 py-3.5 hover:bg-[var(--bg-soft)] transition-colors">
                  <div>
                    <p className="text-[var(--text-primary)] font-semibold">{monthYear(h.month, h.year)}</p>
                    {totalDed > 0 && <p className="text-[11px] text-[var(--danger-strong)] mt-0.5">{t("m.lf2.5", { v1: formatMoney(totalDed) })}</p>}
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-[var(--success-strong)] text-sm">{formatMoney(h.netSalary)}</p>
                    {h.status === "APPROVED" && <p className="text-[10px] text-[var(--success-strong)]">{t("m.ep.31")}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
const SECTION_KEYS = ["year", "attendance", "salary", "leaves", "photos", "gps"] as const;
type SectionKey = (typeof SECTION_KEYS)[number];

export default function EmployeeProfilePage() {
  useT();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  // Bo'limlar bitta sahifada ketma-ket; yuqoridagi navigatsiya kerakli joyga scroll qiladi (dizayn)
  const [active, setActive] = useState<SectionKey>("year");
  const [navTop, setNavTop] = useState(64);
  const { user } = useAuthStore();
  const canManageGps = ["DIRECTOR", "ADMIN", "SUPER_ADMIN", "ASSISTANT_ADMIN"].includes(String(user?.role));
  // Backend TERMINAL_ROLES bilan bir xil
  const canSeeTerminals = canManageGps;


  const { data: employee, isLoading: empLoading } = useQuery({
    queryKey: ["employee", id],
    queryFn: () => employeesApi.get(id),
    enabled: !!id,
  });

  const now = new Date();
  const trendMonths = useMemo(() => {
    return [2, 1, 0].map(offset => {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      return { month: d.getMonth() + 1, year: d.getFullYear() };
    });
  }, []);

  const { data: trendRaw } = useQuery({
    queryKey: ["attendance-trend-3m", id],
    queryFn: async () => {
      return Promise.all(
        trendMonths.map(({ month, year }) =>
          attendanceApi.employee(id, { month, year }).catch(() => [])
        )
      );
    },
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });

  const trendData = useMemo(() => {
    return trendMonths.map(({ month, year }, i) => {
      const raw = trendRaw?.[i];
      const arr: AttendanceRecord[] = Array.isArray(raw) ? raw : (raw?.records ?? []);
      const lateMin = raw?.stats?.totalLateMin ?? arr.reduce((s: number, r: AttendanceRecord) => s + (r.lateMinutes ?? 0), 0);
      return { month, year, lateMin };
    });
  }, [trendMonths, trendRaw]);

  const maxLate = useMemo(() => Math.max(...trendData.map(d => d.lateMin), 1), [trendData]);

  const loaded = !!employee;
  useEffect(() => {
    if (!loaded) return;
    // Navigatsiya Topbar ostida yopishib turadi
    const header = document.querySelector("main header") as HTMLElement | null;
    if (header) setNavTop(header.offsetHeight);
    // Scroll qilinganda joriy bo'limni belgilash
    const els = SECTION_KEYS.map((k) => document.getElementById(`sec-${k}`)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id.slice(4) as SectionKey); }),
      { rootMargin: "-30% 0px -60% 0px" },
    );
    els.forEach((el) => io.observe(el));
    // Ro'yxatdagi ish joyi belgisidan kelinsa (?tab=gps) — o'sha bo'limga
    const qt = new URLSearchParams(window.location.search).get("tab");
    if (qt && (SECTION_KEYS as readonly string[]).includes(qt)) {
      setTimeout(() => document.getElementById(`sec-${t}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 300);
    }
    return () => io.disconnect();
  }, [loaded]);

  const goTo = (key: SectionKey) => {
    setActive(key);
    document.getElementById(`sec-${key}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  if (empLoading) {
    return (
      <div className="min-h-screen">
        <Topbar title={t("m.ep.34")} />
        <div className="space-y-4 p-4 lg:p-6">
          <div className="card h-40 animate-pulse bg-[var(--bg-soft)]" />
          <div className="card h-20 animate-pulse bg-[var(--bg-soft)]" />
        </div>
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="min-h-screen">
        <Topbar title={t("m.ep.35")} />
        <div className="py-20 text-center text-[var(--text-muted)]">{t("m.ep.35")}</div>
      </div>
    );
  }

  const avatarColor = getAvatarColor(employee.fullName);
  const initials = getInitials(employee.fullName);
  const tabs = [
    { key: "year" as const, label: t("m.ep.36"), short: t("m.ep.37"), icon: CalendarRange },
    { key: "attendance" as const, label: t("m.ep.2"), short: t("m.ep.38"), icon: Calendar },
    { key: "salary" as const, label: t("m.ep.39"), short: t("m.ep.39"), icon: DollarSign },
    { key: "leaves" as const, label: t("m.ep.40"), short: t("m.ep.41"), icon: Palmtree },
    ...(canSeeTerminals ? [{ key: "photos" as const, label: t("m.ep.42"), short: t("m.ep.43"), icon: ScanFace }] : []),
    ...(canManageGps ? [{ key: "gps" as const, label: t("m.ep.44"), short: "GPS", icon: MapPin }] : []),
  ];
  const tag = "flex items-center gap-1.5 rounded-full bg-[var(--bg-soft)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]";

  return (
    <div className="min-h-screen">
      <Topbar
        title={employee.fullName}
        subtitle={`${employee.department?.name ?? ""}${employee.position?.name ? " · " + employee.position.name : ""}`}
        clock
      />

      <div className="mx-auto flex max-w-[1500px] flex-col gap-[18px] p-4 lg:p-6">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="flex items-center gap-1.5 text-[13px] text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden /> {t("m.ep.x.back")}
          </button>
          <span className={cn(
            "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
            employee.firedAt ? "bg-[var(--danger-soft)] text-[var(--danger-strong)]" : "bg-[var(--success-soft)] text-[var(--success-strong)]",
          )}>
            <span className={cn("h-2 w-2 rounded-full", employee.firedAt ? "bg-[var(--danger)]" : "bg-[var(--success)] motion-safe:animate-pulse")} />
            {employee.firedAt ? t("m.ep.46") : t("m.ep.47")}
          </span>
        </div>

        {/* Bosh karta va 3 oylik kechikish trendi */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <section className="card relative flex flex-col justify-between gap-5 overflow-hidden p-6 md:flex-row md:items-center">
            <span aria-hidden className="pointer-events-none absolute -right-[60px] -top-[90px] h-[300px] w-[300px] rounded-full bg-[radial-gradient(circle,var(--brand-soft),transparent_70%)]" />
            <div className="relative flex min-w-0 items-center gap-[18px]">
              <div className="relative flex-shrink-0">
                {employee.photoUrl ? (
                  <img
                    src={buildPhotoUrl(employee.photoUrl)}
                    alt={employee.fullName}
                    className="h-20 w-20 rounded-[22px] object-cover" loading="lazy" decoding="async" />
                ) : (
                  <div className={cn("flex h-20 w-20 items-center justify-center rounded-[22px] text-2xl font-semibold text-white", avatarColor)}>
                    {initials}
                  </div>
                )}
                {canManageGps && <span className="absolute -bottom-1 -right-1">
                  <EmployeeTerminalBadge hospitalId={employee.hospitalId} employeeId={id} photoUrl={employee.photoUrl} />
                </span>}
              </div>
              <div className="min-w-0">
                <h2 className="text-[22px] font-semibold tracking-tight sm:text-[26px]">{employee.fullName}</h2>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {employee.position?.name && (
                    <span className={tag}><Briefcase className="h-3.5 w-3.5 text-[var(--brand-strong)]" aria-hidden /> {employee.position.name}</span>
                  )}
                  {employee.department?.name && (
                    <span className={tag}><Building2 className="h-3.5 w-3.5 text-[var(--brand-strong)]" aria-hidden /> {employee.department.name}</span>
                  )}
                  {employee.phone && (
                    <span className={tag}><Phone className="h-3.5 w-3.5 text-[var(--brand-strong)]" aria-hidden /> {employee.phone}</span>
                  )}
                  {employee.employeeNo && (
                    <span className={cn(tag, "font-mono")}><Hash className="h-3.5 w-3.5 text-[var(--brand-strong)]" aria-hidden /> {t("m.f9.7", { employeeNo: employee.employeeNo })}</span>
                  )}
                  <WorkSiteChips
                    sites={employee.workSites}
                    legacy={employee.gpsLat != null && employee.gpsLng != null}
                    href={`/dashboard/employees/${employee.id}?tab=gps`}
                    variant="tag"
                  />
                </div>
              </div>
            </div>

            <div className="relative flex min-w-[200px] flex-col gap-0.5 rounded-[16px] bg-[var(--bg-soft)] px-4 py-3">
              <span className="text-[12.5px] text-[var(--text-muted)]">{t("m.ep.24")}</span>
              <b className="text-xl font-semibold tabular-nums tracking-tight">
                {employee.baseSalary == null ? "—" : formatMoney(employee.baseSalary)}
              </b>
            </div>
          </section>

          <section className="card flex flex-col gap-3 px-[22px] py-5">
            <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-muted)]">
              <TrendingUp className="h-3.5 w-3.5 text-[var(--warning-strong)]" aria-hidden /> {t("m.f9.8")}</h3>
            <div className="flex flex-1 items-end justify-around gap-3">
              {trendData.map((d, i) => (
                <div key={i} className="flex flex-1 flex-col items-center gap-2">
                  <span className={cn("text-[11.5px] font-semibold tabular-nums", d.lateMin > 0 ? "text-[var(--warning-strong)]" : "text-[var(--text-muted)]")}>
                    {d.lateMin > 0 ? t("m.ep.x.lateMin", { n: d.lateMin }) : "—"}
                  </span>
                  <div className="flex h-16 w-full items-end overflow-hidden rounded-[10px] bg-[var(--bg-soft)]">
                    <div
                      className={cn("w-full rounded-[8px] transition-[height] duration-700", d.lateMin > 0 ? "bg-[var(--warning)]" : "bg-transparent")}
                      style={{ height: `${d.lateMin > 0 ? Math.max((d.lateMin / maxLate) * 100, 12) : 0}%` }}
                    />
                  </div>
                  <span className="text-xs text-[var(--text-muted)]">{monthName(d.month).slice(0, 3)}</span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Bo'limlar navigatsiyasi — yopishqoq, bosilganda bo'limga scroll */}
        <nav
          aria-label={t("m.ep.48")}
          style={{ top: navTop + 8 }}
          className="sticky z-20 -mx-1 flex gap-1 overflow-x-auto rounded-[16px] bg-[color-mix(in_srgb,var(--bg-primary)_85%,transparent)] p-1.5 backdrop-blur-[10px]"
        >
          {tabs.map((tb) => (
            <button
              key={tb.key}
              type="button"
              onClick={() => goTo(tb.key)}
              aria-current={active === tb.key ? "true" : undefined}
              className={cn(
                "flex flex-shrink-0 items-center gap-2 whitespace-nowrap rounded-[11px] px-3.5 py-2 text-[13px] font-semibold transition-colors",
                active === tb.key ? "bg-[var(--bg-card)] text-[var(--brand-strong)] shadow-card" : "text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]",
              )}
            >
              <tb.icon className="h-4 w-4" aria-hidden />
              {tb.label}
            </button>
          ))}
        </nav>

        {tabs.map((tb) => (
          <div key={tb.key} id={`sec-${tb.key}`} style={{ scrollMarginTop: navTop + 70 }}>
            {tb.key === "year"       && <YearCalendar employeeId={id} year={now.getFullYear()} />}
            {tb.key === "attendance" && <AttendanceTab employeeId={id} employeeName={employee.fullName} />}
            {tb.key === "salary"     && <SalaryTab employeeId={id} baseSalary={Number(employee.baseSalary) || 0} />}
            {tb.key === "leaves"     && <LeavesSection employeeId={id} year={now.getFullYear()} />}
            {tb.key === "photos"     && <TerminalPhotosSection employeeId={id} hospitalId={employee.hospitalId} fullName={employee.fullName} />}
            {tb.key === "gps"        && <EmployeeWorkSitesPanel employeeId={id} hospitalId={employee.hospitalId} canManage={canManageGps} />}
          </div>
        ))}
      </div>
    </div>
  );
}
