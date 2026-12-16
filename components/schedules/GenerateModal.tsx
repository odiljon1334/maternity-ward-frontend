/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { t, useT } from "@/lib/i18n";
import { monthYear } from "@/lib/i18n/format";
import React, { useState, useMemo, useEffect, useCallback, useRef, memo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { schedulesApi, shiftsApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  X, Sun, Moon, Coffee, ChevronLeft, ChevronRight,
  Copy, Zap, Users, User, Search, Check, Palmtree, HeartPulse,
  Baby, WalletCards, CircleEllipsis, Eraser, Briefcase, MoonStar, Utensils,
} from "lucide-react";
import dayjs from "dayjs";

type ShiftType =
  | "day"
  | "night"
  | "off"
  | "vacation"
  | "sick"
  | "maternity"
  | "unpaid"
  | "other";

interface ShiftPreset {
  type: ShiftType;
  startTime: string;
  endTime: string;
  lunchEnabled: boolean;
  lunchStart: string;
  lunchEnd: string;
}

/**
 * Kalendardagi bitta kunning grafigi.
 *
 * ⚠️ MUHIM: ilgari kalendarda faqat smen TURI (day/night/off) saqlanardi va
 * vaqtlar submit paytida bitta umumiy preset dan olinardi — shuning uchun
 * bir oyda barcha kunduzgi kunlar majburan bir xil vaqtga ega bo'lardi.
 * Endi har bir kun o'z vaqtini saqlaydi → har kuni har xil grafik mumkin.
 */
type DayEntry = ShiftPreset;

const ABSENCE_TYPES = ["vacation", "sick", "maternity", "unpaid", "other"] as const;

const ENTRY_META: Record<ShiftType, { label: string; short: string; color: string; cell: string }> = {
  day:       { get label() { return t("m.att.day"); }, get short() { return t("m.gm.sDay"); },   color: "text-[var(--shift-day-strong)]",    cell: "bg-[var(--shift-day-soft)] border-[var(--shift-day)]" },
  night:     { get label() { return t("shift.nightShort"); }, get short() { return t("m.gm.sNight"); },  color: "text-[var(--shift-night-strong)]",  cell: "bg-[var(--shift-night-soft)] border-[var(--shift-night)]" },
  off:       { get label() { return t("attendance.dayOff"); }, get short() { return t("m.gm.sOff"); }, color: "text-[var(--text-muted)]",   cell: "bg-[var(--bg-hover)] border-[var(--border)]" },
  vacation:  { get label() { return t("m.gm.vacation"); }, get short() { return t("m.gm.sVac"); },  color: "text-[var(--success-strong)]",    cell: "bg-[var(--success-soft)] border-[var(--success-soft)]" },
  sick:      { get label() { return t("leave.sick"); }, get short() { return t("m.gm.sSick"); },  color: "text-[var(--danger-strong)]",    cell: "bg-[var(--danger-soft)] border-[var(--danger-soft)]" },
  maternity: { get label() { return t("leave.maternity"); }, get short() { return t("m.gm.sMat"); },  color: "text-[var(--accent-strong)]", cell: "bg-[var(--accent-soft)] border-[var(--accent-strong)]" },
  unpaid:    { get label() { return t("leave.unpaid"); }, get short() { return t("m.gm.sUnpaid"); },  color: "text-[var(--warning-strong)]",   cell: "bg-[var(--warning-soft)] border-[var(--warning-soft)]" },
  other:     { get label() { return t("w.att.other"); }, get short() { return t("m.gm.sOther"); },   color: "text-[var(--warning-strong)]",  cell: "bg-[var(--warning-soft)] border-[var(--warning-soft)]" },
};

function isWorkingType(type: ShiftType) {
  return type === "day" || type === "night";
}

/** Bir xil smenlarni guruhlash uchun kalit (ShiftTemplate ni qayta ishlatish) */
function presetKey(p: ShiftPreset): string {
  if (!isWorkingType(p.type)) return p.type;
  return [
    p.type,
    p.startTime,
    p.endTime,
    p.lunchEnabled ? `${p.lunchStart}-${p.lunchEnd}` : "nolunch",
  ].join("|");
}

function toMin(tx: string) {
  if (!tx || !tx.includes(":")) return 0;
  const [h, m] = tx.split(":").map(Number);
  return h * 60 + m;
}

function fmtDur(min: number) {
  if (min <= 0) return t("m.gm.durH", { h: 0 });
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m > 0 ? t("m.gm.durHM", { h, m }) : t("m.gm.durH", { h });
}

function calcGross(start: string, end: string) {
  if (!start || !end) return 0;
  let g = toMin(end) - toMin(start);
  if (g <= 0) g += 1440;
  return g;
}

function calcLunch(ls: string, le: string) {
  if (!ls || !le) return 0;
  let lm = toMin(le) - toMin(ls);
  if (lm <= 0) lm += 1440;
  return lm;
}

function isOvernightFn(start: string, end: string) {
  return toMin(end) < toMin(start);
}


// ─── ShiftCard ────────────────────────────────────────────────────────────────
// Dizayn (spp-grafik-plus.css g2*): kartalar 1.5px chegara, faol — brand chegara + brand-soft fon
const SHIFT_ICON: Record<"day" | "night" | "off", { Icon: React.ElementType; tone: string; title: string }> = {
  day:   { Icon: Sun,    tone: "bg-[var(--shift-day-soft)] text-[var(--shift-day-strong)]",     get title() { return t("m.att.day"); } },
  night: { Icon: Moon,   tone: "bg-[var(--shift-night-soft)] text-[var(--shift-night-strong)]", get title() { return t("shift.nightShort"); } },
  off:   { Icon: Coffee, tone: "bg-[var(--bg-soft)] text-[var(--text-muted)]",                   get title() { return t("attendance.dayOff"); } },
};
const timeInput = "input-field !min-h-9 !w-[112px] !px-2.5 !py-1 text-[13px] tabular-nums";

const ShiftCard = memo(function ShiftCard({
  preset, active, onSelect, onChange,
}: {
  preset: ShiftPreset;
  active: boolean;
  onSelect: () => void;
  onChange: (p: Partial<ShiftPreset>) => void;
}) {
  const safeStart = preset.startTime || "08:00";
  const safeEnd   = preset.endTime   || "20:00";
  const safeLs    = preset.lunchStart || "12:00";
  const safeLe    = preset.lunchEnd   || "13:00";

  const gross    = calcGross(safeStart, safeEnd);
  const lunchMin = preset.lunchEnabled ? calcLunch(safeLs, safeLe) : 0;
  const net      = Math.max(0, gross - lunchMin);
  const kind     = preset.type as "day" | "night" | "off";
  const isOff    = kind === "off";
  const { Icon, tone, title } = SHIFT_ICON[kind];

  return (
    <div
      role="radio"
      aria-checked={active}
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(); } }}
      className={cn(
        "flex w-full cursor-pointer select-none flex-wrap items-center gap-3 rounded-[16px] border-[1.5px] px-3.5 py-3 text-left transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]",
        active ? "border-[var(--brand)] bg-[var(--brand-soft)]" : "border-[var(--border-hover)] bg-[var(--bg-card)] hover:bg-[var(--bg-soft)]",
      )}
    >
      <span className={cn("grid h-10 w-10 flex-shrink-0 place-items-center rounded-[12px]", tone)}>
        <Icon className="h-[18px] w-[18px]" aria-hidden />
      </span>
      <div className="min-w-[120px]">
        <b className="block font-semibold">{title}</b>
        <span className="text-[12.5px] text-[var(--text-muted)]">
          {isOff
            ? t(active ? "m.gm.clickDays" : "m.gm.nonWork")
            : preset.lunchEnabled
              ? <>{fmtDur(gross)} → <span className="font-semibold text-[var(--success-strong)]">{t("m.gm.net", { d: fmtDur(net) })}</span></>
              : <>{t("m.gm.work", { d: fmtDur(gross) })}</>}
        </span>
      </div>

      {!isOff && (
        <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          {/* DIQQAT: style={{ colorScheme: "dark" }} qo'shilmasin (osilish sababi edi) */}
          <input type="time" aria-label={t("m.x.start", { title })} value={safeStart} onChange={(e) => onChange({ startTime: e.target.value })} className={timeInput} />
          <span className="text-[var(--text-muted)]">–</span>
          <input type="time" aria-label={t("m.x.end", { title })} value={safeEnd} onChange={(e) => onChange({ endTime: e.target.value })} className={timeInput} />
          <label className="ml-1 flex cursor-pointer items-center gap-1.5 px-1.5 text-xs font-semibold text-[var(--text-muted)]">
            <input
              type="checkbox"
              checked={preset.lunchEnabled}
              onChange={() => onChange({ lunchEnabled: !preset.lunchEnabled })}
              className="h-4 w-4 accent-[var(--brand)]"
            />
            {t("m.gm.lunch")}
          </label>
          {preset.lunchEnabled && (
            <>
              <input type="time" aria-label={t("m.gm.lunchStart")} value={safeLs} onChange={(e) => onChange({ lunchStart: e.target.value })} className={timeInput} />
              <span className="text-[var(--text-muted)]">–</span>
              <input type="time" aria-label={t("m.gm.lunchEnd")} value={safeLe} onChange={(e) => onChange({ lunchEnd: e.target.value })} className={timeInput} />
            </>
          )}
        </div>
      )}
    </div>
  );
});

