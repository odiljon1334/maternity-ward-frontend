/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { attendanceApi, schedulesApi } from "@/lib/api";
import { formatMinutes, cn } from "@/lib/utils";
import {
  ChevronLeft, ChevronRight,
  Clock, CheckCircle2, XCircle, AlertTriangle,
  TrendingUp, Calendar as CalendarIcon,
  Sun, Moon, Star, Coffee, LogIn, LogOut,
} from "lucide-react";
import dayjs from "dayjs";
import "dayjs/locale/uz-latn";
import { useAuthStore } from "@/stores/auth";
import { EmployeeScreen } from "@/components/employee/EmployeeScreen";

// ─── TYPES ────────────────────────────────────────────────────────────────────

interface AttendanceRecord {
  id: string;
  workDate: string;
  status: string;
  checkIn: string | null;
  checkOut: string | null;
  lunchOut: string | null;
  lunchIn: string | null;
  lunchLateMin: number;
  lateMinutes: number;
  earlyLeaveMin: number;
  overtimeMinutes: number;
  expectedCheckIn: string | null;
  expectedCheckOut: string | null;
  note: string | null;
  schedule?: {
    shift?: {
      type?: string;
      startTime?: string;
      isOvernight?: boolean;
    };
  } | null;
}

interface ScheduleDay {
  id:         string;
  date:       string;           // ISO string
  // ⚠️ Backend ScheduleStatus enum'ining barcha qiymatlarini qaytaradi —
  //    ilgari bu yerda faqat WORKING | DAY_OFF yozilgan edi
  status:     "WORKING" | "DAY_OFF" | "VACATION" | "SICK" | "HOLIDAY" | "MATERNITY_LEAVE" | "TRAINING" | "OTHER_ABSENCE";
  note:       string | null;    // "Ta'til: Mehnat ta'tili" kabi izoh
  employeeId: string;
  shift: {
    type:        "DAYTIME" | "NIGHTTIME";
    startTime:   string;        // "08:00"
    endTime:     string;        // "20:00"
    isOvernight: boolean;
  } | null;
}

// ─── CONSTANTS ────────────────────────────────────────────────────────────────

const STATUS_MAP: Record<string, {
  label: string;
  cls: string;
  dotCls: string;
  gradientCls: string;
  icon: any;
}> = {
  PRESENT:     { label: "Keldi",      cls: "bg-[var(--success-soft)] text-[var(--success-strong)] border-[var(--success-soft)]", dotCls: "bg-[var(--success)]", gradientCls: "from-[var(--success)] to-[var(--success)]", icon: CheckCircle2  },
  LATE:        { label: "Kechikdi",   cls: "bg-[var(--warning-soft)] text-[var(--warning-strong)] border-[var(--warning-soft)]",       dotCls: "bg-[var(--warning)]",   gradientCls: "from-[var(--warning)] to-[var(--warning)]",     icon: AlertTriangle },
  INCOMPLETE: { label: "Kirish qaydi yo‘q", cls: "bg-[var(--warning-soft)] text-[var(--warning-strong)] border-[var(--warning-soft)]", dotCls: "bg-[var(--warning)]", gradientCls: "from-[var(--warning)] to-[var(--warning)]", icon: AlertTriangle },
  ABSENT:      { label: "Kelmadi",    cls: "bg-[var(--danger-soft)] text-[var(--danger-strong)] border-[var(--danger-soft)]",          dotCls: "bg-[var(--danger)]",    gradientCls: "from-[var(--danger)] to-[var(--danger)]",       icon: XCircle       },
  EARLY_LEAVE: { label: "Erta ketdi", cls: "bg-[var(--brand-soft)] text-[var(--brand-strong)] border-[var(--brand-soft)]",          dotCls: "bg-[var(--brand)]",    gradientCls: "from-[var(--brand)] to-[var(--brand)]",       icon: Clock         },
  LATE_EARLY:  { label: "Kech+Erta",  cls: "bg-[var(--brand-soft)] text-[var(--brand-strong)] border-[var(--brand-soft)]",    dotCls: "bg-[var(--brand)]",  gradientCls: "from-[var(--brand)] to-[var(--brand)]",   icon: AlertTriangle },
};

