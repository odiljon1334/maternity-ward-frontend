"use client";
import { getLocale, t, useT, type PlainKey } from "@/lib/i18n";

import { useEffect, useState } from "react";
import {
  Sun, Moon, CloudSun, Cloud, CloudFog, CloudDrizzle, CloudRain, CloudSnow, CloudLightning,
  Droplets, Wind, Umbrella, TriangleAlert, Snowflake, ThermometerSun,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Ob-havo kartasi (dizayn: Boshqaruv Paneli v3). Kalitsiz ochiq API'lar:
 * open-meteo (ob-havo) va bigdatacloud (shahar nomi).
 * shortcut: joylashuv brauzer geolokatsiyasidan, ruxsat bo'lmasa Toshkent —
 * backend profilga muassasaning gpsLat/gpsLng'ini qo'shsa, o'shani ishlatish kerak.
 */
const FALLBACK = { lat: 41.3111, lon: 69.2797, city: "" };
const REFRESH_MS = 10 * 60 * 1000;

type Icon = React.ElementType;
const wmo = (c: number): [string, Icon] =>
  c === 0 ? [t("m.wx.clear"), Sun]
  : c <= 2 ? [t("m.wx.partly"), CloudSun]
  : c === 3 ? [t("m.wx.cloudy"), Cloud]
  : c <= 48 ? [t("m.wx.fog"), CloudFog]
  : c <= 57 ? [t("m.wx.drizzle"), CloudDrizzle]
  : c <= 67 || (c >= 80 && c <= 82) ? [t("m.wx.rain"), CloudRain]
  : c <= 77 || c === 85 || c === 86 ? [t("m.wx.snow"), CloudSnow]
  : [t("m.wx.storm"), CloudLightning];
const iconFor = (code: number, isDay: number) => (isDay || code > 2 ? wmo(code)[1] : Moon);

interface Wx {
  city: string;
  temp: number; feels: number; humidity: number; wind: number; code: number; isDay: number;
  precipProb: number;
  hours: { label: string; code: number; isDay: number; temp: number }[];
  alert: null | { icon: Icon; text: PlainKey };
}

async function load(lat: number, lon: number, city: string): Promise<Wx> {
  const geo = fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=${getLocale() === "ru" ? "ru" : "uz"}`)
    .then((r) => r.json()).then((r) => r.city || r.locality || r.principalSubdivision || city || t("m.wx.tashkent")).catch(() => city || t("m.wx.tashkent"));
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day&hourly=temperature_2m,weather_code,precipitation_probability,is_day&forecast_days=2&timezone=auto`;
  const w = await fetch(u).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); });
  const c = w.current, h = w.hourly;
  const start = Math.max(0, h.time.findIndex((tx: string) => tx >= c.time.slice(0, 13)));
  const idx = Array.from({ length: 6 }, (_, k) => start + k * 2).filter((i) => i < h.time.length);
  const rainSoon = idx.slice(0, 4).some((i) => h.precipitation_probability[i] >= 50);
  const alert = rainSoon ? { icon: TriangleAlert, text: "m.wx.rainSoon" as PlainKey }
    : c.temperature_2m <= -5 ? { icon: Snowflake, text: "m.wx.cold" as PlainKey }
    : c.temperature_2m >= 38 ? { icon: ThermometerSun, text: "m.wx.heat" as PlainKey } : null;
  return {
    city: await geo,
    temp: Math.round(c.temperature_2m), feels: Math.round(c.apparent_temperature),
    humidity: c.relative_humidity_2m, wind: Math.round(c.wind_speed_10m), code: c.weather_code, isDay: c.is_day,
    precipProb: h.precipitation_probability[idx[0]] ?? 0,
    hours: idx.map((i, k) => ({ label: k ? h.time[i].slice(11, 16) : "", code: h.weather_code[i], isDay: h.is_day[i], temp: Math.round(h.temperature_2m[i]) })),
    alert,
  };
}

export type WxChip = { temp: number; city: string; icon: React.ElementType };

