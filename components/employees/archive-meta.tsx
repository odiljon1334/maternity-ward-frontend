"use client";
import dayjs from "dayjs";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { t, type PlainKey } from "@/lib/i18n";
import { photoThumbUrl } from "@/lib/api";
import { cn, getAvatarColor, getInitials } from "@/lib/utils";

/** Ketish sabablari — dizayndagi tartib va rang (R-* klasslari) */
export const REASONS = ["RESIGNED", "FIRED", "RETIRED", "TRANSFERRED", "OTHER"] as const;
export type Reason = (typeof REASONS)[number];

const REASON_KEY: Record<Reason, PlainKey> = {
  RESIGNED: "m.arx.rResigned",
  FIRED: "m.arx.rFired",
  RETIRED: "m.arx.rRetired",
  TRANSFERRED: "m.arx.rTransferred",
  OTHER: "m.arx.rOther",
};
/** To'liq yozuv (arxiv fayli sarlavhasida) */
const REASON_LONG: Record<Reason, PlainKey> = {
  RESIGNED: "m.ar.resigned",
  FIRED: "m.ar.fired",
  RETIRED: "m.ar.retired",
  TRANSFERRED: "m.ar.transferred",
  OTHER: "m.arx.rOther",
};
export const REASON_COLOR: Record<Reason, string> = {
  RESIGNED: "oklch(62% .1 230)",
  FIRED: "oklch(60% .14 25)",
  RETIRED: "oklch(58% .11 300)",
  TRANSFERRED: "oklch(72% .12 75)",
  OTHER: "oklch(65% .02 245)",
};

export const reasonOf = (r?: string | null): Reason => ((REASONS as readonly string[]).includes(r ?? "") ? (r as Reason) : "OTHER");
export const reasonLabel = (r?: string | null, long = false) => t((long ? REASON_LONG : REASON_KEY)[reasonOf(r)]);

/** Ishlagan muddati: to'liq oylar (dayjs diff), oy bo'lmasa kunlar */
export function calcDuration(hiredAt?: string | null, firedAt?: string | null): string {
  if (!hiredAt || !firedAt) return "—";
  const start = dayjs(hiredAt), end = dayjs(firedAt);
  const months = end.diff(start, "month"), years = Math.floor(months / 12), rem = months % 12;
  if (years > 0 && rem > 0) return t("m.ar.ym", { y: years, m: rem });
  if (years > 0) return t("m.ar.y", { y: years });
  if (months > 0) return t("m.ar.m", { m: months });
  return t("m.ar.d", { d: end.diff(start, "day") });
}

export const fmtDate = (d?: string | null) => (d ? dayjs(d).format("DD.MM.YYYY") : "—");

/** Sabab belgisi (dizayndagi .arx-rp) */
export function ReasonPill({ reason, long }: { reason?: string | null; long?: boolean }) {
  const c = REASON_COLOR[reasonOf(reason)];
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold"
      style={{ background: `color-mix(in oklch, ${c} 14%, transparent)`, color: `color-mix(in oklch, ${c} 75%, var(--text-primary))` }}
    >
      <i className="h-1.5 w-1.5 rounded-full" style={{ background: c }} />
      {reasonLabel(reason, long)}
    </span>
  );
}

/** Arxiv avatari — rangi xiralashtirilgan (dizayndagi saturate(.35)) */
export function ArchiveAvatar({ emp, size = 36 }: { emp: any; size?: number }) {
  const src = photoThumbUrl(emp?.photoUrl);
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className="flex-shrink-0 rounded-full object-cover saturate-[.35]" style={{ width: size, height: size }} />
  ) : (
    <span
      className={cn("grid flex-shrink-0 place-items-center rounded-full font-semibold text-white saturate-[.35]", getAvatarColor(emp?.fullName))}
      style={{ width: size, height: size, fontSize: size * 0.36 }}
      aria-hidden
    >
      {getInitials(emp?.fullName)}
    </span>
  );
}
