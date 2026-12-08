/* eslint-disable @next/next/no-img-element */
"use client";
import { t, useT } from "@/lib/i18n";
import { intlLocale } from "@/lib/i18n/format";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { io } from "socket.io-client";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Search, SearchX } from "lucide-react";
import { Topbar } from "@/components/layout/Topbar";
import { API_ORIGIN, photoThumbUrl, workSitesApi } from "@/lib/api";
import { buildLiveMapMarkerLayout, getLiveTrackingStatus, type LiveTrackingStatus } from "@/lib/live-map-layout";
import { cn, getAvatarColor, getInitials, isSuperLike } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import type { LiveMapFocus, LiveMapPoint, LiveMapSite } from "@/components/live-map/YandexLiveMap";

const YandexLiveMap = dynamic(() => import("@/components/live-map/YandexLiveMap"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-[var(--text-muted)]">{t("m.g4.1")}</div>,
});

export interface EmployeeMarker {
  userId: string;
  name: string;
  photo: string | null;
  positionName?: string | null;
  departmentName?: string | null;
  hospitalName?: string | null;
  latitude: number;
  longitude: number;
  accuracy: number;
  distance: number | null;
  speed: number | null;
  battery: number | null;
  createdAt: string;
  checkIn: string | null;
  checkOut: string | null;
  attendanceStatus: string | null;
  isOutside?: boolean;
  isStale?: boolean;
  trackingStatus?: LiveTrackingStatus;
  staleAfterMinutes?: number;
}

type St = "in" | "out" | "off";
const ST: Record<LiveTrackingStatus, St> = { ONLINE: "in", OUTSIDE: "out", SIGNAL_LOST: "off" };
const COL: Record<St, string> = { in: "var(--success)", out: "var(--warning)", off: "var(--text-muted)" };
const LBL: Record<St, string> = { get in() { return t("m.g4.2"); }, get out() { return t("m.g4.3"); }, get off() { return t("m.g4.4"); } };
const PILL: Record<St, string> = {
  in: "bg-[var(--success-soft)] text-[var(--success-strong)]",
  out: "bg-[var(--warning-soft)] text-[var(--warning-strong)]",
  off: "bg-[var(--bg-soft)] text-[var(--text-muted)]",
};
const ORDER: Record<St, number> = { out: 0, in: 1, off: 2 };

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ago = (tx: string, now: number) => {
  const m = Math.floor(Math.max(0, now - new Date(tx).getTime()) / 60000);
  return m < 1 ? "hozirgina" : m < 60 ? t("m.g4.5", { m }) : m < 1440 ? t("m.g4.6", { v1: Math.floor(m / 60) }) : t("m.g4.7", { v1: Math.floor(m / 1440) });
};
const hm = (v: string | null) => (v ? new Date(v).toLocaleTimeString(intlLocale(), { hour: "2-digit", minute: "2-digit" }) : "—");
const dist = (aLat: number, aLng: number, bLat: number, bLng: number) => {
  const r = Math.PI / 180, x = (bLng - aLng) * r * Math.cos(((aLat + bLat) / 2) * r), y = (bLat - aLat) * r;
  return Math.sqrt(x * x + y * y) * 6_371_000;
};

function avatarHtml(e: EmployeeMarker, size: number) {
  const src = e.photo ? photoThumbUrl(e.photo) : undefined;
  return src
    ? `<img src="${esc(src)}" alt="" class="h-full w-full rounded-full object-cover" style="width:${size}px;height:${size}px">`
    : `<span class="grid place-items-center rounded-full font-semibold text-white ${getAvatarColor(e.name)}" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.34)}px">${esc(getInitials(e.name))}</span>`;
}

