/* eslint-disable @next/next/no-img-element */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { t, useT } from "@/lib/i18n";

import { useState, useMemo, useEffect, useRef, useDeferredValue } from "react";
import { matchesSearch } from "@/lib/search";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { attendanceApi, departmentsApi, photoThumbUrl } from "@/lib/api";
import { Topbar } from "@/components/layout/Topbar";
import { useAuthStore } from "@/stores/auth";
import { getInitials, getAvatarColor, formatMinutes, cn, isSuperLike } from "@/lib/utils";
import {
  ChevronLeft,
  ChevronRight,
  Coffee,
  Search,
  RotateCcw,
  UserCheck,
  UserX,
  AlertTriangle,
  Sun,
  Moon,
  CalendarOff,
  Palmtree,
  Users,
  FileSpreadsheet,
} from "lucide-react";
import dayjs from "dayjs";
import isoWeek from "dayjs/plugin/isoWeek";
import { Button, Input, PromptDialog, Select, StatePanel, TableShell } from "@/components/ui";

dayjs.extend(isoWeek);

// ─── TYPES ────────────────────────────────────────────────────────────────────

type StatusFilter = "ALL" | "PRESENT" | "LATE" | "ABSENT" | "INCOMPLETE" | "SCHEDULED" | "EARLY_LEAVE" | "OFF_DUTY" | "NO_SCHEDULE";
type ShiftFilter  = "ALL" | "DAY" | "NIGHT";

// ─── STATUS CONFIG ────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<string, { label: string; badgeCls: string }> = {
  PRESENT:     { get label() { return t("attendance.present"); },        badgeCls: "bg-[var(--success-soft)] text-[var(--success-strong)]" },
  LATE:        { get label() { return t("attendance.late"); },     badgeCls: "bg-[var(--warning-soft)] text-[var(--warning-strong)]" },
  INCOMPLETE:  { get label() { return t("w.att.incomplete"); }, badgeCls: "bg-[var(--warning-soft)] text-[var(--warning-strong)]" },
  ABSENT:      { get label() { return t("attendance.absent"); },      badgeCls: "bg-[var(--danger-soft)] text-[var(--danger-strong)]" },
  // Smenasi hali boshlanmagan (masalan 20:00 dagi kechki smena) — backend virtual
  SCHEDULED:   { get label() { return t("m.att.scheduled"); },       badgeCls: "bg-[var(--brand-soft)] text-[var(--brand-strong)]" },
  EARLY_LEAVE: { get label() { return t("attendance.earlyLeave"); },   badgeCls: "bg-[var(--shift-day-soft)] text-[var(--shift-day-strong)]" },
  LATE_EARLY:  { get label() { return t("w.att.lateEarly"); },    badgeCls: "bg-[var(--warning-soft)] text-[var(--warning-strong)]" },
  // ─── Grafik bo'yicha ishlamaydigan kunlar (backend dan virtual keladi) ──────
  DAY_OFF:     { get label() { return t("attendance.dayOff"); },    badgeCls: "bg-[var(--bg-soft)] text-[var(--text-muted)]" },
  VACATION:    { get label() { return t("m.att.vacation"); },     badgeCls: "bg-[var(--brand-soft)] text-[var(--brand-strong)]" },
  SICK:        { get label() { return t("leave.sick"); },     badgeCls: "bg-[var(--danger-soft)] text-[var(--danger-strong)]" },
  HOLIDAY:     { get label() { return t("schedule.holiday"); },       badgeCls: "bg-[var(--accent-soft)] text-[var(--accent-strong)]" },
  MATERNITY_LEAVE: { get label() { return t("leave.maternity"); }, badgeCls: "bg-[var(--accent-soft)] text-[var(--accent-strong)]" },
  TRAINING:    { get label() { return t("attendance.training"); }, badgeCls: "bg-[var(--brand-soft)] text-[var(--brand-strong)]" },
  OTHER_ABSENCE: { get label() { return t("w.att.other"); }, badgeCls: "bg-[var(--warning-soft)] text-[var(--warning-strong)]" },
  // Grafik yozuvi umuman yo'q — DB ga yozilmaydi, virtual object
  NO_SCHEDULE: { get label() { return t("m.att.noSchedule"); },  badgeCls: "bg-[var(--bg-soft)] text-[var(--text-muted)]" },
};

// Keldi deb hisoblanadigan statuslar
const PRESENT_STATUSES = new Set(["PRESENT", "LATE", "EARLY_LEAVE", "LATE_EARLY"]);

// Bugun grafigi yo'q xodim — kelgan bo'lsa ham ("Keldi" fakt), "Grafik yo'q" kartasiga kiradi
const noPlan = (r: any) => r.hasSchedule === false || r.status === "NO_SCHEDULE";

/**
 * Grafigi bor, lekin o'sha kuni ishlamaydigan xodimlar.
 * Bular "kelmagan" ham, "grafik yo'q" ham emas — davomat foizidan chiqariladi.
 */
const OFF_DUTY_STATUSES = new Set(["DAY_OFF", "VACATION", "SICK", "HOLIDAY", "MATERNITY_LEAVE", "TRAINING", "OTHER_ABSENCE"]);

/** Davomat foizi hisobiga umuman kirmaydigan statuslar */
const NOT_EXPECTED_STATUSES = new Set([
  "DAY_OFF", "VACATION", "SICK", "HOLIDAY", "MATERNITY_LEAVE", "TRAINING", "OTHER_ABSENCE", "NO_SCHEDULE",
]);

// ─── WEEKEND HELPER ───────────────────────────────────────────────────────────

function isWeekend(dateStr: string): boolean {
  const day = dayjs(dateStr).day(); // 0=Yakshanba, 6=Shanba
  return day === 0 || day === 6;
}

// ─── PAGE ─────────────────────────────────────────────────────────────────────