export function WeatherCard({ onData }: { onData?: (d: WxChip) => void } = {}) {
  useT();
  const [wx, setWx] = useState<Wx | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    let pos = FALLBACK;
    const run = () => load(pos.lat, pos.lon, pos.city).then((d) => { if (alive) { setWx(d); setFailed(false); onData?.({ temp: d.temp, city: d.city, icon: iconFor(d.code, d.isDay) }); } }).catch(() => alive && setFailed(true));
    const start = () => { run(); };
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (p) => { pos = { lat: p.coords.latitude, lon: p.coords.longitude, city: FALLBACK.city }; start(); },
        start,
        { timeout: 7000, maximumAge: 600_000 },
      );
    } else start();
    const tx = setInterval(run, REFRESH_MS);
    return () => { alive = false; clearInterval(tx); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const MainIcon = wx ? iconFor(wx.code, wx.isDay) : CloudSun;
  const glow = !wx ? "var(--warning-soft)" : wx.code >= 51 ? "var(--brand-soft)" : wx.code >= 3 ? "var(--bg-soft)" : "var(--warning-soft)";
  const skel = "animate-pulse rounded-lg bg-[var(--bg-soft)] text-transparent";

  return (
    <section className="card relative flex flex-wrap items-center gap-x-7 gap-y-3.5 overflow-hidden px-5 py-3.5" aria-label={t("m.q20.1")}>
      <span aria-hidden className="pointer-events-none absolute -left-[50px] -top-[60px] h-40 w-40 rounded-full transition-[background] duration-500" style={{ background: `radial-gradient(circle, ${glow}, transparent 70%)` }} />
      <div className="relative flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-[14px] bg-[var(--bg-soft)]"><MainIcon className="h-6 w-6" aria-hidden /></span>
        <div>
          <div className="text-[28px] font-semibold leading-none tracking-tight tabular-nums">
            <span className={cn(!wx && !failed && skel)}>{wx ? wx.temp : "--"}</span>°
          </div>
          <div className="mt-[3px] text-[12.5px] text-[var(--text-muted)]">
            {failed && !wx ? t("m.wx.failed") : (
              <><b className="font-semibold text-[var(--text-primary)]">{wx?.city ?? t("m.wx.locating")}</b>{wx && <> · {wmo(wx.code)[0]} · {t("m.wx.feels", { t: wx.feels })}</>}</>
            )}
          </div>
        </div>
      </div>
      <div className="flex gap-[18px] text-[13px]">
        {[
          { Icon: Droplets, v: wx ? `${wx.humidity}%` : "—", l: t("m.wx.humidity") },
          { Icon: Wind, v: wx ? `${wx.wind} ${t("m.wx.kmh")}` : "—", l: t("m.wx.wind") },
          { Icon: Umbrella, v: wx ? `${wx.precipProb}%` : "—", l: t("m.wx.precip") },
        ].map(({ Icon, v, l }) => (
          <div key={l} className="flex items-center gap-1.5" title={l}>
            <Icon className="h-[15px] w-[15px] text-[var(--text-muted)]" aria-hidden />
            <b className="font-semibold tabular-nums">{v}</b>
          </div>
        ))}
      </div>
      {wx?.alert && (
        <div className="inline-flex items-center gap-[7px] rounded-full bg-[var(--warning-soft)] px-[11px] py-1.5 text-xs font-medium text-[var(--warning-strong)]">
          <wx.alert.icon className="h-3.5 w-3.5" aria-hidden />{t(wx.alert.text)}
        </div>
      )}
      {wx && (
        <div className="ml-auto flex gap-0.5 overflow-x-auto text-[11px] text-[var(--text-muted)]">
          {wx.hours.map((h, k) => {
            const HIcon = iconFor(h.code, h.isDay);
            return (
              <div key={k} className={cn("flex flex-col items-center gap-[3px] rounded-[10px] px-2 py-[5px]", k === 0 && "bg-[var(--brand-soft)] text-[var(--brand-strong)]")}>
                <span>{h.label || t("m.wx.now")}</span>
                <HIcon className="h-3.5 w-3.5" aria-hidden />
                <b className="text-xs font-semibold text-[var(--text-primary)]">{h.temp}°</b>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