// ─── HELPERS ──────────────────────────────────────────────────────────────────

/**
 * Bu kun dam olish kunimi?
 *
 * ⚠️ Shanba/Yakshanba emas, GRAFIK hal qiladi — kasalxonada smenali xodimlar
 * dam olish kunlari ham ishlaydi, va aksincha, ish kunida dam olishi mumkin.
 * Grafik yozuvi umuman bo'lmasa — eski xatti-harakat (hafta oxiri) saqlanadi.
 */
function resolveRestDay(dateStr: string, scheduleDay: ScheduleDay | undefined): boolean {
  if (scheduleDay) return scheduleDay.status !== "WORKING";
  const dow = dayjs(dateStr).day(); // 0=Yakshanba, 6=Shanba
  return dow === 0 || dow === 6;
}

/** Ishlamaydigan kunning sababi — foydalanuvchiga ko'rsatish uchun */
const REST_LABELS: Record<string, string> = {
  DAY_OFF:  "Dam olish kuni",
  VACATION: "Ta'til",
  SICK:     "Kasallik",
  HOLIDAY:  "Bayram",
  MATERNITY_LEAVE: "Tug‘ruq ta’tili",
  TRAINING: "Malaka oshirish",
  OTHER_ABSENCE: "Boshqa yo‘qlik",
};

/** Schedule yoki attendance record dan smena turini aniqlaydi */
function resolveShiftType(
  scheduleDay: ScheduleDay | undefined,
  record:      AttendanceRecord | undefined,
): "DAY" | "NIGHT" | null {

  if (scheduleDay?.status === "WORKING" && scheduleDay.shift) {
    if (scheduleDay.shift.type === "NIGHTTIME" || scheduleDay.shift.isOvernight) {
      return "NIGHT";
    }
    return "DAY";
  }

  // 2. Ishlamaydigan grafik holatlarida smena yo'q
  if (scheduleDay && scheduleDay.status !== "WORKING") return null;

  // 3. Fallback: attendance record dan (grafik yo'q xodim kelgan bo'lsa)
  const recShift = record?.schedule?.shift;
  if (recShift) {
    if (recShift.type === "NIGHTTIME" || recShift.isOvernight) return "NIGHT";
    if (recShift.startTime && parseInt(recShift.startTime) >= 14) return "NIGHT";
    return "DAY";
  }

  return null;
}

dayjs.locale("uz-latn");
/** Bugun, oy va yil uchun */
const NOW = dayjs();

// ─── PAGE ─────────────────────────────────────────────────────────────────────