// ─── ActiveShiftBar (dizayn g2h) ──────────────────────────────────────────────
const ABSENCE_ICON: Record<string, React.ElementType> = {
  vacation: Palmtree, sick: HeartPulse, maternity: Baby, unpaid: WalletCards, other: CircleEllipsis,
};

const ActiveShiftBar = memo(function ActiveShiftBar({ activeShift, presets, erasing }: {
  activeShift: ShiftType;
  presets: Record<ShiftType, ShiftPreset>;
  erasing: boolean;
}) {
  const preset = presets[activeShift];
  const safeStart = preset.startTime || "08:00";
  const safeEnd   = preset.endTime   || "20:00";
  const gross     = calcGross(safeStart, safeEnd);
  const lunchMin  = preset.lunchEnabled ? calcLunch(preset.lunchStart || "12:00", preset.lunchEnd || "13:00") : 0;
  const net       = Math.max(0, gross - lunchMin);
  const meta      = ENTRY_META[activeShift];
  const working   = isWorkingType(activeShift);
  const Icon = erasing ? Eraser
    : activeShift === "day" ? Sun : activeShift === "night" ? Moon : activeShift === "off" ? Coffee : ABSENCE_ICON[activeShift];

  return (
    <div role="status" className={cn(
      "flex items-center gap-2 rounded-[12px] px-3 py-2.5 text-[12.5px]",
      erasing ? "bg-[var(--danger-soft)] text-[var(--danger-strong)]" : "bg-[var(--brand-soft)] text-[var(--brand-strong)]",
    )}>
      <Icon className="h-[15px] w-[15px] flex-shrink-0" aria-hidden />
      <span>
        {erasing
          ? t("m.gm.erasing")
          : !working
          ? t("m.gm.absenceSel", { label: meta.label })
          : t("m.gm.workSel", { label: meta.label, range: `${safeStart}–${safeEnd}`, dur: preset.lunchEnabled ? ` · ${t("m.gm.net", { d: fmtDur(net) })}` : ` · ${fmtDur(gross)}` })}
      </span>
    </div>
  );
});