export default function AttendancePage() {
  useT();
  const router = useRouter();
  const { user, selectedHospital } = useAuthStore();
  const targetHospitalId = isSuperLike(user?.role) ? (selectedHospital?.id || undefined) : undefined;
  const params = targetHospitalId ? { targetHospitalId } : undefined;

  const [date, setDate]               = useState(dayjs().format("YYYY-MM-DD"));
  const [searchQuery, setSearchQuery] = useState("");
  // Yozish paytida ro'yxat qayta chizilishi tugmalarni sekinlashtirmasin
  const deferredSearch = useDeferredValue(searchQuery);
  const [deptFilter, setDeptFilter]   = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [shiftFilter, setShiftFilter]   = useState<ShiftFilter>("ALL");

  const weekend = isWeekend(date);

  // Maosh sahifasidan havola: ?date=2026-11-12&q=Ism
  useEffect(() => {
    const url = new URLSearchParams(window.location.search);
    const d = url.get("date");
    if (d && dayjs(d).isValid()) setDate(d);
    setSearchQuery(url.get("q") ?? "");
  }, []);

  // Kirish qaydi yo'q kun: kelgan vaqtni rahbar kiritadi (backend ham shu rollarga ruxsat beradi)
  const qc = useQueryClient();
  const canFix = ["SUPER_ADMIN", "ADMIN", "DIRECTOR"].includes(user?.role ?? "");
  const [fix, setFix] = useState<any | null>(null);
  const [fixTime, setFixTime] = useState("");
  const fixMutation = useMutation({
    mutationFn: (time: string) => {
      const workDate = dayjs(fix.workDate).format("YYYY-MM-DD");
      let at = dayjs(`${workDate}T${time}`);
      // Tungi smena: 20:00 o'rniga 00:30 da kelgan — bu ertangi kunning 00:30 i
      if (fix.schedule && dayjs(fix.expectedCheckIn).diff(at, "hour", true) > 12) at = at.add(1, "day");
      return attendanceApi.manualCheckin({ employeeId: fix.employee.id, checkInTime: at.toISOString(), workDate });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["attendance-daily"] });
      toast.success(t("m.att.fix.done"));
      setFix(null);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || t("m.att.fix.fail")),
  });
  const fixButton = (r: any, className?: string) => (
    <Button variant="secondary" size="sm" className={className} onClick={(e) => { e.stopPropagation(); setFixTime(""); setFix(r); }}>{t("m.att.fix.btn")}</Button>
  );

  // ── Queries ──────────────────────────────────────────────────────────────────

  const { data: records = [], isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["attendance-daily", date, deptFilter, targetHospitalId],
    queryFn:  () => attendanceApi.daily({ date, departmentId: deptFilter || undefined, targetHospitalId }),
    staleTime: 60_000,
    refetchInterval: 60_000,
    placeholderData: (prev) => prev,
  });

  const { data: departments = [] } = useQuery({
    queryKey: ["departments", targetHospitalId],
    queryFn:  () => departmentsApi.list(params),
    staleTime: 10 * 60_000,
    placeholderData: (prev: any) => prev,
  });

  // ── Handlers ──────────────────────────────────────────────────────────────────

  const handlePrevDay = () => setDate(dayjs(date).subtract(1, "day").format("YYYY-MM-DD"));
  const handleNextDay = () => setDate(dayjs(date).add(1, "day").format("YYYY-MM-DD"));
  const handleResetFilters = () => {
    setSearchQuery("");
    setDeptFilter("");
    setStatusFilter("ALL");
    setShiftFilter("ALL");
  };

  // ── Summary ───────────────────────────────────────────────────────────────────

  const summary = useMemo(() => {
    const all        = records as any[];
    const total      = all.length;
    const present    = all.filter(r => PRESENT_STATUSES.has(r.status)).length;
    const absent     = all.filter(r => r.status === "ABSENT").length;
    const incomplete = all.filter(r => r.status === "INCOMPLETE").length;
    const upcoming   = all.filter(r => r.status === "SCHEDULED").length;
    const late       = all.filter(r => r.status === "LATE" || r.status === "LATE_EARLY").length;
    const lunchLate  = all.filter(r => (r.lunchLateMin ?? 0) > 0).length;
    const noSchedule = all.filter(noPlan).length;
    const noScheduleCame = all.filter(r => noPlan(r) && PRESENT_STATUSES.has(r.status)).length;
    const planned    = total - noSchedule;
    const offDuty    = all.filter(r => OFF_DUTY_STATUSES.has(r.status)).length;

    // Rate: bugun ishlashi kerak bo'lganlar = jami − (dam olish/ta'til/kasallik) − grafik yo'q
    // Smenasi hali boshlanmaganlar hozircha kutilmaydi — foizni pasaytirmaydi.
    // Grafiksiz kelganlar foizga kirmaydi: ular "kutilgan" emas edi.
    const scheduledTotal = all.filter(r => !noPlan(r) && !NOT_EXPECTED_STATUSES.has(r.status) && r.status !== "SCHEDULED").length;
    const presentPlanned = present - noScheduleCame;
    // null = grafik yo'q, foizni hisoblab bo'lmaydi ("—")
    const rate = scheduledTotal > 0 ? Math.round((presentPlanned / scheduledTotal) * 100) : null;

    return { total, present, absent, incomplete, upcoming, late, lunchLate, noSchedule, noScheduleCame, planned, offDuty, scheduledTotal, presentPlanned, rate };
  }, [records]);

  // ── Client-side Filtering ─────────────────────────────────────────────────────

  const filteredRecords = useMemo(() => {
    return (records as any[]).filter(r => {
      // Search
      // Ism-familiya istalgan tartibda, qisman, kirill/lotin — lib/search.ts
      if (
        deferredSearch.trim() &&
        !matchesSearch(deferredSearch, [
          r.employee?.fullName,
          r.employee?.position?.name,
          r.employee?.department?.name,
          r.employee?.employeeNo,
        ])
      ) return false;

      // Status filter
      switch (statusFilter) {
        case "PRESENT":     if (!PRESENT_STATUSES.has(r.status)) return false; break;
        case "LATE":        if (r.status !== "LATE" && r.status !== "LATE_EARLY") return false; break;
        case "INCOMPLETE": if (r.status !== "INCOMPLETE") return false; break;
        case "ABSENT":      if (r.status !== "ABSENT") return false; break;
        case "SCHEDULED":   if (r.status !== "SCHEDULED") return false; break;
        case "EARLY_LEAVE": if (r.status !== "EARLY_LEAVE" && r.status !== "LATE_EARLY") return false; break;
        case "OFF_DUTY":    if (!OFF_DUTY_STATUSES.has(r.status)) return false; break;
        case "NO_SCHEDULE": if (!noPlan(r)) return false; break;
      }

      // Shift filter — ishlamaydigan xodimlarga smena yo'q, DAY/NIGHT filtrdan o'tkazmaymiz
      if (shiftFilter !== "ALL") {
        if (NOT_EXPECTED_STATUSES.has(r.status)) return false;
        const isNight = r.schedule?.shift?.type === "NIGHTTIME" ||
          (r.expectedCheckIn ? dayjs(r.expectedCheckIn).hour() >= 14 : false);
        if (shiftFilter === "DAY"   &&  isNight) return false;
        if (shiftFilter === "NIGHT" && !isNight) return false;
      }

      return true;
    });
  }, [records, deferredSearch, statusFilter, shiftFilter]);

  // ── Sekin-asta ko'rsatish ────────────────────────────────────────────────────
  // 525 xodimni bir vaqtda chizish mobilda ham, desktopda ham og'ir.
  // Pastga yetganda porsiya-porsiya qo'shiladi (sahifa scrolli bo'yicha).
  const PAGE_SIZE = 20;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  // ⚠️ Desktopda jadvalning O'Z scrolli bor (max-h + overflow-y-auto) — uning
  // sentineli shu konteyner ichida va IntersectionObserver root'i shu konteyner
  // bo'lishi kerak. Ilgari bitta umumiy sentinel jadval tashqarisida, doim
  // ko'rinib turardi: bir marta ishlab (20 → 40), keyin "kesishish o'zgarmadi"
  // deb boshqa hech qachon ishlamasdi va "yuklanmoqda..." abadiy qolardi.
  const tableScrollRef = useRef<HTMLDivElement | null>(null);
  const desktopSentinelRef = useRef<HTMLTableRowElement | null>(null);
  const mobileSentinelRef = useRef<HTMLDivElement | null>(null);

  // Filtr/sana o'zgarsa — boshidan (jadval scrolli ham tepaga)
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
    tableScrollRef.current?.scrollTo({ top: 0 });
  }, [date, deferredSearch, deptFilter, statusFilter, shiftFilter]);

  const visibleRecords = useMemo(
    () => filteredRecords.slice(0, visibleCount),
    [filteredRecords, visibleCount],
  );
  const hasMore = visibleCount < filteredRecords.length;

  // Ekran aylansa yoki oyna o'lchami sm chegarasidan o'tsa — boshqa sentinel
  // ko'rinadi, kuzatuvchi qayta ulanishi kerak
  const [isWide, setIsWide] = useState<boolean | null>(null);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 640px)");
    const update = () => setIsWide(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!hasMore) return;
    const loadMore = () =>
      setVisibleCount((c) => Math.min(c + PAGE_SIZE, filteredRecords.length));
    const observers: IntersectionObserver[] = [];
    const watch = (el: Element | null, root: Element | null) => {
      // display:none (masalan mobil kartochkalar desktopda) — kuzatilmaydi
      if (!el || (el as HTMLElement).offsetParent === null) return;
      const io = new IntersectionObserver(
        (entries) => { if (entries[0]?.isIntersecting) loadMore(); },
        { root, rootMargin: "300px" },
      );
      io.observe(el);
      observers.push(io);
    };
    watch(desktopSentinelRef.current, tableScrollRef.current);
    // Mobilda sahifa <main> ichida scroll bo'ladi (window emas) — root sifatida
    // eng yaqin scroll bo'ladigan ota element olinadi, aks holda rootMargin
    // ishlamaydi va keyingi porsiya oldindan yuklanmaydi
    watch(mobileSentinelRef.current, scrollParentOf(mobileSentinelRef.current));
    return () => observers.forEach((io) => io.disconnect());
    // visibleCount o'zgarganda qayta ulanadi: sentinel hali ham ko'rinib
    // tursa (ekran baland) — keyingi porsiya darhol qo'shiladi
  }, [hasMore, visibleCount, filteredRecords.length, isWide]);

  // ─────────────────────────────────────────────────────────────────────────────

  // Holat filtri chiplari uchun sonlar (dizayn: har chipda son)
  const countOf = (st: StatusFilter) => {
    const all = records as any[];
    switch (st) {
      case "ALL": return all.length;
      case "PRESENT": return summary.present;
      case "LATE": return summary.late;
      case "ABSENT": return summary.absent;
      case "INCOMPLETE": return summary.incomplete;
      case "SCHEDULED": return summary.upcoming;
      case "EARLY_LEAVE": return all.filter(r => r.status === "EARLY_LEAVE" || r.status === "LATE_EARLY").length;
      case "OFF_DUTY": return summary.offDuty;
      case "NO_SCHEDULE": return summary.noSchedule;
    }
  };

  // Excel (CSV) — joriy filtr bo'yicha ko'rinib turgan ro'yxat
  const exportCsv = () => {
    const hm = (v?: string | null) => (v ? dayjs(v).format("HH:mm") : "");
    const rows = [t("m.att.csvHead").split(";")];
    for (const r of filteredRecords as any[]) {
      const sh = r.schedule?.shift;
      rows.push([
        r.employee?.fullName ?? "", r.employee?.department?.name ?? "", r.employee?.position?.name ?? "",
        sh?.startTime ? `${String(sh.startTime).slice(0, 5)}–${String(sh.endTime ?? "").slice(0, 5)}` : "",
        hm(r.checkIn), hm(r.checkOut), String(r.lunchLateMin ?? 0),
        STATUS_CONFIG[r.status]?.label ?? r.status, String(r.lateMinutes ?? 0), String(r.overtimeMinutes ?? 0),
      ]);
    }
    const csv = "\ufeff" + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = `${t("m.att.csvName", { date })}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const isToday = date === dayjs().format("YYYY-MM-DD");
  const segOn = "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm";
  const segOff = "text-[var(--text-muted)] hover:text-[var(--text-primary)]";

  return (
    <div className="min-h-screen">
      <Topbar title={t("m.att.title")} subtitle={t("m.att.subtitle")} />
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 p-4 lg:p-6">

      {/* Dam olish kuni haqida */}
      {weekend && (
        <div role="status" className="flex items-center gap-3 rounded-[14px] bg-[var(--accent-soft)] px-4 py-3 text-[13px] font-medium text-[var(--accent-strong)]">
          <Palmtree className="h-4 w-4 flex-shrink-0" aria-hidden />
          <span>
            {t(dayjs(date).day() === 6 ? "m.att.saturday" : "m.att.sunday")} {t("m.att.weekendNote")}
          </span>
        </div>
      )}

      {/* Grafik umuman yo'q — kelmagan/kechikkanni aniqlab bo'lmaydi */}
      {!isLoading && !weekend && summary.total > 0 && summary.planned === 0 && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-[14px] bg-[var(--warning-soft)] px-4 py-3 text-[13px] font-medium text-[var(--warning-strong)]">
          <CalendarOff className="h-4 w-4 flex-shrink-0" aria-hidden />
          <span className="flex-1">{t("m.att.noPlanBanner")}</span>
          <Link href="/dashboard/schedules" className="rounded-[10px] bg-[var(--bg-card)] px-3 py-1.5 text-[12.5px] font-semibold text-[var(--text-primary)] hover:opacity-90">{t("m.att.makeSchedule")}</Link>
        </div>
      )}

      {/* KPI kartalar — bosilganda shu holat bo'yicha filtrlaydi (dizayn) */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:grid-cols-7">
        <KpiCard label={t("m.att.total")} value={summary.total} total={summary.total} icon={Users} color="var(--brand)" active={statusFilter === "ALL"} onClick={() => setStatusFilter("ALL")} loading={isLoading} />
        <KpiCard label={t("m.att.present")} value={summary.present} total={summary.total} icon={UserCheck} color="var(--success)" hint={summary.rate == null ? undefined : `${summary.rate}%`} active={statusFilter === "PRESENT"} onClick={() => setStatusFilter(statusFilter === "PRESENT" ? "ALL" : "PRESENT")} loading={isLoading} />
        <KpiCard label={t("m.att.x.absentPl")} value={summary.planned === 0 ? null : summary.absent} total={summary.total} icon={UserX} color="var(--danger)" active={statusFilter === "ABSENT"} onClick={() => setStatusFilter(statusFilter === "ABSENT" ? "ALL" : "ABSENT")} loading={isLoading} />
        <KpiCard label={t("m.att.late")} value={summary.planned === 0 && summary.late === 0 ? null : summary.late} total={summary.total} icon={AlertTriangle} color="var(--warning)" active={statusFilter === "LATE"} onClick={() => setStatusFilter(statusFilter === "LATE" ? "ALL" : "LATE")} loading={isLoading} />
        <KpiCard label={t("m.att.lunchLate")} value={summary.lunchLate} total={summary.total} icon={Coffee} color="var(--warning)" loading={isLoading} />
        <KpiCard label={t("m.att.offDuty")} value={summary.offDuty} total={summary.total} icon={Palmtree} color="var(--cal-vacation)" active={statusFilter === "OFF_DUTY"} onClick={() => setStatusFilter(statusFilter === "OFF_DUTY" ? "ALL" : "OFF_DUTY")} loading={isLoading} />
        <KpiCard label={t("m.att.noSchedule")} value={summary.noSchedule} total={summary.total} hint={summary.noScheduleCame ? t("m.att.noPlanCame", { n: summary.noScheduleCame }) : undefined} icon={CalendarOff} color="var(--border-strong)" active={statusFilter === "NO_SCHEDULE"} onClick={() => setStatusFilter(statusFilter === "NO_SCHEDULE" ? "ALL" : "NO_SCHEDULE")} loading={isLoading} />
      </div>

      {/* Kelish oqimi (dizayn) + davomat ko'rsatkichi */}
      <ArrivalFlow records={records as any[]} rate={summary.rate} present={summary.presentPlanned} scheduledTotal={summary.scheduledTotal} upcoming={summary.upcoming} />

      {/* Sana, qidiruv, bo'lim, Excel */}
      <section className="card flex flex-wrap items-center gap-2.5 p-3">
        <div className="flex items-center gap-1 rounded-[12px] border border-[var(--border-hover)] bg-[var(--bg-card)] p-1">
          <button type="button" onClick={handlePrevDay} aria-label={t("m.att.prevDay")} className="grid h-8 w-8 place-items-center rounded-[9px] hover:bg-[var(--bg-soft)]"><ChevronLeft className="h-4 w-4" /></button>
          <input
            type="date"
            value={date}
            max={dayjs().format("YYYY-MM-DD")}
            onChange={e => e.target.value && setDate(e.target.value)}
            aria-label={t("m.att.date")}
            className="cursor-pointer bg-transparent px-1 text-[13px] font-semibold tabular-nums outline-none"
          />
          <button type="button" onClick={handleNextDay} disabled={isToday} aria-label={t("m.att.nextDay")} className="grid h-8 w-8 place-items-center rounded-[9px] hover:bg-[var(--bg-soft)] disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
        </div>
        {!isToday && (
          <Button onClick={() => setDate(dayjs().format("YYYY-MM-DD"))} variant="secondary" size="sm">{t("attendance.today")}</Button>
        )}

        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden />
          {/* .input-field @layer utilities ichida — oddiy pl-9 uning px-3 idan yutqazadi, shuning uchun ! */}
          <Input
            type="search"
            inputMode="search"
            autoComplete="off"
            placeholder={t("m.att.searchPh")}
            aria-label={t("m.search")}
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="!pl-10 text-[13px]"
          />
        </div>

        <Select value={deptFilter} onChange={e => setDeptFilter(e.target.value)} aria-label={t("m.th.dept")} className="w-full text-[13px] sm:w-52">
          <option value="">{t("m.att.allDepts")}</option>
          {departments.map((d: any) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </Select>

        <Button onClick={exportCsv} variant="secondary" size="sm" disabled={!filteredRecords.length}>
          <FileSpreadsheet className="h-4 w-4 text-[var(--success-strong)]" aria-hidden /> Excel
        </Button>

        {(searchQuery || deptFilter || statusFilter !== "ALL" || shiftFilter !== "ALL") && (
          <Button onClick={handleResetFilters} variant="ghost" size="sm">
            <RotateCcw className="h-3.5 w-3.5" /> {t("m.att.x.reset")}
          </Button>
        )}
      </section>

      {/* Holat chiplari (sonlari bilan) va smena tanlagich */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1.5 overflow-x-auto pb-0.5" role="radiogroup" aria-label={t("m.att.status")}>
          {(["ALL", "PRESENT", "LATE", "ABSENT", "INCOMPLETE", "SCHEDULED", "EARLY_LEAVE", "OFF_DUTY", "NO_SCHEDULE"] as StatusFilter[]).map(st => {
            const n = countOf(st);
            if (st !== "ALL" && st !== statusFilter && !n) return null;
            return (
              <button
                key={st}
                type="button"
                role="radio"
                aria-checked={statusFilter === st}
                onClick={() => setStatusFilter(st)}
                className={cn(
                  "flex flex-shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-[12.5px] font-semibold transition-colors",
                  statusFilter === st
                    ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-card)]"
                    : "border-[var(--border-hover)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-soft)]",
                )}
              >
                {st === "ALL" ? t("m.all") : st === "OFF_DUTY" ? t("m.att.offDuty") : STATUS_CONFIG[st]?.label ?? st}
                <em className={cn("not-italic rounded-full px-1.5 text-[11px] tabular-nums", statusFilter === st ? "bg-white/15 dark:bg-black/15" : "bg-[var(--bg-soft)] text-[var(--text-muted)]")}>{n}</em>
              </button>
            );
          })}
        </div>

        <div className="ml-auto flex flex-shrink-0 rounded-[12px] bg-[var(--bg-soft)] p-1" role="radiogroup" aria-label={t("m.att.shift")}>
          {(["ALL", "DAY", "NIGHT"] as ShiftFilter[]).map(sf => (
            <button
              key={sf}
              type="button"
              role="radio"
              aria-checked={shiftFilter === sf}
              onClick={() => setShiftFilter(sf)}
              className={cn("flex items-center gap-1.5 whitespace-nowrap rounded-[9px] px-3 py-1.5 text-[12.5px] font-semibold transition-colors", shiftFilter === sf ? segOn : segOff)}
            >
              {sf === "DAY" && <Sun className="h-3.5 w-3.5 text-[var(--shift-day)]" aria-hidden />}
              {sf === "NIGHT" && <Moon className="h-3.5 w-3.5 text-[var(--shift-night)]" aria-hidden />}
              {sf === "ALL" ? t("m.att.allShifts") : sf === "DAY" ? t("m.att.day") : t("m.att.evening")}
            </button>
          ))}
        </div>
      </div>

      {summary.incomplete > 0 && (
        <div role="status" className="rounded-[14px] bg-[var(--warning-soft)] px-4 py-3 text-[13px] text-[var(--warning-strong)]">
          {t("m.f4.1", { incomplete: summary.incomplete })}</div>
      )}

      {/* Main Table */}
      {isError ? (
        <StatePanel
          kind="error"
          title={t("m.att.loadFail")}
          description={t("m.att.loadFailSub")}
          actionLabel={t("common.retry")}
          onAction={() => void refetch()}
          actionLoading={isFetching}
        />
      ) : <TableShell maxHeight="none">
        {/* Jadval — faqat sm: dan yuqorida. Mobilda kartochkalar ko'rsatiladi
            (ichki vertikal scroll o'rniga sahifaning o'zi scroll bo'ladi) */}
        <div ref={tableScrollRef} className="hidden sm:block overflow-x-auto overflow-y-auto max-h-[calc(100vh-380px)]">
          <table className="w-full text-left text-xs">
            <thead className="ui-table-head sticky top-0 z-20 border-b border-[var(--border)] uppercase font-semibold tracking-wider">
              <tr>
                <th className="px-4 py-3">{t("m.th.employee")}</th>
                <th className="px-4 py-3">{t("m.th.deptPos")}</th>
                <th className="px-4 py-3">{t("m.att.shift")}</th>
                <th className="px-4 py-3">{t("m.th.checkIn")}</th>
                <th className="px-4 py-3">{t("m.th.checkOut")}</th>
                <th className="px-4 py-3">{t("m.th.lunch")}</th>
                <th className="px-4 py-3">{t("m.att.status")}</th>
                <th className="px-4 py-3">{t("m.th.late")}</th>
                <th className="px-4 py-3">{t("m.th.overtime")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">

              {/* Skeleton */}
              {isLoading && [...Array(8)].map((_, i) => (
                <tr key={i} className="animate-pulse">
                  {[...Array(9)].map((_, j) => (
                    <td key={j} className="px-4 py-3.5">
                      <div className="h-4 bg-[var(--bg-soft)] rounded" />
                    </td>
                  ))}
                </tr>
              ))}

              {/* Rows */}
              {!isLoading && visibleRecords.map((r: any) => {
                const isNoSchedule = r.status === "NO_SCHEDULE";
                const isOffDuty    = OFF_DUTY_STATUSES.has(r.status);
                const isDimmed     = isNoSchedule || isOffDuty;
                const st = STATUS_CONFIG[r.status] ?? {
                  label: r.status,
                  badgeCls: "bg-[var(--bg-soft)] text-[var(--text-muted)] border-[var(--border)]",
                };
                const hasSchedule = !!r.schedule || !!r.expectedCheckIn;
                const isNight = r.schedule?.shift?.type === "NIGHTTIME" ||
                  (r.expectedCheckIn ? dayjs(r.expectedCheckIn).hour() >= 14 : false);

                return (
                  <tr
                    key={r.id}
                    onClick={() => r.employee?.id && router.push(`/dashboard/employees/${r.employee.id}`)}
                    className={cn(
                      "transition-colors cursor-pointer group",
                      // Ishlamaydigan kun — biroz xira ko'rinish
                      isDimmed
                        ? "bg-[var(--bg-soft)] hover:bg-[var(--bg-soft)] opacity-70"
                        : "hover:bg-[var(--bg-soft)]"
                    )}
                  >
                    {/* Employee */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 flex-shrink-0 rounded-lg overflow-hidden bg-[var(--bg-soft)] border border-[var(--border)]">
                          {r.employee?.photoUrl ? (
                            <img src={photoThumbUrl(r.employee.photoUrl)} alt={r.employee.fullName} className="w-full h-full object-cover" loading="lazy" decoding="async" />
                          ) : (
                            <div className={cn("w-full h-full flex items-center justify-center font-bold text-[10px] text-white", getAvatarColor(r.employee?.fullName || ""))}>
                              {getInitials(r.employee?.fullName || "?")}
                            </div>
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-[var(--text-primary)] group-hover:text-[var(--brand-strong)] transition-colors">
                            {r.employee?.fullName || "—"}
                          </p>
                          <p className="text-[10px] text-[var(--text-muted)] tabular-nums">
                            ID: {r.employee?.id?.slice(-6) || "—"}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Department & Position */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="text-[var(--text-primary)] font-medium">{r.employee?.department?.name || "—"}</p>
                      <p className="text-[10px] text-[var(--text-muted)]">{r.employee?.position?.name || "—"}</p>
                    </td>

                    {/* Shift — NO_SCHEDULE da CalendarOff icon */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      {isNoSchedule ? (
                        <span className="inline-flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
                          <CalendarOff className="w-3 h-3" /> {t("m.att.noSchedule")}
                        </span>
                      ) : isOffDuty ? (
                        // Grafigi BOR, lekin bugun ishlamaydi — sababini ko'rsatamiz
                        <span className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                          st.badgeCls
                        )}>
                          <Palmtree className="w-2.5 h-2.5" /> {st.label}
                        </span>
                      ) : hasSchedule ? (
                        <span className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                          !isNight
                            ? "bg-[var(--shift-day-soft)] text-[var(--shift-day-strong)] border-[var(--shift-day-soft)]"
                            : "bg-[var(--shift-night-soft)] text-[var(--shift-night-strong)] border-[var(--shift-night-soft)]"
                        )}>
                          {!isNight ? <Sun className="w-2.5 h-2.5" /> : <Moon className="w-2.5 h-2.5" />}
                          {t(!isNight ? "m.att.day" : "m.att.evening")}
                        </span>
                      ) : (
                        <span className="text-[var(--text-muted)] tabular-nums">—</span>
                      )}
                    </td>

                    {/* Check In */}
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums font-semibold text-[var(--text-primary)]">
                      {r.checkIn ? dayjs(r.checkIn).format("HH:mm") : canFix && r.status === "INCOMPLETE" ? fixButton(r) : <span className="text-[var(--text-muted)] font-normal">—</span>}
                    </td>

                    {/* Check Out */}
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums text-[var(--text-muted)]">
                      {r.checkOut ? dayjs(r.checkOut).format("HH:mm") : <span className="text-[var(--text-muted)] font-normal">—</span>}
                    </td>

                    {/* Lunch */}
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      {r.lunchOut ? (
                        <div className="flex items-center gap-1 text-[var(--warning-strong)]">
                          <Coffee className="w-3 h-3 flex-shrink-0" />
                          <span>{dayjs(r.lunchOut).format("HH:mm")}–{r.lunchIn ? dayjs(r.lunchIn).format("HH:mm") : "…"}</span>
                          {(r.lunchLateMin ?? 0) > 0 && (
                            <span className="text-[var(--danger-strong)] font-bold ml-1">{t("m.lf17.1", { lunchLateMin: r.lunchLateMin })}</span>
                          )}
                        </div>
                      ) : r.checkIn && r.schedule?.shift?.lunchStart ? (
                        <span className="text-[var(--text-muted)] text-[11px]">
                          {r.schedule.shift.lunchStart}–{r.schedule.shift.lunchEnd}
                        </span>
                      ) : (
                        <span className="text-[var(--text-muted)]">—</span>
                      )}
                    </td>

                    {/* Status Badge */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={cn("inline-block rounded-full px-[9px] py-[3px] text-[11.5px] font-semibold", st.badgeCls)}>
                        {st.label}
                      </span>
                    </td>

                    {/* Late */}
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      {r.lateMinutes > 0 ? (
                        <span className="text-[var(--warning-strong)] font-semibold">+{formatMinutes(r.lateMinutes)}</span>
                      ) : (
                        <span className="text-[var(--text-muted)]">—</span>
                      )}
                    </td>

                    {/* Overtime */}
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      {r.overtimeMinutes > 0 ? (
                        <span className="text-[var(--success-strong)] font-semibold">+{formatMinutes(r.overtimeMinutes)}</span>
                      ) : (
                        <span className="text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}

              {/* Scroll sentinel (jadval scrolli ichida) */}
              {!isLoading && hasMore && (
                <tr ref={desktopSentinelRef}>
                  <td colSpan={9} className="px-4 py-4 text-center text-[11px] text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-2">
                      <span className="h-3 w-3 animate-spin rounded-full border-2 border-[var(--brand)] border-t-transparent" />
                      {t("m.att.loadingMore", { n: filteredRecords.length - visibleCount })}
                    </span>
                  </td>
                </tr>
              )}

              {/* Empty */}
              {!isLoading && filteredRecords.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-[var(--text-muted)]">
                    {t("m.att.x.empty")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* ── Mobil ko'rinish: kartochkalar ── */}
        <div className="sm:hidden divide-y divide-[var(--border)]">
          {isLoading && [...Array(6)].map((_, i) => (
            <div key={i} className="p-4 space-y-2">
              <div className="h-4 w-40 rounded bg-[var(--bg-soft)] animate-pulse" />
              <div className="h-3 w-24 rounded bg-[var(--bg-soft)] animate-pulse" />
            </div>
          ))}

          {!isLoading && visibleRecords.map((r: any) => {
            const isNoSchedule = r.status === "NO_SCHEDULE";
            const isOffDuty    = OFF_DUTY_STATUSES.has(r.status);
            const st = STATUS_CONFIG[r.status] ?? {
              label: r.status,
              badgeCls: "bg-[var(--bg-soft)] text-[var(--text-muted)] border-[var(--border)]",
            };
            const isNight = r.schedule?.shift?.type === "NIGHTTIME" ||
              (r.expectedCheckIn ? dayjs(r.expectedCheckIn).hour() >= 14 : false);

            return (
              <div
                key={r.id}
                onClick={() => r.employee?.id && router.push(`/dashboard/employees/${r.employee.id}`)}
                className={cn(
                  "p-4 active:bg-[var(--bg-soft)] transition-colors",
                  (isNoSchedule || isOffDuty) && "opacity-70"
                )}
              >
                {/* Yuqori qator: xodim + holat */}
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 flex-shrink-0 rounded-xl overflow-hidden bg-[var(--bg-soft)] border border-[var(--border)]">
                    {r.employee?.photoUrl ? (
                      <img
                        src={photoThumbUrl(r.employee.photoUrl)}
                        alt={r.employee.fullName}
                        className="w-full h-full object-cover"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <div className={cn("w-full h-full flex items-center justify-center font-bold text-xs text-white", getAvatarColor(r.employee?.fullName || ""))}>
                        {getInitials(r.employee?.fullName || "?")}
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-[var(--text-primary)] text-sm truncate">
                      {r.employee?.fullName || "—"}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">
                      {r.employee?.department?.name || "—"} · {r.employee?.position?.name || "—"}
                    </p>
                  </div>

                  <span className={cn(
                    "flex-shrink-0 whitespace-nowrap rounded-full px-[9px] py-[3px] text-[11.5px] font-semibold",
                    st.badgeCls
                  )}>
                    {st.label}
                  </span>
                </div>

                {/* Pastki qator: vaqtlar */}
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-[var(--bg-soft)] py-1.5">
                    <p className="text-[9px] uppercase tracking-wide text-[var(--text-muted)]">{t("m.th.checkIn")}</p>
                    <p className="text-xs tabular-nums font-semibold text-[var(--text-primary)]">
                      {r.checkIn ? dayjs(r.checkIn).format("HH:mm") : "—"}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[var(--bg-soft)] py-1.5">
                    <p className="text-[9px] uppercase tracking-wide text-[var(--text-muted)]">{t("m.th.checkOut")}</p>
                    <p className="text-xs tabular-nums text-[var(--text-muted)]">
                      {r.checkOut ? dayjs(r.checkOut).format("HH:mm") : "—"}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[var(--bg-soft)] py-1.5">
                    <p className="text-[9px] uppercase tracking-wide text-[var(--text-muted)]">{t("m.att.shift")}</p>
                    <p className="text-xs font-medium text-[var(--text-muted)]">
                      {isNoSchedule ? t("m.none") : isOffDuty ? "—" : t(isNight ? "m.att.evening" : "m.att.day")}
                    </p>
                  </div>
                </div>

                {canFix && r.status === "INCOMPLETE" && fixButton(r, "mt-3 w-full")}

                {(r.lateMinutes ?? 0) > 0 && (
                  <p className="mt-2 text-[11px] text-[var(--warning-strong)] font-medium">{t("m.f4.2", { lateMinutes: r.lateMinutes })}</p>
                )}
              </div>
            );
          })}

          {!isLoading && filteredRecords.length === 0 && (
            <div className="py-12 text-center text-xs text-[var(--text-muted)]">
              {t("m.att.notFound")}
            </div>
          )}

          {/* Scroll sentinel (sahifa scrolli) */}
          {!isLoading && hasMore && (
            <div ref={mobileSentinelRef} className="py-4 text-center text-[11px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-2">
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-[var(--brand)] border-t-transparent" />
                {t("m.att.loadingMore", { n: filteredRecords.length - visibleCount })}
              </span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-[var(--bg-soft)] border-t border-[var(--border)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <span>{t("m.att.showing", { a: visibleRecords.length, b: filteredRecords.length })}</span>
          <span>{t("m.att.autoRefresh")}</span>
        </div>
      </TableShell>}
      </div>

      {fix && (
        <PromptDialog
          open
          onClose={() => setFix(null)}
          title={t("m.att.fix.title")}
          description={`${fix.employee?.fullName} · ${dayjs(fix.workDate).format("DD.MM.YYYY")} · ${t("m.att.fix.left", { time: fix.checkOut ? dayjs(fix.checkOut).format("HH:mm") : "—" })}`}
          label={t("m.att.fix.label")}
          inputType="time"
          value={fixTime}
          onValueChange={setFixTime}
          onConfirm={(v) => fixMutation.mutate(v)}
          loading={fixMutation.isPending}
        />
      )}
    </div>
  );
}

// ─── KPI CARD (sub-component) ─────────────────────────────────────────────────

function KpiCard({
  label, value, total, icon: Icon, color, hint, active, onClick, loading,
}: {
  label: string;
  value: number | null; // null = aniqlab bo'lmaydi
  total: number;
  icon: React.ElementType;
  color: string;
  hint?: string;
  active?: boolean;
  onClick?: () => void;
  loading?: boolean;
}) {
  const body = (
    <>
      <span className="flex items-center justify-between text-[12.5px] font-medium text-[var(--text-muted)]">
        {label}
        <Icon className="h-4 w-4" style={{ color }} aria-hidden />
      </span>
      <span className="flex items-baseline justify-between">
        <b className={cn("text-2xl font-semibold tabular-nums tracking-tight", loading && "animate-pulse opacity-50")}>{loading || value == null ? "—" : value}</b>
        {hint && <small className="text-[11.5px] text-[var(--text-muted)]">{hint}</small>}
      </span>
      <span className="h-1 overflow-hidden rounded-full bg-[var(--bg-soft)]" aria-hidden>
        <i className="block h-full rounded-full transition-[width] duration-700" style={{ width: `${total && value ? (value / total) * 100 : 0}%`, background: color }} />
      </span>
    </>
  );
  const cls = cn("card flex flex-col gap-2 px-3.5 py-3 text-left", active && "ring-2 ring-[var(--brand)]");
  return onClick ? (
    <button type="button" onClick={onClick} aria-pressed={active} className={cn(cls, "transition-transform hover:-translate-y-0.5")}>{body}</button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/**
 * "Kelish oqimi" (dizayn): eng ko'p uchraydigan smena boshlanishi atrofida
 * har 10 daqiqada nechta xodim keldi — o'z vaqtida va kechikib.
 */
function ArrivalFlow({ records, rate, present, scheduledTotal, upcoming }: {
  records: any[]; rate: number | null; present: number; scheduledTotal: number; upcoming: number;
}) {
  useT();
  const data = useMemo(() => {
    const toMin = (v?: string | null) => (v ? dayjs(v).hour() * 60 + dayjs(v).minute() : null);
    const startOf = (r: any): number | null => {
      const tx = r.schedule?.shift?.startTime;
      if (tx) { const [h, m] = String(tx).split(":").map(Number); return h * 60 + (m || 0); }
      return toMin(r.expectedCheckIn);
    };
    const freq = new Map<number, number>();
    for (const r of records) { const s = startOf(r); if (s != null && r.checkIn) freq.set(s, (freq.get(s) ?? 0) + 1); }
    if (!freq.size) return null;
    const start = Array.from(freq.entries()).sort((a, b) => b[1] - a[1])[0][0];
    const from = start - 60;
    const bins = Array.from({ length: 15 }, (_, i) => ({ m: from + i * 10, ok: 0, late: 0 }));
    for (const r of records) {
      if (startOf(r) !== start) continue;
      const m = toMin(r.checkIn);
      if (m == null) continue;
      const b = bins.find((x) => m >= x.m && m < x.m + 10);
      if (!b) continue;
      if ((r.lateMinutes ?? 0) > 0) b.late++;
      else b.ok++;
    }
    return { start, from, bins, max: Math.max(1, ...bins.map((b) => b.ok + b.late)) };
  }, [records]);
  const hm = (m: number) => `${String(Math.floor(((m % 1440) + 1440) % 1440 / 60)).padStart(2, "0")}:${String(((m % 60) + 60) % 60).padStart(2, "0")}`;

  return (
    <section className="card flex flex-col gap-3.5 px-[22px] py-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">{t("m.att.flow")}</h3>
          <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">
            {data ? t("m.att.flowSub", { time: hm(data.start) }) : t("m.att.flowNone")}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex gap-3.5 text-xs text-[var(--text-muted)]">
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px] bg-[var(--success)]" />{t("m.att.onTime")}</span>
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px] bg-[var(--warning)]" />{t("m.att.lateShort")}</span>
          </div>
          <span className="rounded-full bg-[var(--success-soft)] px-2.5 py-1 text-xs font-semibold tabular-nums text-[var(--success-strong)]" title={`${t("m.att.rateTip", { a: present, b: scheduledTotal })}${upcoming ? t("m.att.rateTipUp", { n: upcoming }) : ""}`}>
            {rate == null ? t("m.att.rateNone") : t("m.att.rate", { n: rate })}
          </span>
        </div>
      </div>
      {data && (
        <div className="relative flex h-[120px] items-end gap-1 pb-5">
          {data.bins.map((b) => (
            <div key={b.m} className="relative flex h-full flex-1 flex-col justify-end gap-px" title={`${hm(b.m)}–${hm(b.m + 10)} · ${t("m.att.onTime")}: ${b.ok} · ${t("m.att.lateShort")}: ${b.late}`}>
              <i className="block rounded-t-[4px] bg-[var(--warning)] transition-[height] duration-700" style={{ height: `${(b.late / data.max) * 100}%` }} />
              <i className={cn("block bg-[var(--success)] transition-[height] duration-700", !b.late && "rounded-t-[4px]")} style={{ height: `${(b.ok / data.max) * 100}%` }} />
              {(b.m - data.from) % 30 === 0 && <span className="absolute -bottom-5 left-0 tabular-nums text-[10.5px] text-[var(--text-muted)]">{hm(b.m)}</span>}
            </div>
          ))}
          <div className="pointer-events-none absolute bottom-5 top-0 border-l-2 border-dashed border-[var(--text-muted)]" style={{ left: `${(60 / 150) * 100}%` }}>
            <em className="absolute -top-0.5 left-1 tabular-nums text-[10.5px] not-italic text-[var(--text-muted)]">{hm(data.start)}</em>
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * Haqiqatan scroll bo'layotgan eng yaqin ota element (yo'q bo'lsa — viewport).
 * overflow:auto bo'lsa ham balandligi kontentga teng (cheklanmagan) o'ralgan
 * div'lar o'tkazib yuboriladi — aks holda sentinel doim "ko'rinadi" va
 * hamma yozuvlar birdaniga yuklanadi.
 */
function scrollParentOf(el: Element | null): Element | null {
  let p = el?.parentElement ?? null;
  while (p && p !== document.body) {
    const oy = getComputedStyle(p).overflowY;
    if ((oy === "auto" || oy === "scroll") && p.scrollHeight > p.clientHeight + 1) return p;
    p = p.parentElement;
  }
  return null;
}
