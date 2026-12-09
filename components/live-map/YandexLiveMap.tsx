/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useRef } from "react";
import { YMaps, useYMaps } from "@pbe/react-yandex-maps";

export type LiveMapPoint = { id: string; coords: [number, number]; html: string; balloon: string; offset: [number, number]; z: number };
export type LiveMapSite = { id: string; name: string; coords: [number, number]; radius: number };
export type LiveMapFocus = { coords: [number, number]; zoom: number; openId?: string; nonce: number } | null;
type Props = { points: LiveMapPoint[]; sites: LiveMapSite[]; focus: LiveMapFocus; onSelect: (id: string) => void };

const DEFAULT_CENTER: [number, number] = [40.78214, 72.34418];

// Imperativ Yandex xaritasi: markerlar socket orqali tez-tez yangilanadi — React qayta chizmasdan setCoordinates qilamiz
function Inner({ points, sites, focus, onSelect }: Props) {
  // addon.balloon/hint alohida yuklanmasa Placemark kartasi ochilmaydi va pm.balloon undefined bo'ladi
  const ymaps: any = useYMaps(["Map", "Placemark", "Circle", "templateLayoutFactory", "control.ZoomControl", "geoObject.addon.balloon", "geoObject.addon.hint"]);
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const layout = useRef<any>(null);
  const pms = useRef(new Map<string, any>());
  const siteObjs = useRef<any[]>([]);
  const fitted = useRef(false);
  const selectRef = useRef(onSelect);
  selectRef.current = onSelect;

  useEffect(() => {
    if (!ymaps || !el.current || map.current) return;
    map.current = new ymaps.Map(el.current, { center: DEFAULT_CENTER, zoom: 16, controls: [] }, { suppressMapOpenBlock: true, yandexMapDisablePoiInteractivity: true });
    map.current.controls.add("zoomControl", { size: "small", position: { right: 14, bottom: 40 } });
    layout.current = ymaps.templateLayoutFactory.createClass("{{ properties.html|raw }}");
    const pmMap = pms.current;
    return () => { map.current?.destroy(); map.current = null; pmMap.clear(); siteObjs.current = []; fitted.current = false; };
  }, [ymaps]);

  // Ish joylari: punktir aylana + belgi
  useEffect(() => {
    const m = map.current;
    if (!ymaps || !m) return;
    siteObjs.current.forEach((o) => m.geoObjects.remove(o));
    siteObjs.current = sites.flatMap((s) => [
      new ymaps.Circle([s.coords, s.radius], { hintContent: s.name }, { fillColor: "#3f8f9433", strokeColor: "#3f8f94", strokeWidth: 2, strokeStyle: "dash", zIndex: 1 }),
      new ymaps.Placemark(s.coords, { html: `<div class="lm-site" title="${s.name.replace(/"/g, "&quot;")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6v4"/><path d="M14 14h-4"/><path d="M14 18h-4"/><path d="M14 8h-4"/><path d="M18 12h2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h2"/><path d="M18 22V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v18"/></svg></div>`, hintContent: s.name },
        { iconLayout: layout.current, iconShape: { type: "Rectangle", coordinates: [[0, 0], [42, 42]] }, iconOffset: [-21, -21], zIndex: 2 }),
    ]);
    siteObjs.current.forEach((o) => m.geoObjects.add(o));
  }, [ymaps, sites]);

  // Xodim markerlari: qo'shish / yangilash / o'chirish
  useEffect(() => {
    const m = map.current;
    if (!ymaps || !m) return;
    const seen = new Set<string>();
    points.forEach((p) => {
      seen.add(p.id);
      const opts = { iconOffset: [-18 + p.offset[0], -18 + p.offset[1]], iconShape: { type: "Circle", coordinates: [18, 18], radius: 20 }, zIndex: 100 + p.z, zIndexHover: 900 };
      const pm = pms.current.get(p.id);
      if (pm) {
        pm.geometry.setCoordinates(p.coords);
        pm.properties.set({ html: p.html, balloonContentBody: p.balloon });
        pm.options.set(opts);
        return;
      }
      const n = new ymaps.Placemark(p.coords, { html: p.html, balloonContentBody: p.balloon },
        { iconLayout: layout.current, ...opts, balloonOffset: [0, -16], balloonMaxWidth: 320, balloonPanelMaxMapArea: 0, hideIconOnBalloonOpen: false });
      n.events.add("click", () => selectRef.current(p.id));
      m.geoObjects.add(n);
      pms.current.set(p.id, n);
    });
    pms.current.forEach((pm, id) => { if (!seen.has(id)) { m.geoObjects.remove(pm); pms.current.delete(id); } });
    // Birinchi ma'lumotda hamma ko'rinsin
    if (!fitted.current && (points.length || sites.length)) {
      const b = m.geoObjects.getBounds();
      if (b) m.setBounds(b, { checkZoomRange: true, zoomMargin: 60 }).then(() => { if (m.getZoom() > 17) m.setZoom(17); });
      fitted.current = true;
    }
  }, [ymaps, points, sites.length]);

  useEffect(() => {
    const m = map.current;
    if (!m || !focus) return;
    m.setCenter(focus.coords, focus.zoom, { duration: 700 }).then(() => {
      if (focus.openId) pms.current.get(focus.openId)?.balloon.open();
    });
  }, [focus]);

  return <div ref={el} className="lm-map absolute inset-0 bg-[var(--bg-soft)]" />;
}

export default function YandexLiveMap(props: Props) {
  return (
    <YMaps query={{ apikey: process.env.NEXT_PUBLIC_YANDEX_MAPS_KEY, lang: "uz_UZ" as any }}>
      <Inner {...props} />
    </YMaps>
  );
}