// ─── Calendar (dizayn g2box: tez to'ldirish, bosish yoki sudrab bo'yash) ───────
type QuickFill = "weekdays" | "sutka" | "empty";

const ScheduleCalendar = memo(function ScheduleCalendar({
  year, month, dayMap, onPaint, onQuick, erasing, onToggleErase,
}: {
  year: number;
  month: number;
  dayMap: Record<number, DayEntry>;
  onPaint: (day: number) => void;
  onQuick: (kind: QuickFill) => void;
  erasing: boolean;
  onToggleErase: () => void;
}) {
  const daysInMonth = dayjs(`${year}-${String(month).padStart(2, "0")}-01`).daysInMonth();
  const firstDow    = dayjs(`${year}-${String(month).padStart(2, "0")}-01`).day();
  const offset      = firstDow === 0 ? 6 : firstDow - 1;

  const entries    = Object.values(dayMap);
  const workedDays = entries.filter((e) => isWorkingType(e.type)).length;
  const offDays    = entries.filter((e) => e.type === "off").length;
  const absenceDays = entries.filter((e) =>
    ABSENCE_TYPES.includes(e.type as (typeof ABSENCE_TYPES)[number]),
  ).length;
  const emptyDays  = daysInMonth - workedDays - offDays - absenceDays;

  // Oyda nechta HAR XIL vaqt ishlatilgan — Kadr uchun ko'rinadigan xulosa
  const timeGroups = useMemo(() => {
    const map = new Map<string, { label: string; count: number; type: ShiftType }>();
    for (const e of entries) {
      if (!isWorkingType(e.type)) continue;
      const key = presetKey(e);
      const existing = map.get(key);
      if (existing) existing.count++;
      else map.set(key, { label: `${e.startTime}–${e.endTime}`, count: 1, type: e.type });
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [entries]);

  // Sudrab bo'yash: sichqoncha ham, barmoq ham (elementFromPoint orqali)
  const painting = useRef(false);
  const lastDay = useRef<number | null>(null);
  const dayAt = (x: number, y: number) => {
    const el = (document.elementFromPoint(x, y) as HTMLElement | null)?.closest("[data-day]") as HTMLElement | null;
    return el ? Number(el.dataset.day) : null;
  };
  const paintAt = (x: number, y: number) => {
    const d = dayAt(x, y);
    if (d && d !== lastDay.current) { lastDay.current = d; onPaint(d); }
  };
  useEffect(() => {
    const stop = () => { painting.current = false; lastDay.current = null; };
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    return () => { window.removeEventListener("pointerup", stop); window.removeEventListener("pointercancel", stop); };
  }, []);

  const quickBtn = "inline-flex min-h-8 items-center gap-1.5 rounded-[10px] border border-[var(--border-hover)] bg-[var(--bg-card)] px-2.5 text-xs font-semibold transition-colors hover:bg-[var(--bg-soft)]";

  return (
    <div className="rounded-[18px] border border-[var(--border-hover)] p-3.5">
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={() => onQuick("weekdays")} className={quickBtn}><Briefcase className="h-3.5 w-3.5" aria-hidden />{t("m.gm.qWeekdays")}</button>
        <button type="button" onClick={() => onQuick("sutka")} className={quickBtn}><MoonStar className="h-3.5 w-3.5" aria-hidden />{t("m.gm.qSutka")}</button>
        <button type="button" onClick={() => onQuick("empty")} className={quickBtn}><Copy className="h-3.5 w-3.5" aria-hidden />{t("m.gm.qEmpty")}</button>
        <button
          type="button"
          onClick={onToggleErase}
          aria-pressed={erasing}
          className={cn(quickBtn, erasing && "border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger-strong)] hover:bg-[var(--danger-soft)]")}
        >
          <Eraser className="h-3.5 w-3.5" aria-hidden />{t("m.gm.erase")}
        </button>
        <span className="ml-auto text-xs text-[var(--text-muted)]">{t("m.gm.paintHint")}</span>
      </div>

      <div className="mb-1.5 grid grid-cols-7 gap-[5px]">
        {[1, 2, 3, 4, 5, 6, 0].map((n) => t(`weekdayShort.${n}` as "weekdayShort.0")).map((d, i) => (
          <div key={d} className={cn("text-center text-[11px] font-semibold uppercase", i >= 5 ? "text-[var(--danger-strong)]" : "text-[var(--text-muted)]")}>{d}</div>
        ))}
      </div>

      <div
        className="grid touch-none select-none grid-cols-7 gap-[5px]"
        onPointerDown={(e) => { painting.current = true; lastDay.current = null; paintAt(e.clientX, e.clientY); }}
        onPointerMove={(e) => { if (painting.current) paintAt(e.clientX, e.clientY); }}
      >
        {Array.from({ length: offset }).map((_, i) => <div key={`e-${i}`} />)}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const day    = i + 1;
          const dow    = dayjs(`${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`).day();
          const isWk   = dow === 0 || dow === 6;
          // Har bir kun o'z vaqtini saqlaydi — umumiy preset dan olinmaydi
          const entry  = dayMap[day];
          const type   = entry?.type;
          const hasLunch = entry?.lunchEnabled && type ? isWorkingType(type) : false;

          return (
            <div
              key={day}
              data-day={day}
              className={cn(
                "flex min-h-[48px] cursor-crosshair flex-col gap-[3px] rounded-[12px] border bg-[var(--bg-card)] p-[5px] transition-colors hover:border-[var(--brand)] sm:min-h-[64px]",
                type ? "border-[var(--border-hover)]" : "border-dashed border-[var(--border-hover)]",
              )}
            >
              <span className={cn("text-xs font-semibold", isWk ? "text-[var(--danger-strong)]" : "text-[var(--text-primary)]")}>{day}</span>
              {type && (
                <div className={cn(
                  "overflow-hidden whitespace-nowrap rounded-[7px] px-0.5 py-1 text-center font-mono text-[8.5px] font-semibold sm:text-[10px]",
                  type === "day"   && "bg-[var(--shift-day-soft)] text-[var(--shift-day-strong)]",
                  type === "night" && "bg-[var(--shift-night-soft)] text-[var(--shift-night-strong)]",
                  type === "off"   && "bg-[var(--bg-soft)] text-[var(--text-muted)]",
                  ABSENCE_TYPES.includes(type as (typeof ABSENCE_TYPES)[number]) && cn("shadow-[inset_0_0_0_1px_currentColor]", ENTRY_META[type].color),
                )}>
                  {isWorkingType(type)
                    ? `${entry?.startTime?.slice(0,5)}–${entry?.endTime?.slice(0,5)}`
                    : ENTRY_META[type].short}
                </div>
              )}
              {hasLunch && (
                <div className="hidden items-center justify-center gap-[3px] rounded-[6px] bg-[var(--warning-soft)] p-0.5 font-mono text-[8.5px] font-medium text-[var(--warning-strong)] sm:flex">
                  <Utensils className="h-[9px] w-[9px]" aria-hidden />
                  {entry?.lunchStart?.slice(0,5)}–{entry?.lunchEnd?.slice(0,5)}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 border-t border-[var(--border)] pt-3 text-[12.5px]">
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px] bg-[var(--shift-day)]" />{t("m.gm.work2")} <b className="font-semibold">{workedDays}</b></span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px] bg-[var(--border-strong)]" />{t("m.gm.off2")} <b className="font-semibold">{offDays}</b></span>
        {absenceDays > 0 && <span>{t("m.gm.abs2")} <b className="font-semibold text-[var(--warning-strong)]">{absenceDays}</b></span>}
        {emptyDays > 0 && <span className="text-[var(--text-muted)]">{t("m.gm.empty2")} <b className="font-semibold text-[var(--warning-strong)]">{emptyDays}</b></span>}
      </div>

      {/* Ishlatilgan vaqtlar xulosasi — har xil vaqtlar aniq ko'rinishi uchun */}
      {timeGroups.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {timeGroups.map((g) => (
            <span
              key={g.label + g.type}
              className={cn(
                "rounded-[8px] px-[9px] py-1 font-mono text-[10.5px] font-semibold",
                g.type === "day" ? "bg-[var(--shift-day-soft)] text-[var(--shift-day-strong)]" : "bg-[var(--shift-night-soft)] text-[var(--shift-night-strong)]",
              )}
            >
              {t("m.gm.groupDays", { range: g.label, n: g.count })}
            </span>
          ))}
        </div>
      )}
    </div>
  );
});

// ─── Employee Multi-Select ────────────────────────────────────────────────────
const EmployeeSelect = memo(function EmployeeSelect({
  employees, departments, selected, onToggle, onToggleAll,
}: {
  employees: any[];
  departments: any[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  onToggleAll: (ids: string[]) => void;
}) {
  useT();
  const [dept, setDept]   = useState("");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    let list = dept
      ? employees.filter((e) => e.departmentId === dept || e.department?.id === dept)
      : employees;
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((e) => e.fullName?.toLowerCase().includes(q));
    }
    return list;
  }, [employees, dept, search]);

  const filteredIds  = useMemo(() => filtered.map((e) => e.id), [filtered]);
  const allSelected  = useMemo(() => filteredIds.length > 0 && filteredIds.every((id) => selected.has(id)), [filteredIds, selected]);

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <select
          value={dept}
          onChange={(e) => setDept(e.target.value)}
          className="input-field text-sm h-9"
        >
          <option value="">{t("m.att.allDepts")}</option>
          {departments.map((d: any) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--text-muted)] pointer-events-none" />
          <input
            type="text"
            placeholder={t("m.gm.namePh")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field !min-h-9 w-full !pl-8 text-sm"
          />
        </div>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-[var(--text-muted)]">
          {selected.size > 0
            ? t("m.gm.selectedN", { n: selected.size })
            : t("m.gm.noneSel")
          }
        </span>
        <button
          type="button"
          onClick={() => onToggleAll(filteredIds)}
          className="text-xs font-medium text-[var(--brand-strong)] hover:text-[var(--brand-strong)] transition-colors flex items-center gap-1"
        >
          {allSelected
            ? <><X className="w-3 h-3" /> {t("m.gm.unselectAll")}</>
            : <><Check className="w-3 h-3" /> {t("m.gm.selectAll")}</>
          }
        </button>
      </div>

      <div className="max-h-[220px] overflow-y-auto overflow-hidden rounded-[14px] border border-[var(--border-hover)]">
        {filtered.length === 0 && (
          <div className="py-8 text-center text-xs text-[var(--text-muted)]">
            <Search className="w-5 h-5 mx-auto mb-1.5 opacity-30" />{t("m.f6.1")}</div>
        )}
        {filtered.map((emp) => {
          const isSel = selected.has(emp.id);
          return (
            <div
              key={emp.id}
              onClick={() => onToggle(emp.id)}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 border-b border-[var(--border)] last:border-0 cursor-pointer transition-colors",
                isSel ? "bg-[var(--brand-soft)]" : "hover:bg-[var(--bg-hover)]"
              )}
            >
              <div className={cn(
                "w-4 h-4 rounded flex items-center justify-center flex-shrink-0 border transition-colors",
                isSel ? "bg-[var(--brand)] border-[var(--brand)]" : "border-[var(--border-strong)] bg-transparent"
              )}>
                {isSel && <Check className="w-2.5 h-2.5 text-white" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm truncate text-[var(--text-primary)] font-medium">
                  {emp.fullName}
                </p>
                <p className="text-xs text-[var(--text-muted)] truncate">{emp.department?.name}</p>
              </div>
              {isSel && <Check className="w-3.5 h-3.5 text-[var(--brand-strong)] flex-shrink-0" />}
            </div>
          );
        })}
      </div>
    </div>
  );
});

