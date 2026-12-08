import type { Dayjs } from "dayjs";
import { getLocale, t, type PlainKey } from "./index";

/** Formatlash yordamchilari — mobil ilovadagi `fmt.*` kalitlari asosida */
export const monthName = (m: number) => t(`month.nom.${m}` as PlainKey);
export const monthIn = (m: number) => t(`month.in.${m}` as PlainKey);
export const weekday = (d: number) => t(`weekday.${d}` as PlainKey);
export const weekdayShort = (d: number) => t(`weekdayShort.${d}` as PlainKey);
/** "8-dekabr" / "8 декабря" */
export const dayMonth = (d: Dayjs) => t("fmt.dayMonth", { day: d.date(), month: monthIn(d.month() + 1) });
/** "8-dekabr, dushanba" */
export const dateWeekday = (d: Dayjs) => t("fmt.dateWeekday", { day: d.date(), month: monthIn(d.month() + 1), weekday: weekday(d.day()).toLowerCase() });
/** "Dekabr 2026" */
export const monthYear = (m: number, y: number) => t("fmt.monthYear", { month: monthName(m), year: y });
/** Daqiqa → "1 soat 15 daq" */
export function dur(min: number): string {
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  return h && m ? t("fmt.hourMin", { h, m }) : h ? t("fmt.hourOnly", { h }) : t("fmt.minOnly", { m });
}

/** Intl/toLocale* uchun joriy til kodi */
export const intlLocale = (): string => ({ ru: "ru-RU", "uz-Cyrl": "uz-Cyrl-UZ" } as Record<string, string>)[getLocale()] ?? "uz-UZ";