export default function LiveMapPage() {
  useT();
  const { user, selectedHospital } = useAuthStore();
  const hospitalId = isSuperLike(user?.role) || user?.role === "MINISTRY" ? selectedHospital?.id : user?.hospitalId;
  const targetHospitalId = isSuperLike(user?.role) ? selectedHospital?.id : undefined;
  const [markers, setMarkers] = useState<Map<string, EmployeeMarker>>(new Map());
  const [connected, setConnected] = useState(false);
  const [updated, setUpdated] = useState<Date | null>(null);
  const [now, setNow] = useState(Date.now());
  const [sel, setSel] = useState<string | null>(null);
  const [focus, setFocus] = useState<LiveMapFocus>(null);
  const [q, setQ] = useState("");
  const [dep, setDep] = useState("");
  const [site, setSite] = useState("");
  const [f, setF] = useState<"all" | St>("all");

  useEffect(() => { const tx = setInterval(() => setNow(Date.now()), 10_000); return () => clearInterval(tx); }, []);

  // Socket: jonli yangilanishlar
  useEffect(() => {
    if (!API_ORIGIN) return;
    const socket = io(`${API_ORIGIN}/live-location`, { transports: ["polling", "websocket"], withCredentials: true });
    socket.on("connect", () => { setConnected(true); socket.emit("join:admin", {}); });
    socket.on("disconnect", () => setConnected(false));
    socket.on("connect_error", () => setConnected(false));
    socket.on("location:update", (d: EmployeeMarker) => {
      setMarkers((prev) => {
        if (d.isOutside && !prev.get(d.userId)?.isOutside) {
          toast.warning(t("m.g4.8", { name: d.name }), { description: d.distance != null ? t("m.g4.9", { distance: d.distance }) : undefined, duration: 8000 });
        }
        return new Map(prev).set(d.userId, d);
      });
      setUpdated(new Date());
    });
    socket.on("location:remove", ({ userId }: { userId: string }) => {
      setMarkers((prev) => { if (!prev.has(userId)) return prev; const n = new Map(prev); n.delete(userId); return n; });
      setSel((s) => (s === userId ? null : s));
    });
    return () => { socket.disconnect(); };
  }, []);

  // REST: boshlang'ich yuklash va har 30 soniyada sinxronlash
  useEffect(() => {
    if (!hospitalId) return;
    let cancelled = false;
    const load = async () => {
      try {
        const r = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/location/live?hospitalId=${hospitalId}`, { credentials: "include" });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const json = await r.json();
        if (cancelled || !Array.isArray(json.data)) return;
        setMarkers(new Map((json.data as EmployeeMarker[]).map((e) => [e.userId, e])));
        setUpdated(new Date());
      } catch (e) {
        console.error(t("m.g4.10"), e);
      }
    };
    load();
    const tx = setInterval(load, 30_000);
    return () => { cancelled = true; clearInterval(tx); };
  }, [hospitalId]);

  const sitesQ = useQuery({ queryKey: ["work-sites", targetHospitalId], queryFn: () => workSitesApi.list(targetHospitalId), enabled: !!hospitalId });
  const sites: LiveMapSite[] = useMemo(
    () => (sitesQ.data ?? []).filter((s) => s.isActive && s.gpsLat != null && s.gpsLng != null).map((s) => ({ id: s.id, name: s.name, coords: [s.gpsLat, s.gpsLng], radius: s.gpsRadius || 100 })),
    [sitesQ.data],
  );

  // Xodim + holat + eng yaqin ish joyi (ish joyi nomi payload'da yo'q — koordinatadan aniqlanadi)
  const W = useMemo(() => Array.from(markers.values()).map((e) => {
    const st = ST[getLiveTrackingStatus(e, now)];
    const near = sites.reduce<{ s: LiveMapSite; d: number } | null>((best, s) => {
      const d = dist(e.latitude, e.longitude, s.coords[0], s.coords[1]);
      return !best || d < best.d ? { s, d } : best;
    }, null);
    return { e, st, siteName: near?.s.name ?? e.hospitalName ?? "—" };
  }), [markers, now, sites]);

  const deps = useMemo(() => Array.from(new Set(W.map((w) => w.e.departmentName).filter(Boolean) as string[])).sort(), [W]);
  const base = useMemo(() => W.filter((w) => (!dep || w.e.departmentName === dep) && (!site || w.siteName === site)), [W, dep, site]);
  const cnt = (k: St) => base.filter((w) => w.st === k).length;
  const list = useMemo(() => base
    .filter((w) => (f === "all" || w.st === f) && (!q || w.e.name?.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => ORDER[a.st] - ORDER[b.st] || (a.e.name ?? "").localeCompare(b.e.name ?? "")), [base, f, q]);

  const points: LiveMapPoint[] = useMemo(() => {
    const lay = buildLiveMapMarkerLayout(list.map((w) => ({ userId: w.e.userId, latitude: w.e.latitude, longitude: w.e.longitude })));
    return list.map((w, i) => {
      const e = w.e;
      const bat = e.battery;
      const batCol = bat == null ? "var(--text-muted)" : bat <= 20 ? "var(--danger-strong)" : bat <= 50 ? "var(--warning-strong)" : "var(--success-strong)";
      const cell = (l: string, v: string, style = "") => `<div class="rounded-[10px] bg-[var(--bg-soft)] px-2 py-1.5"><span class="block text-[9.5px] font-bold uppercase tracking-[.05em] text-[var(--text-muted)]">${l}</span><b class="block truncate text-xs font-semibold" style="${style}">${v}</b></div>`;
      const warn = w.st === "out"
        ? `<div class="rounded-[10px] bg-[var(--warning-soft)] px-2.5 py-[7px] text-xs font-semibold text-[var(--warning-strong)]">Ish joyidan ${e.distance ?? "?"} m uzoqlikda${e.speed ? t("m.g4.11", { v1: Math.round(e.speed * 3.6) }) : ""}</div>`
        : w.st === "off" ? `<div class="rounded-[10px] bg-[var(--bg-soft)] px-2.5 py-[7px] text-xs font-semibold text-[var(--text-muted)]">${ago(e.createdAt, now)} signal kelmagan — telefon o‘chgan yoki internet yo‘q</div>` : "";
      return {
        id: e.userId,
        coords: [e.latitude, e.longitude],
        offset: lay.get(e.userId)?.offset ?? [0, 0],
        z: sel === e.userId ? 50 : 10 - ORDER[w.st],
        html: `<div class="lm-mk lm-${w.st}${sel === e.userId ? " lm-sel" : ""}" style="border-color:${COL[w.st]};animation-delay:${i * 20}ms">${avatarHtml(e, 30)}</div>`,
        balloon: `<div class="flex min-w-[240px] flex-col gap-2 font-[inherit] text-[var(--text-primary)]">
          <div class="flex items-center gap-2.5">${avatarHtml(e, 40)}<div class="min-w-0"><b class="block text-sm font-semibold">${esc(e.name)}</b><div class="text-xs text-[var(--text-muted)]">${esc(e.positionName ?? t("m.g4.13"))}</div></div></div>
          <span class="self-start rounded-full px-[9px] py-[3px] text-[11.5px] font-semibold ${PILL[w.st]}">${LBL[w.st]}</span>${warn}
          <div class="grid grid-cols-3 gap-1.5">${cell(t("m.g4.14"), esc(w.siteName))}${cell(t("m.g4.15"), hm(e.checkIn))}${cell(t("m.g4.16"), ago(e.createdAt, now))}${cell(t("m.g4.17"), `±${Math.round(e.accuracy || 0)} m`)}${cell(t("m.g4.18"), bat == null ? "—" : `${bat}%`, `color:${batCol}`)}${cell(t("m.g4.19"), esc(e.departmentName ?? "—"))}</div>
        </div>`,
      };
    });
  }, [list, sel, now]);

  const pick = (w: (typeof W)[number]) => {
    setSel(w.e.userId);
    setFocus({ coords: [w.e.latitude, w.e.longitude], zoom: 18, openId: w.e.userId, nonce: Date.now() });
  };
  const out = cnt("out"), off = cnt("off");
  const chip = (on: boolean) => cn("flex items-center gap-1.5 rounded-full border px-[11px] py-1.5 text-xs font-semibold transition-colors",
    on ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-card)]" : "border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-primary)]");

  return (
    <div className="min-h-screen">
      <Topbar title={t("m.g4.20")} subtitle={t("m.g4.21")} />
      <div className="mx-auto max-w-[1600px] p-4 lg:p-6">
        <div className="grid grid-cols-1 gap-4 lg:h-[calc(100vh-150px)] lg:min-h-[560px] lg:grid-cols-[360px_minmax(0,1fr)]">
          <section className="card oc-row flex min-h-0 flex-col overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-[var(--border)] p-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("m.g4.22")} className="input-field !pl-10" aria-label={t("m.g4.23")} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select value={dep} onChange={(e) => setDep(e.target.value)} className="input-field min-w-0" aria-label={t("m.g4.19")}>
                  <option value="">{t("m.g4.24")}</option>
                  {deps.map((d) => <option key={d}>{d}</option>)}
                </select>
                <select value={site} aria-label={t("m.g4.14")} className="input-field min-w-0"
                  onChange={(e) => { setSite(e.target.value); const s = sites.find((x) => x.name === e.target.value); if (s) setFocus({ coords: s.coords, zoom: 17, nonce: Date.now() }); }}>
                  <option value="">{t("m.g4.25")}</option>
                  {sites.map((s) => <option key={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {([["all", t("m.g4.26"), base.length], ["in", t("m.g4.2"), cnt("in")], ["out", t("m.g4.27"), out], ["off", t("m.g4.28"), off]] as const).map(([k, l, c]) => (
                  <button key={k} type="button" aria-pressed={f === k} onClick={() => setF(k)} className={chip(f === k)}>{l}<em className="not-italic tabular-nums opacity-70">{c}</em></button>
                ))}
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-1.5 max-lg:max-h-[60vh]">
              {!hospitalId ? (
                <div className="px-5 py-14 text-center text-[13px] text-[var(--text-muted)]">{t("m.g4.29")}</div>
              ) : list.length ? list.map((w, i) => (
                <button key={w.e.userId} type="button" onClick={() => pick(w)}
                  className={cn("oc-row grid w-full grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[14px] px-2.5 py-[9px] text-left transition-colors",
                    sel === w.e.userId ? "bg-[var(--brand-soft)]" : "hover:bg-[var(--bg-soft)]")} style={{ animationDelay: `${Math.min(i, 15) * 20}ms` }}>
                  <span className="relative">
                    <span className="block h-10 w-10 overflow-hidden rounded-full" dangerouslySetInnerHTML={{ __html: avatarHtml(w.e, 40) }} />
                    <span className="absolute -bottom-px -right-px h-3 w-3 rounded-full border-[2.5px] border-[var(--bg-card)]" style={{ background: COL[w.st] }} />
                  </span>
                  <span className="min-w-0">
                    <b className="block truncate text-[13.5px] font-semibold">{w.e.name}</b>
                    <span className="block truncate text-xs text-[var(--text-muted)]">{w.e.departmentName ?? "—"} · {w.siteName}</span>
                  </span>
                  <span className="text-right text-[11px] text-[var(--text-muted)]">
                    {w.st === "out" && w.e.distance != null && <b className="block font-semibold text-[var(--warning-strong)]">{t("m.lf23.1", { distance: w.e.distance })}</b>}
                    {ago(w.e.createdAt, now)}
                  </span>
                </button>
              )) : (
                <div className="flex flex-col items-center px-5 py-14 text-center text-[13px] text-[var(--text-muted)]">
                  <SearchX className="mb-2 h-8 w-8 opacity-60" />{markers.size ? t("m.g4.30") : t("m.g4.31")}
                </div>
              )}
            </div>
          </section>

          <section className="card oc-row relative min-h-[60vh] overflow-hidden !p-0 max-lg:order-first lg:min-h-0" style={{ animationDelay: "80ms" }}>
            <YandexLiveMap points={points} sites={sites} focus={focus} onSelect={setSel} />
            <div className="pointer-events-none absolute inset-x-3.5 top-3.5 z-10 flex flex-wrap justify-between gap-2.5">
              <div className="pointer-events-auto flex gap-[18px] rounded-2xl border border-[var(--border)] bg-[color-mix(in_srgb,var(--bg-card)_90%,transparent)] px-3.5 py-2.5 shadow-card backdrop-blur-md">
                {([["in", t("m.g4.2")], ["out", t("m.g4.27")], ["off", t("m.g4.28")]] as const).map(([k, l]) => (
                  <div key={k} className="flex flex-col">
                    <b className="text-xl font-semibold tabular-nums">{cnt(k)}</b>
                    <span className="flex items-center gap-[5px] text-[11px] text-[var(--text-muted)]"><i className="h-2 w-2 rounded-full" style={{ background: COL[k] }} />{l}</span>
                  </div>
                ))}
              </div>
              <div className="pointer-events-auto flex items-center gap-2.5 self-start rounded-2xl border border-[var(--border)] bg-[color-mix(in_srgb,var(--bg-card)_90%,transparent)] px-3.5 py-2.5 shadow-card backdrop-blur-md">
                <span className={cn("inline-flex items-center gap-1.5 text-xs font-semibold", connected ? "text-[var(--success-strong)]" : "text-[var(--danger-strong)]")}>
                  <b className={cn("h-[7px] w-[7px] rounded-full", connected ? "animate-pulse bg-[var(--success)]" : "bg-[var(--danger)]")} />{connected ? t("m.g4.32") : t("m.g4.33")}
                </span>
                {updated && <span className="text-xs text-[var(--text-muted)]">{t("m.g4.34", { v1: updated.toTimeString().slice(0, 8) })}</span>}
              </div>
            </div>
            {(out > 0 || off > 0) && (
              <div className="absolute bottom-3.5 left-3.5 z-10 flex max-w-[calc(100%-90px)] items-center gap-2 rounded-2xl border border-[var(--border)] bg-[color-mix(in_srgb,var(--bg-card)_90%,transparent)] px-3.5 py-2.5 text-[12.5px] font-semibold text-[var(--warning-strong)] shadow-card backdrop-blur-md">
                <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                <span>{out > 0 && t("m.g4.35", { out })}{out > 0 && off > 0 && " "}{off > 0 && t("m.g4.36", { off })}</span>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
