"use client";
import { useSyncExternalStore, type ReactNode } from "react";
import { pluralForm } from "./plural";
import { getCatalog, getLocale, subscribe } from "./store";
import type { uz } from "./messages/uz";
import type { webUz } from "./messages/web.uz";
import type { mgrUz } from "./messages/mgr.uz";

export { DEFAULT_LOCALE, LOCALE_OPTIONS, LOCALES, isLocale, type Locale } from "./locales";
export { getLocale, hasSavedLocale, initI18n, lockLocale, setLocale } from "./store";

type Messages = typeof uz & typeof webUz & typeof mgrUz;
export type MsgKey = keyof Messages;
type Vars<S extends string> = S extends `${string}{${infer K}}${infer Rest}` ? K | Vars<Rest> : never;
type Args<K extends MsgKey> = [Vars<Messages[K]>] extends [never] ? [] : [vars: Record<Vars<Messages[K]>, string | number | null | undefined>];
/** `{param}` siz kalitlar — ish vaqtida hisoblanadigan kalitlar uchun */
export type PlainKey = { [K in MsgKey]: [Vars<Messages[K]>] extends [never] ? K : never }[MsgKey];

const fill = (s: string, v?: Record<string, string | number | null | undefined>) => (v ? s.replace(/\{([A-Za-z0-9_]+)\}/g, (w, n: string) => (v[n] == null ? w : String(v[n]))) : s);

/** Matn joriy tilda (komponentlarda `useT()`) */
export function t<K extends MsgKey>(key: K, ...args: Args<K>): string {
  return fill(getCatalog()[key] ?? String(key), args[0] as Record<string, string | number | null | undefined> | undefined);
}

type PluralBase = { [K in MsgKey]: K extends `${infer B}.one` ? B : never }[MsgKey];
/** Sonli matn: `tn('unit.days', 5)` → "5 kun" / "5 дней" */
export function tn<B extends PluralBase>(base: B, count: number, vars?: Record<string, string | number>): string {
  const c = getCatalog() as Record<string, string>;
  return fill(c[`${base}.${pluralForm(getLocale(), count)}`] ?? c[`${base}.many`], { n: count, ...vars });
}

export function useLocale() { return useSyncExternalStore(subscribe, getLocale, () => "uz" as const); }
/** Til almashganda komponent qayta chiziladi */
export function useT(): typeof t { useLocale(); return t; }
export function useTn(): typeof tn { useLocale(); return tn; }

/** Matndagi `[[…]]` qismlarini ajratib ko'rsatish: `rich(t("k", {n}), (s) => <b>{s}</b>)` */
export function rich(text: string, wrap: (part: string, i: number) => ReactNode): ReactNode[] {
  return text.split(/\[\[(.+?)\]\]/).map((part, i) => (i % 2 ? wrap(part, i) : part));
}
