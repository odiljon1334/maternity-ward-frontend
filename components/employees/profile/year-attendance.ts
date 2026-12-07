import { useQueries } from "@tanstack/react-query";
import { attendanceApi } from "@/lib/api";

/** Davomat yozuvi (profil sahifasidagi AttendanceRecord bilan mos, kerakli maydonlar) */
export interface DayRecord {
  id: string;
  workDate?: string;
  date?: string;
  status: string;
  checkIn?: string | null;
  checkOut?: string | null;
  lateMinutes?: number;
  netWorkMin?: number;
}

export const OY = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"];
export const dayKey = (r: { workDate?: string; date?: string }) => (r.workDate ?? r.date ?? "").slice(0, 10);
export const hhmm = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
const toRecords = (raw: unknown): DayRecord[] =>
  Array.isArray(raw) ? (raw as DayRecord[]) : ((raw as { records?: DayRecord[] } | undefined)?.records ?? []);

/** Oylik davomat so'rovi — profilning boshqa joylari bilan bir xil kesh kaliti */
export const monthQuery = (employeeId: string, month: number, year: number) => ({
  queryKey: ["attendance-employee", employeeId, month, year],
  queryFn: () => attendanceApi.employee(employeeId, { month, year }),
  staleTime: 5 * 60 * 1000,
});

/**
 * Bir necha oyning davomatini birlashtiradi (yillik kalendar, haftalik ko'rinish).
 * shortcut: yil uchun 12 ta oylik so'rov — backend'da yillik endpoint bo'lsa, o'shanga o'tish kerak.
 */
export function useMonthsAttendance(employeeId: string, months: { month: number; year: number }[]) {
  const results = useQueries({ queries: months.map((m) => monthQuery(employeeId, m.month, m.year)) });
  const records = results.flatMap((r) => toRecords(r.data));
  return { records, isLoading: results.some((r) => r.isLoading) };
}

export function yearMonths(year: number) {
  const now = new Date();
  const last = year < now.getFullYear() ? 12 : year === now.getFullYear() ? now.getMonth() + 1 : 0;
  return Array.from({ length: last }, (_, i) => ({ month: i + 1, year }));
}

// Kalendar toifalari (dizayn legendasi bo'yicha)
export type Cat = "P" | "L" | "A" | "V" | "S" | "H" | "O" | "F";
export const CAT_OF: Record<string, Cat> = {
  PRESENT: "P", EARLY_LEAVE: "P", INCOMPLETE: "P",
  LATE: "L", LATE_EARLY: "L",
  ABSENT: "A",
  VACATION: "V", MATERNITY_LEAVE: "V", TRAINING: "V", OTHER_ABSENCE: "V",
  SICK: "S",
  HOLIDAY: "H",
  DAY_OFF: "O",
  PLANNED: "F",
};
export const CAT_META: Record<Exclude<Cat, "F">, { label: string; cls: string }> = {
  P: { label: "Keldi", cls: "bg-[var(--success)]" },
  L: { label: "Kech keldi", cls: "bg-[var(--warning)]" },
  A: { label: "Kelmadi", cls: "bg-[var(--danger)]" },
  V: { label: "Ta'til", cls: "bg-[var(--cal-vacation)]" },
  S: { label: "Kasallik", cls: "bg-[var(--cal-sick)]" },
  H: { label: "Bayram", cls: "bg-[var(--cal-holiday)]" },
  O: { label: "Dam olish", cls: "bg-[var(--bg-soft)]" },
};

const LEAVE_LABEL: Record<string, string> = {
  VACATION: "Mehnat ta'tili", SICK: "Kasallik varaqasi", MATERNITY_LEAVE: "Tug'ruq ta'tili",
  TRAINING: "Malaka oshirish", OTHER_ABSENCE: "Boshqa yo'qlik",
};

/**
 * Davomatdagi ta'til/kasallik kunlarini davrlarga yig'adi.
 * Orada 2 kungacha dam olish/yozuvsiz kun bo'lsa ham bitta davr hisoblanadi.
 * shortcut: faqat tasdiqlangan (davomatga yozilgan) ta'tillar — kutilayotgan so'rovlar
 * uchun backend'da leave ro'yxatiga employeeId filtri kerak.
 */
export function leavePeriods(records: DayRecord[]) {
  const days = records
    .filter((r) => LEAVE_LABEL[r.status])
    .map((r) => ({ key: dayKey(r), status: r.status }))
    .sort((a, b) => a.key.localeCompare(b.key));
  const out: { status: string; label: string; start: string; end: string; days: number }[] = [];
  for (const d of days) {
    const last = out[out.length - 1];
    const gap = last ? (Date.parse(d.key) - Date.parse(last.end)) / 864e5 : 99;
    if (last && last.status === d.status && gap <= 3) {
      last.end = d.key;
      last.days += 1;
    } else out.push({ status: d.status, label: LEAVE_LABEL[d.status], start: d.key, end: d.key, days: 1 });
  }
  return out.reverse();
}

const DWN = ["Yakshanba", "Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba"];

/** Yillik davomatni CSV (Excel ochadi) qilib yuklab beradi — dizayndagi format */
export function downloadYearCsv(name: string, year: number, records: DayRecord[], labelOf: (s: string) => string) {
  const rows = [["Sana", "Hafta kuni", "Holat", "Keldi", "Ketdi", "Ish vaqti", "Kechikish (daq)"]];
  const sorted = [...records].filter((r) => dayKey(r).startsWith(String(year))).sort((a, b) => dayKey(a).localeCompare(dayKey(b)));
  for (const r of sorted) {
    const k = dayKey(r);
    const d = new Date(`${k}T00:00:00`);
    const w = r.netWorkMin ?? 0;
    rows.push([
      `${k.slice(8, 10)}.${k.slice(5, 7)}.${k.slice(0, 4)}`, DWN[d.getDay()], labelOf(r.status),
      hhmm(r.checkIn), hhmm(r.checkOut), w ? `${Math.floor(w / 60)}:${String(w % 60).padStart(2, "0")}` : "", String(r.lateMinutes ?? 0),
    ]);
  }
  // BOM + ";" — Excel kirill/lotin harflarini va ustunlarni to'g'ri ochadi
  const csv = "﻿" + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = `${name} — davomat ${year}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
