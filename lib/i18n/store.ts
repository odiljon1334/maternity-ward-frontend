import { DEFAULT_LOCALE, isLocale, matchDeviceLocale, type Locale } from "./locales";
import { ru } from "./messages/ru";
import { uz } from "./messages/uz";
import { uzCyrl } from "./messages/uz-cyrl";
import { webRu } from "./messages/web.ru";
import { mgrRu } from "./messages/mgr.ru";
import { mgrUz } from "./messages/mgr.uz";
import { webUz } from "./messages/web.uz";
import { toCyrillic } from "./translit";

/**
 * Veb (PWA) tarjima do'koni — mobil ilova (staffplus-mobile/src/i18n) bilan bir xil API.
 * Katalog = mobil ilova katalogi + veb qo'shimchasi (`w.*`). Veb qo'shimchaning
 * kirill varianti lotinchadan avtomatik o'giriladi (mobilda generatsiya skripti bor).
 */
const PREF_KEY = "sp.lang";
const cyrl = <T extends Record<string, string>>(o: T) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, toCyrillic(v)])) as Record<keyof T, string>;
export type Catalog = Record<keyof typeof uz | keyof typeof webUz | keyof typeof mgrUz, string>;
const CATALOGS: Record<Locale, Catalog> = {
  uz: { ...uz, ...webUz, ...mgrUz },
  "uz-Cyrl": { ...uzCyrl, ...cyrl(webUz), ...cyrl(mgrUz) },
  ru: { ...ru, ...webRu, ...mgrRu },
};

let current: Locale = DEFAULT_LOCALE;
let catalog: Catalog = CATALOGS[DEFAULT_LOCALE];
const listeners = new Set<() => void>();

export const getLocale = (): Locale => current;
export const getCatalog = (): Catalog => catalog;
export function subscribe(fn: () => void): () => void { listeners.add(fn); return () => { listeners.delete(fn); }; }

// Qulf: /panel kabi bo'limlar vaqtincha bitta tilda ko'rinadi (tanlangan til saqlanib qoladi)
let locked: Locale | null = null;
let pending: Locale | null = null;

function apply(locale: Locale): void {
  if (locked && locale !== locked) { pending = locale; return; }
  if (locale === current) return;
  current = locale;
  catalog = CATALOGS[locale];
  if (typeof document !== "undefined") document.documentElement.lang = locale;
  listeners.forEach((fn) => fn());
}

/** Tilni almashtiradi va brauzerda saqlaydi */
export function setLocale(locale: Locale): void {
  apply(locale);
  try { localStorage.setItem(PREF_KEY, locale); } catch { /* xususiy rejim */ }
}

/** Tilni vaqtincha qulflaydi (saqlamaydi). Qaytgan funksiya qulfni olib, avvalgi/kutilgan tilni tiklaydi. */
export function lockLocale(locale: Locale): () => void {
  const prev = current;
  locked = null;
  apply(locale);
  locked = locale;
  return () => {
    locked = null;
    const next = pending ?? prev;
    pending = null;
    apply(next);
  };
}

export function hasSavedLocale(): boolean {
  try { return isLocale(localStorage.getItem(PREF_KEY)); } catch { return false; }
}

/** Saqlangan til, bo'lmasa brauzer tili (birinchi chizishdan keyin chaqiriladi — SSR bilan mos) */
export function initI18n(): void {
  try {
    const saved = localStorage.getItem(PREF_KEY);
    if (isLocale(saved)) return apply(saved);
    apply(matchDeviceLocale(navigator.languages?.length ? navigator.languages : [navigator.language]));
  } catch { /* zaxira — uz */ }
}