export default function MyAttendancePage() {
  const { user } = useAuthStore();
  const [month, setMonth] = useState(NOW.month() + 1);
  const [year, setYear]   = useState(NOW.year());
  const [selectedDate, setSelectedDate] = useState(NOW.format("YYYY-MM-DD"));

  const isCurrentMonth = month === NOW.month() + 1 && year === NOW.year();
  const monthLabel = dayjs(`${year}-${month}-01`).format("MMMM");

  // ── Nav ──────────────────────────────────────────────────────────────────────
  const goPrev = () => {
    if (month === 1) { setMonth(12); setYear(y => y - 1); }
    else setMonth(m => m - 1);
  };
  const goNext = () => {
    if (isCurrentMonth) return;
    if (month === 12) { setMonth(1); setYear(y => y + 1); }
    else setMonth(m => m + 1);
  };

  // ── Queries ───────────────────────────────────────────────────────────────────

  // Davomat records (oylik)
  const { data, isLoading: recLoading } = useQuery({
    queryKey: ["my-attendance", month, year],
    queryFn:  () => attendanceApi.my({ month, year }),
    staleTime: 2 * 60_000,
  });

  // Schedule (oylik) — smena turini to'g'ri ko'rsatish uchun
  const { data: scheduleData, isLoading: schLoading } = useQuery({
    queryKey: ["my-schedule", month, year],
    queryFn:  () => schedulesApi.my({ month, year }),
    staleTime: 5 * 60_000,
  });

  const isLoading = recLoading || schLoading;

  // ── Derived data ───────────────────────────────────────────────────────────────

  const records: AttendanceRecord[] = data?.records ?? [];
  const stats = data?.stats ?? {};

  // date → record map
  const recordsMap = useMemo(
    () => new Map(records.map(r => [dayjs(r.workDate).format("YYYY-MM-DD"), r])),
    [records],
  );

  // date → schedule map
  const scheduleMap = useMemo(() => {
    const days: ScheduleDay[] = Array.isArray(scheduleData) ? scheduleData : [];
    return new Map(
      days.map(s => [dayjs(s.date).format("YYYY-MM-DD"), s])
    );
  }, [scheduleData]);

  // ── Calendar grid ─────────────────────────────────────────────────────────────

  const calendarDays = useMemo(() => {
    const startOfMonth  = dayjs(`${year}-${String(month).padStart(2, "0")}-01`);
    const daysInMonth   = startOfMonth.daysInMonth();
    const startDow      = (startOfMonth.day() + 6) % 7; // Du=0 … Ya=6

    const days: any[] = [];

    // Oldingi oy bo'sh katakchalar
    for (let i = 0; i < startDow; i++) {
      days.push({ empty: true, key: `e-${i}` });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr   = dayjs(`${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`).format("YYYY-MM-DD");
      const record    = recordsMap.get(dateStr);
      const schedule  = scheduleMap.get(dateStr);
      const shiftType = resolveShiftType(schedule, record);
      const isFuture  = dayjs(dateStr).isAfter(NOW, "day");
      const isRestDay = resolveRestDay(dateStr, schedule);

      days.push({
        empty: false,
        key: dateStr,
        day: d,
        dateStr,
        isRestDay,
        isFuture,
        record,
        schedule,
        shiftType, // 'DAY' | 'NIGHT' | null
      });
    }

    return days;
  }, [year, month, recordsMap, scheduleMap]);

  // ── Selected day ────────────────────────────────────────────────────────────

  const selectedRecord   = recordsMap.get(selectedDate);
  const selectedSchedule = scheduleMap.get(selectedDate);
  const selectedDayJs    = dayjs(selectedDate);
  const isSelectedToday   = selectedDate === NOW.format("YYYY-MM-DD");
  const isSelectedRestDay = resolveRestDay(selectedDate, selectedSchedule);
  const isSelectedFuture  = selectedDayJs.isAfter(NOW, "day");
  const selectedShiftType = resolveShiftType(selectedSchedule, selectedRecord);

  // "Ofisda" — faqat BUGUN va checkIn bor, checkOut yo'q
  const isInOfficeNow = isSelectedToday
    && !!selectedRecord?.checkIn
    && !selectedRecord?.checkOut;

  // ── Stats ───────────────────────────────────────────────────────────────────

  const workDaysPct = stats.totalDays > 0
    ? Math.round(((stats.present ?? 0) + (stats.late ?? 0)) / stats.totalDays * 100)
    : 0;

  const empName = user?.employee?.fullName ?? user?.username ?? "Xodim";

  // ─────────────────────────────────────────────────────────────────────────────

  return (
    <EmployeeScreen
      title="Mening davomatim"
      subtitle={`${empName} · ${year} yil, ${monthLabel}`}
    >

      <div className="px-4 pt-2 sm:p-6 space-y-4 max-w-2xl mx-auto">

        {/* ── Oy navigatsiyasi ── */}
        <div className="flex items-center justify-between card p-3">
          <button onClick={goPrev} className="btn-ghost p-2 rounded-xl">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="text-base font-bold text-[var(--text-primary)]">
            {monthLabel} {year}
          </span>
          <button
            onClick={goNext}
            disabled={isCurrentMonth}
            className="btn-ghost p-2 rounded-xl disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* ── Statistika ── */}
        {isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="card p-4 h-20 animate-pulse bg-[var(--bg-hover)]" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Keldi",     value: stats.present ?? 0,                         icon: CheckCircle2,  color: "text-[var(--success-strong)]", bg: "bg-[var(--success-soft)]" },
              { label: "Kechikdi",  value: stats.late ?? 0,                            icon: AlertTriangle, color: "text-[var(--warning-strong)]",   bg: "bg-[var(--warning-soft)]"   },
              { label: "Kelmadi",   value: stats.absent ?? 0,                          icon: XCircle,       color: "text-[var(--danger-strong)]",     bg: "bg-[var(--danger-soft)]"     },
              { label: "Kechikish", value: formatMinutes(stats.totalLateMin ?? 0),     icon: Clock,         color: "text-[var(--brand-strong)]",  bg: "bg-[var(--brand-soft)]"  },
            ].map(s => (
              <div key={s.label} className="card p-4 flex items-center gap-3">
                <div className={cn("p-2 rounded-xl flex-shrink-0", s.bg)}>
                  <s.icon className={cn("w-5 h-5", s.color)} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-[var(--text-muted)]">{s.label}</p>
                  <p className="text-lg font-bold text-[var(--text-primary)]">{s.value}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── Calendar ── */}
        <div className="card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-[var(--brand-strong)]" />
              <h3 className="font-semibold text-sm text-[var(--text-primary)]">
                Oylik davomat taqvimi
              </h3>
            </div>
            {/* Legend */}
            <div className="flex items-center gap-2.5 text-[10px] text-[var(--text-muted)]">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[var(--success)]" />Keldi
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[var(--warning)]" />Kechikdi
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[var(--danger)]" />Kelmadi
              </span>
            </div>
          </div>

          {/* Kun sarlavhalari */}
          <div className="grid grid-cols-7 text-center text-[11px] font-bold text-[var(--text-muted)]">
            {["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"].map(d => (
              <span key={d}>{d}</span>
            ))}
          </div>

          {/* Kunlar */}
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map(item => {
              if (item.empty) return <div key={item.key} className="h-12 sm:h-14" />;

              const rec  = item.record as AttendanceRecord | undefined;
              const st   = rec ? STATUS_MAP[rec.status] : null;
              const isSelected = selectedDate === item.dateStr;
              const isToday    = item.dateStr === NOW.format("YYYY-MM-DD");

              return (
                <button
                  key={item.key}
                  onClick={() => setSelectedDate(item.dateStr)}
                  className={cn(
                    "h-12 sm:h-14 rounded-2xl flex flex-col items-center justify-between p-1.5 border transition-all",
                    isSelected
                      ? "ring-2 ring-[var(--brand)] border-[var(--brand)] bg-[var(--brand-soft)]"
                      : st
                        ? cn(st.cls, "hover:opacity-80")
                        : item.isRestDay
                          ? "bg-[var(--bg-hover)] opacity-50 border-[var(--border)]"
                          : item.isFuture
                            ? "border-dashed border-[var(--border)] opacity-40"
                            : "border-[var(--border)] hover:bg-[var(--bg-hover)]",
                  )}
                >
                  {/* Tepa: kun + smena icon */}
                  <div className="w-full flex items-center justify-between">
                    <span className={cn(
                      "text-xs font-semibold leading-none",
                      isToday && "text-[var(--brand-strong)] underline font-bold",
                    )}>
                      {item.day}
                    </span>

                    {/* ✅ Real schedule ga asoslangan smena icon */}
                    {item.isRestDay ? (
                      <Star className="w-3 h-3 text-[var(--warning-strong)] flex-shrink-0" />
                    ) : item.shiftType === "NIGHT" ? (
                      <Moon className="w-3 h-3 text-[var(--brand-strong)] flex-shrink-0" />
                    ) : item.shiftType === "DAY" ? (
                      <Sun className="w-3 h-3 text-[var(--warning-strong)] flex-shrink-0" />
                    ) : (
                      // Schedule ham, record ham yo'q — bo'sh
                      <span className="w-3 h-3 flex-shrink-0" />
                    )}
                  </div>

                  {/* Pastki: status dot */}
                  <div className="flex items-center justify-center">
                    {st ? (
                      <span className={cn("w-2 h-2 rounded-full", st.dotCls)} />
                    ) : (
                      <span className="text-[9px] text-[var(--text-muted)] opacity-40">—</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Tanlangan kun detail card ── */}
        <SelectedDayCard
          dateStr={selectedDate}
          record={selectedRecord}
          schedule={selectedSchedule}
          shiftType={selectedShiftType}
          isToday={isSelectedToday}
          isRestDay={isSelectedRestDay}
          isFuture={isSelectedFuture}
          isInOfficeNow={isInOfficeNow}
        />

        {/* ── Davomat foizi ── */}
        {!isLoading && stats.totalDays > 0 && (
          <div className="card p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[var(--brand-strong)]" />
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  Davomat foizi
                </span>
              </div>
              <span className="text-sm font-bold text-[var(--brand-strong)]">{workDaysPct}%</span>
            </div>
            <div className="h-2.5 bg-[var(--bg-hover)] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[var(--brand)] to-[var(--brand)] transition-all duration-700"
                style={{ width: `${workDaysPct}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-[var(--text-muted)] mt-1.5">
              <span>{stats.totalDays} ta kun qayd etilgan</span>
              {(stats.totalOvertimeMin ?? 0) > 0 && (
                <span className="text-[var(--success-strong)]">
                  +{formatMinutes(stats.totalOvertimeMin)} ortiqcha
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </EmployeeScreen>
  );
}

// ─── SELECTED DAY CARD ────────────────────────────────────────────────────────

interface SelectedDayCardProps {
  dateStr:       string;
  record?:       AttendanceRecord;
  schedule?:     ScheduleDay;
  shiftType:     "DAY" | "NIGHT" | null;
  isToday:       boolean;
  isRestDay:     boolean;
  isFuture:      boolean;
  isInOfficeNow: boolean;
}

function SelectedDayCard({
  dateStr, record, schedule, shiftType,
  isToday, isRestDay, isFuture, isInOfficeNow,
}: SelectedDayCardProps) {
  const dayJs = dayjs(dateStr);
  const st    = record ? STATUS_MAP[record.status] : null;

  // Grafikdagi rejadagi kelish/ketish vaqtlari — davomat yozuvi bo'lmasa ham ko'rsatiladi
  const plannedShift     = schedule?.status === "WORKING" ? schedule.shift : undefined;
  const plannedStart     = plannedShift?.startTime?.slice(0, 5);
  const plannedEnd       = plannedShift?.endTime?.slice(0, 5);
  const plannedOvernight = plannedShift?.isOvernight === true;

  // Gradient
  const gradient = isRestDay
    ? "from-[var(--text-muted)] to-[var(--text-muted)]"
    : isFuture
      ? "from-[var(--brand)] to-[var(--brand)]"
      : st
        ? st.gradientCls
        : "from-[var(--text-muted)] to-[var(--text-muted)]";

  // Ishlamaydigan kunning sababi — grafikdan
  const restLabel = isRestDay
    ? REST_LABELS[schedule?.status ?? ""] ?? "Dam olish kuni"
    : null;

  // Badge text
  const badgeText = isRestDay
    ? `🌴 ${restLabel}`
    : isFuture
      ? "⏳ Kelajak"
      : isInOfficeNow
        ? "🟢 Ofisdasiz"
        : record
          ? st?.label ?? record.status
          : "📋 Davomat yo'q";

  // Sarlavha
  const title = isRestDay
    ? schedule?.status === "DAY_OFF" || !schedule
      ? "Dam olish kuningiz xayrli o'tsin!"
      : `${restLabel} — bugun ishlamaysiz`
    : isFuture
      ? "Bu kun hali kelmagan"
      : record
        ? `${st?.label ?? record.status} — davomat qayd etilgan`
        : isToday
          ? "Bugun davomat belgilanmagan"
          : "Bu kun uchun davomat yo'q";

  return (
    <div className={cn(
      "rounded-[22px] text-white overflow-hidden transition-all duration-300",
      "bg-gradient-to-br", gradient,
    )}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-4 pb-2">
        <span className="text-[11px] font-bold bg-white/20 backdrop-blur-md px-3 py-1 rounded-full">
          {dayJs.format("DD MMMM, dddd")}
        </span>
        <span className="text-[11px] font-semibold bg-white/15 px-3 py-1 rounded-full">
          {badgeText}
        </span>
      </div>

      {/* Title */}
      <div className="px-4 py-2">
        <h4 className="text-base font-bold">{title}</h4>
        {/* Smena turi */}
        {!isRestDay && !isFuture && shiftType && (
          <p className="text-xs text-white/70 mt-0.5 flex items-center gap-1">
            {shiftType === "NIGHT"
              ? <><Moon className="w-3 h-3" /> Kechki smena</>
              : <><Sun  className="w-3 h-3" /> Kunduzgi smena</>
            }
            {schedule?.shift?.startTime && schedule?.shift?.endTime && (
              <span className="ml-1 opacity-80">
                ({schedule.shift.startTime}–{schedule.shift.endTime})
              </span>
            )}
          </p>
        )}
      </div>

      {/* ── Davomat detail rows ── */}
      {record && !isRestDay && !isFuture && (
        <div className="mx-4 mb-4 mt-1 bg-white/10 backdrop-blur-sm rounded-2xl divide-y divide-white/10">

          {/* Kelish */}
          <DetailRow
            icon={<LogIn className="w-3.5 h-3.5" />}
            label="Kelish"
            value={record.checkIn ? dayjs(record.checkIn).format("HH:mm") : "—"}
            sub={record.expectedCheckIn
              ? `Reja: ${dayjs(record.expectedCheckIn).format("HH:mm")}`
              : undefined}
            highlight={record.lateMinutes > 0
              ? { text: `+${record.lateMinutes} daq kechikdi`, cls: "text-[var(--warning-strong)]" }
              : record.checkIn
                ? { text: "O'z vaqtida", cls: "text-[var(--success-strong)]" }
                : undefined}
          />

          {/* Ketish */}
          <DetailRow
            icon={<LogOut className="w-3.5 h-3.5" />}
            label="Ketish"
            value={record.checkOut
              ? dayjs(record.checkOut).format("HH:mm")
              : isInOfficeNow
                ? "Hali ketmagan"
                : "—"}
            sub={record.expectedCheckOut
              ? `Reja: ${dayjs(record.expectedCheckOut).format("HH:mm")}`
              : undefined}
            highlight={record.earlyLeaveMin > 0
              ? { text: `${record.earlyLeaveMin} daq erta ketdi`, cls: "text-[var(--danger-strong)]" }
              : record.overtimeMinutes > 0
                ? { text: `+${formatMinutes(record.overtimeMinutes)} ortiqcha`, cls: "text-[var(--success-strong)]" }
                : undefined}
          />

          {/* Tushlik — faqat bor bo'lsa */}
          {record.lunchOut && (
            <DetailRow
              icon={<Coffee className="w-3.5 h-3.5" />}
              label="Tushlik"
              value={`${dayjs(record.lunchOut).format("HH:mm")} – ${record.lunchIn ? dayjs(record.lunchIn).format("HH:mm") : "…"}`}
              highlight={record.lunchLateMin > 0
                ? { text: `+${record.lunchLateMin} daq kechikdi`, cls: "text-[var(--warning-strong)]" }
                : { text: "O'z vaqtida", cls: "text-[var(--success-strong)]" }}
            />
          )}

          {/* Ish vaqti jami */}
          {record.checkIn && record.checkOut && (
            <DetailRow
              icon={<Clock className="w-3.5 h-3.5" />}
              label="Jami ish vaqti"
              value={formatMinutes(
                dayjs(record.checkOut).diff(dayjs(record.checkIn), "minute")
                - (record.lunchOut && record.lunchIn
                  ? dayjs(record.lunchIn).diff(dayjs(record.lunchOut), "minute")
                  : 0)
              )}
            />
          )}
        </div>
      )}

      {/* Record yo'q, lekin grafik bor — rejadagi kelish/ketish vaqti */}
      {!record && !isRestDay && plannedStart && (
        <div className="mx-4 mb-4 mt-1 bg-white/10 backdrop-blur-sm rounded-2xl divide-y divide-white/10">
          <DetailRow
            icon={<LogIn className="w-3.5 h-3.5" />}
            label="Kelish (reja)"
            value={plannedStart}
          />
          <DetailRow
            icon={<LogOut className="w-3.5 h-3.5" />}
            label="Ketish (reja)"
            value={plannedEnd ? `${plannedEnd}${plannedOvernight ? " (+1 kun)" : ""}` : "—"}
          />
        </div>
      )}

      {/* Record yo'q, ish kuni, o'tgan kun */}
      {!record && !isRestDay && !isFuture && (
        <p className="px-4 pb-4 text-xs text-white/70">
          Bu sana uchun davomat yozuvi mavjud emas.
        </p>
      )}

      {/* Kelajak */}
      {isFuture && (
        <p className="px-4 pb-4 text-xs text-white/70">
          {schedule?.status === "WORKING"
            ? `Rejalashtirilgan ish kuni${shiftType ? ` (${shiftType === "NIGHT" ? "kechki" : "kunduzgi"} smena)` : ""}.`
            : "Bu kun hali rejalashtirilmagan."}
        </p>
      )}

      {/* Dam olish / ta'til / kasallik */}
      {isRestDay && (
        <p className="px-4 pb-4 text-xs text-white/70">
          {schedule?.note
            ? schedule.note
            : schedule?.status === "DAY_OFF" || !schedule
              ? "Grafik bo'yicha bugun dam olish kuningiz. Vaqtingizni maroqli o'tkazing!"
              : `Grafik bo'yicha bugun ${restLabel?.toLowerCase()} — ishga chiqish talab qilinmaydi.`}
        </p>
      )}
    </div>
  );
}

// ─── DETAIL ROW ───────────────────────────────────────────────────────────────

function DetailRow({
  icon, label, value, sub, highlight,
}: {
  icon:       React.ReactNode;
  label:      string;
  value:      string;
  sub?:       string;
  highlight?: { text: string; cls: string };
}) {
  return (
    <div className="flex items-center justify-between px-3 py-2.5 gap-2">
      <div className="flex items-center gap-2 text-white/70 min-w-0">
        {icon}
        <div>
          <p className="text-[11px]">{label}</p>
          {sub && <p className="text-[10px] opacity-60">{sub}</p>}
        </div>
      </div>
      <div className="text-right flex-shrink-0">
        <p className="text-sm font-bold font-mono">{value}</p>
        {highlight && (
          <p className={cn("text-[10px] font-semibold", highlight.cls)}>{highlight.text}</p>
        )}
      </div>
    </div>
  );
}