// ─── GenerateModal ────────────────────────────────────────────────────────────
export function GenerateModal({
  open, onClose, employees, shifts: existingShifts, departments,
  targetHospitalId, preEmployeeId, month, year, onMonthChange,
}: {
  open: boolean;
  onClose: () => void;
  employees: any[];
  shifts: any[];
  departments: any[];
  targetHospitalId?: string;
  preEmployeeId?: string;
  month: number;
  year: number;
  onMonthChange?: (m: number, y: number) => void;
}) {
  useT();
  const qc       = useQueryClient();
  const apiParams = useMemo(() => targetHospitalId ? { targetHospitalId } : undefined, [targetHospitalId]);

  const [mode, setMode]               = useState<"single" | "multi">("single");
  const [calMonth, setCalMonth]       = useState(month);
  const [calYear, setCalYear]         = useState(year);
  const [singleEmpId, setSingleEmpId] = useState(preEmployeeId ?? "");
  const [multiSelected, setMultiSelected] = useState<Set<string>>(new Set());
  const [activeShift, setActiveShift] = useState<ShiftType>("day");
  const [dayMap, setDayMap]           = useState<Record<number, DayEntry>>({});
  const [submitting, setSubmitting]   = useState(false);
  const [erasing, setErasing]         = useState(false);

  const [presets, setPresets] = useState<Record<ShiftType, ShiftPreset>>({
    day:   { type: "day",   startTime: "08:00", endTime: "20:00", lunchEnabled: false, lunchStart: "12:00", lunchEnd: "13:00" },
    night: { type: "night", startTime: "20:00", endTime: "08:00", lunchEnabled: false, lunchStart: "02:00", lunchEnd: "03:00" },
    off:   { type: "off",   startTime: "",       endTime: "",      lunchEnabled: false, lunchStart: "",      lunchEnd: ""      },
    vacation:  { type: "vacation",  startTime: "", endTime: "", lunchEnabled: false, lunchStart: "", lunchEnd: "" },
    sick:      { type: "sick",      startTime: "", endTime: "", lunchEnabled: false, lunchStart: "", lunchEnd: "" },
    maternity: { type: "maternity", startTime: "", endTime: "", lunchEnabled: false, lunchStart: "", lunchEnd: "" },
    unpaid:    { type: "unpaid",    startTime: "", endTime: "", lunchEnabled: false, lunchStart: "", lunchEnd: "" },
    other:     { type: "other",     startTime: "", endTime: "", lunchEnabled: false, lunchStart: "", lunchEnd: "" },
  });

  useEffect(() => {
    if (preEmployeeId) { setMode("single"); setSingleEmpId(preEmployeeId); }
  }, [preEmployeeId, open]);

  // Oyna jadvaldagi oyda ochiladi — aks holda boshqa oy grafigi ustidan yozilardi
  useEffect(() => {
    if (open) { setCalMonth(month); setCalYear(year); }
  }, [open, month, year]);

  useEffect(() => {
    if (!open) { setDayMap({}); setMultiSelected(new Set()); setErasing(false); }
  }, [open]);

  const navMonth = useCallback((dir: number) => {
    setCalMonth((prevM) => {
      const next = dayjs(`${calYear}-${String(prevM).padStart(2, "0")}-01`).add(dir, "month");
      setCalYear(next.year());
      return next.month() + 1;
    });
  }, [calYear]);

  // Kunga bosilganda — HOZIRGI preset vaqtlari o'sha kunga nusxalanadi.
  // Shu sababli vaqtni o'zgartirib boshqa kunga bossangiz, u kun boshqa
  // vaqtni oladi → bir oyda har xil grafiklar bo'lishi mumkin.
  // Bosish yoki sudrab bo'yash: tozalash rejimida kun o'chiriladi
  const handlePaint = useCallback((day: number) => {
    setDayMap((prev) => {
      if (erasing) {
        if (!prev[day]) return prev;
        const next = { ...prev };
        delete next[day];
        return next;
      }
      return { ...prev, [day]: { ...presets[activeShift] } };
    });
  }, [activeShift, presets, erasing]);

  // Tez to'ldirish (dizayn): Du–Ju kunduzgi, sutka K–Tu–Dam–Dam, bo'sh kunlarni to'ldirish
  const handleQuick = useCallback((kind: "weekdays" | "sutka" | "empty") => {
    const daysInMonth = dayjs(`${calYear}-${String(calMonth).padStart(2, "0")}-01`).daysInMonth();
    const dowOf = (d: number) => dayjs(`${calYear}-${String(calMonth).padStart(2, "0")}-${String(d).padStart(2, "0")}`).day();
    setErasing(false);
    setDayMap((prev) => {
      const next: Record<number, DayEntry> = kind === "empty" ? { ...prev } : {};
      for (let d = 1; d <= daysInMonth; d++) {
        const wk = dowOf(d) === 0 || dowOf(d) === 6;
        if (kind === "weekdays") next[d] = { ...presets[wk ? "off" : "day"] };
        else if (kind === "sutka") next[d] = { ...presets[(["day", "night", "off", "off"] as const)[(d - 1) % 4]] };
        // Bo'sh kunlar joriy preset vaqtlari bilan to'ldiriladi
        else if (!next[d]) next[d] = { ...presets[wk ? "off" : "day"] };
      }
      return next;
    });
  }, [calYear, calMonth, presets]);

  const updatePreset = useCallback((type: ShiftType, patch: Partial<ShiftPreset>) => {
    setPresets((prev) => ({ ...prev, [type]: { ...prev[type], ...patch } }));
  }, []);

  const resolveShift = async (
    preset: ShiftPreset,
    forEmployeeId?: string,
  ): Promise<string | undefined> => {
    if (!isWorkingType(preset.type)) return undefined;
    const shiftType = preset.type === "day" ? "DAYTIME" : "NIGHTTIME";
    // Mavjud smenni qayta ishlatamiz — har safar yangi ShiftTemplate yaratmaslik uchun
    const found = (existingShifts as any[]).find(
      (s) => s.type === shiftType
        && s.startTime?.slice(0, 5) === preset.startTime
        && s.endTime?.slice(0, 5)   === preset.endTime
    );
    if (found) return found.id;

    const ovn   = isOvernightFn(preset.startTime, preset.endTime);
    const gross = calcGross(preset.startTime, preset.endTime);

    // shiftsApi.resolve — server tomonda "topib-yaratish".
    // Bir xil nomli smen mavjud bo'lsa 409 bermaydi, mavjudini qaytaradi.
    const shift = await shiftsApi.resolve({
      // SUPER_ADMIN da kasalxona tanlanmagan bo'lsa, server kasalxonani
      // shu xodim orqali aniqlaydi (JWT dagi hospitalId null bo'ladi)
      employeeId:  forEmployeeId,
      name:        `${preset.type === "day" ? "Kunduzgi" : "Kechki"} ${preset.startTime}–${preset.endTime}`,
      type:        shiftType,
      startTime:   preset.startTime,
      endTime:     preset.endTime,
      durationH:   Math.round(gross / 60),
      isOvernight: ovn,
      graceMinutes: 15,
      ...(preset.lunchEnabled
        ? { lunchStart: preset.lunchStart, lunchEnd: preset.lunchEnd }
        : {}),
      lunchGraceMin: 10,
    }, apiParams);
    qc.invalidateQueries({ queryKey: ["shifts"] });
    return shift.id;
  };

  const handleSubmit = async () => {
    const empIds = mode === "single"
      ? singleEmpId ? [singleEmpId] : []
      : Array.from(multiSelected);

    if (empIds.length === 0) { toast.error(t("m.gm.needEmp")); return; }
    if (Object.keys(dayMap).length === 0) { toast.error(t("m.gm.needDay")); return; }

    setSubmitting(true);
    try {
      // ⚠️ Cache endi smen TURI bo'yicha emas, aniq VAQT bo'yicha kalitlanadi.
      // Ilgari `Map<ShiftType, id>` edi — shuning uchun bir oydagi barcha
      // kunduzgi kunlar majburan bitta vaqtni olardi.
      const cache   = new Map<string, string | undefined>();
      const entries: Array<{
        date: string;
        status: string;
        shiftId?: string;
        note?: string | null;
      }> = [];

      for (const [dayStr, entry] of Object.entries(dayMap)) {
        const day     = Number(dayStr);
        const dateStr = `${calYear}-${String(calMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

        if (!isWorkingType(entry.type)) {
          const statusByType: Record<
            Exclude<ShiftType, "day" | "night">,
            { status: string; note?: string | null }
          > = {
            off:       { status: "DAY_OFF", note: null },
            vacation:  { status: "VACATION", note: "Mehnat ta’tili" },
            sick:      { status: "SICK", note: "Kasallik" },
            maternity: { status: "MATERNITY_LEAVE", note: "Tug‘ruq ta’tili" },
            unpaid:    { status: "OTHER_ABSENCE", note: "Haqsiz ta’til" },
            other:     { status: "OTHER_ABSENCE", note: "Boshqa yo‘qlik" },
          };
          entries.push({ date: dateStr, ...statusByType[entry.type] });
          continue;
        }

        const key = presetKey(entry);
        if (!cache.has(key)) {
          // Har xil vaqt uchun alohida ShiftTemplate topiladi yoki yaratiladi
          cache.set(key, await resolveShift(entry, empIds[0]));
        }
        entries.push({
          date: dateStr,
          status: "WORKING",
          shiftId: cache.get(key),
          note: null,
        });
      }

      // ⚡ Barcha xodimlar uchun BITTA so'rov.
      // Ilgari har bir xodimga alohida HTTP so'rov ketardi (100 xodim = 100 so'rov).
      const res = await schedulesApi.bulkManual({ employeeIds: empIds, entries });
      const total = (res?.created ?? 0) + (res?.updated ?? 0);
      // Grid ("staff-schedule-paginated") va statistika kartochkalari
      qc.invalidateQueries({ queryKey: ["staff-schedule-paginated"] });
      qc.invalidateQueries({ queryKey: ["schedule-statistics"] });
      onMonthChange?.(calMonth, calYear);
      toast.success(
        empIds.length > 1
          ? t("m.gm.doneMany", { n: empIds.length })
          : t("m.gm.doneOne", { n: total })
      );
      onClose();
    } catch (e: any) {
      toast.error(e?.response?.data?.message || t("m.err"));
    } finally {
      setSubmitting(false);
    }
  };

  const toggleMulti = useCallback((id: string) => {
    setMultiSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  const toggleAllMulti = useCallback((ids: string[]) => {
    setMultiSelected((prev) => {
      const allSel = ids.every((id) => prev.has(id));
      const next   = new Set(prev);
      ids.forEach((id) => allSel ? next.delete(id) : next.add(id));
      return next;
    });
  }, []);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center sheet-safe justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-[rgba(23,32,40,.45)] backdrop-blur-[6px] dark:bg-[rgba(4,7,12,.7)]" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-labelledby="gen-title" className="relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[24px] border border-[var(--border)] bg-[var(--bg-card)] shadow-dialog sm:max-w-[720px] sm:rounded-[24px]">

        {/* Header */}
        <div className="flex flex-shrink-0 items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <div>
            <h2 id="gen-title" className="text-lg font-semibold">{t("m.gm.title")}</h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {monthYear(calMonth, calYear)}
              {mode === "single" && singleEmpId && (
                <> · {employees.find((e) => e.id === singleEmpId)?.fullName}</>
              )}
              {mode === "multi" && multiSelected.size > 0 && (
                <> · <span className="text-[var(--brand-strong)]">{t("m.gm.nEmp", { n: multiSelected.size })}</span></>
              )}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label={t("common.close")} className="grid h-9 w-9 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]"><X className="h-4 w-4" /></button>
        </div>

        <div className="flex-1 space-y-[18px] overflow-y-auto p-5">

          {/* Mode tabs */}
          <div className="flex gap-1 rounded-[12px] bg-[var(--bg-soft)] p-1" role="tablist" aria-label={t("m.gm.mode")}>
            {([
              { v: "single", l: t("m.gm.single"), icon: User },
              { v: "multi",  l: t("m.gm.multi"),  icon: Users },
            ] as const).map(({ v, l, icon: Icon }) => (
              <button
                key={v}
                type="button"
                onClick={() => setMode(v)}
                className={cn(
                  "flex flex-1 items-center justify-center gap-1.5 rounded-[9px] py-2 text-[13px] font-semibold transition-colors",
                  mode === v
                    ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                )}
              >
                <Icon className="w-3.5 h-3.5" /> {l}
              </button>
            ))}
          </div>

          {/* Single employee */}
          {mode === "single" && (
            <div>
              <label className="mb-2 block text-[11.5px] font-semibold uppercase tracking-[.04em] text-[var(--text-muted)]">
                {t("m.gm.pickEmp")}
              </label>
              <select
                value={singleEmpId}
                onChange={(e) => setSingleEmpId(e.target.value)}
                className="input-field"
              >
                <option value="">{t("m.gm.pick")}</option>
                {employees.map((e: any) => (
                  <option key={e.id} value={e.id}>{e.fullName}</option>
                ))}
              </select>
            </div>
          )}

          {/* Multi employee */}
          {mode === "multi" && (
            <div>
              <label className="mb-2 block text-[11.5px] font-semibold uppercase tracking-[.04em] text-[var(--text-muted)]">
                {t("m.gm.pickEmps")}
              </label>
              <EmployeeSelect
                employees={employees}
                departments={departments}
                selected={multiSelected}
                onToggle={toggleMulti}
                onToggleAll={toggleAllMulti}
              />
            </div>
          )}


          {/* Month nav */}
          <div className="flex items-center justify-between">
            <label className="text-[11.5px] font-semibold uppercase tracking-[.04em] text-[var(--text-muted)]">
              {t("m.gm.pickMonth")}
            </label>
            <div className="flex items-center gap-1 rounded-[12px] border border-[var(--border-hover)] bg-[var(--bg-card)] p-1">
              <button type="button" onClick={() => navMonth(-1)} aria-label={t("common.prevMonth")} className="grid h-8 w-8 place-items-center rounded-[9px] hover:bg-[var(--bg-soft)]">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm font-semibold text-[var(--text-primary)] min-w-28 text-center">
                {monthYear(calMonth, calYear)}
              </span>
              <button type="button" onClick={() => navMonth(1)} aria-label={t("common.nextMonth")} className="grid h-8 w-8 place-items-center rounded-[9px] hover:bg-[var(--bg-soft)]">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>


          {/* Shift presets */}
          <div>
            <label className="mb-2 block text-[11.5px] font-semibold uppercase tracking-[.04em] text-[var(--text-muted)]">
              {t("m.gm.pickShift")}
            </label>
            <div className="flex flex-col gap-2" role="radiogroup" aria-label={t("m.gm.shiftType")}>
              {(["day", "night", "off"] as ShiftType[]).map((type) => (
                <ShiftCard
                  key={type}
                  preset={presets[type]}
                  active={activeShift === type}
                  onSelect={() => { setActiveShift(type); setErasing(false); }}
                  onChange={(patch) => updatePreset(type, patch)}
                />
              ))}
            </div>
            <p className="mb-2 mt-4 text-[11.5px] font-semibold uppercase tracking-[.04em] text-[var(--text-muted)]">
              {t("m.gm.absences")}
            </p>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2">
              {ABSENCE_TYPES.map((type) => {
                const meta = ENTRY_META[type];
                const Icon = type === "vacation" ? Palmtree
                  : type === "sick" ? HeartPulse
                    : type === "maternity" ? Baby
                      : type === "unpaid" ? WalletCards
                        : CircleEllipsis;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => { setActiveShift(type); setErasing(false); }}
                    aria-pressed={activeShift === type}
                    className={cn(
                      "flex min-h-[52px] items-center gap-2 rounded-[14px] border-[1.5px] px-3 py-2 text-left text-[12.5px] font-semibold transition-colors",
                      activeShift === type
                        ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-strong)]"
                        : "border-[var(--border-hover)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-soft)]",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden />
                    <span className="leading-tight">{meta.label}</span>
                  </button>
                );
              })}
            </div>
          </div>


          {/* Calendar */}
          <ActiveShiftBar activeShift={activeShift} presets={presets} erasing={erasing} />

          <ScheduleCalendar
            year={calYear}
            month={calMonth}
            dayMap={dayMap}
            onPaint={handlePaint}
            onQuick={handleQuick}
            erasing={erasing}
            onToggleErase={() => setErasing((v) => !v)}
          />

        </div>

        {/* Footer */}
        <div className="flex flex-shrink-0 justify-end gap-2 border-t border-[var(--border)] px-5 py-3.5">
          <button type="button" onClick={onClose} className="btn-secondary">{t("m.cancel")}</button>
          <button type="button" onClick={handleSubmit} disabled={submitting} className="btn-primary">
            <Zap className="h-4 w-4" aria-hidden />
            {t(submitting ? "m.saving" : "m.gm.save")}
          </button>
        </div>
      </div>
    </div>
  );
}
