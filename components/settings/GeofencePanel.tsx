"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Check, Info, Loader2 } from "lucide-react";
import { hospitalsApi } from "@/lib/api";
import { LocationPicker, MAX_PICK_ACCURACY_M, type PickedLocation } from "./LocationPicker";

type ApiError = { response?: { data?: { message?: string | string[] } } };
export const apiErrorText = (e: ApiError) => {
  const m = e?.response?.data?.message;
  return Array.isArray(m) ? m[0] : m || "Xatolik yuz berdi";
};

/**
 * Muassasa asosiy binosining check-in hududi (2026-09-23 audit, 4a).
 * Ilgari markazni muassasaning BIRINCHI check-in qilgan xodimi o'z turgan
 * joyiga qarab belgilardi. Endi faqat DIRECTOR/ADMIN shu yerda belgilaydi.
 * Qo'shimcha joylar (maktab, bog'cha...) — "Ish joylari" bo'limida.
 */
export function GeofencePanel({
  embedded = false,
  onSaved,
  hospitalId,
}: {
  /** SUPER/ASSISTANT admin uchun tanlangan muassasa (DIRECTOR/ADMIN — o'ziniki, berilmaydi) */
  hospitalId?: string;
  /** Boshqa oyna ichida (xodim sahifasi) — kartasiz va sarlavhasiz */
  embedded?: boolean;
  onSaved?: () => void;
} = {}) {
  const qc = useQueryClient();
  const gpsKey = hospitalId ? ["hospital-gps", hospitalId] : ["hospital-my-gps"];
  const { data, isLoading } = useQuery({
    queryKey: gpsKey,
    queryFn: () => (hospitalId ? hospitalsApi.getGps(hospitalId) : hospitalsApi.getMyGps()),
    staleTime: 60_000,
  });

  const [point, setPoint] = useState<PickedLocation | null>(null);
  const [radius, setRadius] = useState<number>(200);

  useEffect(() => {
    if (!data) return;
    if (data.gpsLat != null && data.gpsLng != null) {
      setPoint({ lat: data.gpsLat, lng: data.gpsLng });
    }
    setRadius(data.gpsRadius ?? 200);
  }, [data]);

  const saveMut = useMutation({
    mutationFn: () => {
      const body = {
        lat: point!.lat,
        lng: point!.lng,
        radius,
        ...(point?.accuracy !== undefined ? { accuracy: Math.round(point.accuracy) } : {}),
      };
      return hospitalId ? hospitalsApi.setGps(hospitalId, body) : hospitalsApi.setMyGps(body);
    },
    onSuccess: (res) => {
      qc.setQueryData(gpsKey, res);
      // Xodim sahifalaridagi "Asosiy bino" holati ham yangilansin
      void qc.invalidateQueries({ queryKey: ["employee-sites"] });
      setPoint((p) => (p ? { lat: p.lat, lng: p.lng } : p));
      toast.success("Check-in hududi saqlandi");
      onSaved?.();
    },
    onError: (e: ApiError) => toast.error(apiErrorText(e)),
  });

  const saved =
    data?.gpsLat != null &&
    point != null &&
    Math.abs(point.lat - data.gpsLat) < 1e-7 &&
    Math.abs(point.lng - (data.gpsLng ?? 0)) < 1e-7 &&
    radius === data.gpsRadius;
  const accuracyTooLow = point?.accuracy !== undefined && point.accuracy > MAX_PICK_ACCURACY_M;
  const radiusValid = radius >= 50 && radius <= 2000;

  const status = data ? (data.gpsLat != null ? (saved ? ["Belgilangan", "bg-[var(--success-soft)] text-[var(--success-strong)]"] : ["Saqlanmagan", "bg-[var(--warning-soft)] text-[var(--warning-strong)]"]) : ["Belgilanmagan", "bg-[var(--warning-soft)] text-[var(--warning-strong)]"]) : null;
  const setCoord = (k: "lat" | "lng", v: string) => {
    const n = Number(v.replace(",", "."));
    if (!Number.isFinite(n) || !v.trim()) return;
    setPoint((p) => ({ lat: k === "lat" ? n : p?.lat ?? n, lng: k === "lng" ? n : p?.lng ?? n }));
  };

  const map = isLoading ? (
    <div className="flex h-72 items-center justify-center rounded-[18px] bg-[var(--bg-soft)]"><Loader2 className="h-5 w-5 animate-spin text-[var(--text-muted)]" /></div>
  ) : (
    <LocationPicker value={point} onChange={setPoint} radius={radiusValid ? radius : undefined} height={embedded ? 256 : 340} search={{ targetHospitalId: hospitalId }} />
  );

  const controls = (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-col gap-1.5">
        <span className="text-[12.5px] font-semibold">Koordinata</span>
        <div className="grid grid-cols-2 gap-2">
          <input key={`la${point?.lat}`} defaultValue={point ? point.lat.toFixed(6) : ""} onBlur={(e) => setCoord("lat", e.target.value)} onKeyDown={(e) => e.key === "Enter" && setCoord("lat", e.currentTarget.value)}
            inputMode="decimal" placeholder="Kenglik" aria-label="Kenglik" className="input-field tabular-nums" />
          <input key={`ln${point?.lng}`} defaultValue={point ? point.lng.toFixed(6) : ""} onBlur={(e) => setCoord("lng", e.target.value)} onKeyDown={(e) => e.key === "Enter" && setCoord("lng", e.currentTarget.value)}
            inputMode="decimal" placeholder="Uzunlik" aria-label="Uzunlik" className="input-field tabular-nums" />
        </div>
      </div>
      <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">
        <span>Radius (m): 50–2000 — <b className="text-[var(--text-primary)]">{radius} m</b></span>
        <input type="range" min={50} max={2000} step={10} value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="w-full accent-[var(--brand)]" />
      </label>
      <div className="flex gap-2 rounded-[14px] bg-[var(--bg-soft)] px-3.5 py-3 text-[12.5px] leading-relaxed">
        <Info className="mt-0.5 h-4 w-4 flex-shrink-0" />
        <span>Shahar ichida 100–200 m yetarli. Juda katta radius uydan check-in qilishga imkon beradi.</span>
      </div>
      {data && data.gpsLat == null && (
        <div className="flex gap-2 rounded-[14px] bg-[var(--warning-soft)] px-3.5 py-3 text-[12.5px] leading-relaxed text-[var(--warning-strong)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          Markaz belgilanmaguncha (va xodimga ish joyi biriktirilmaguncha) joylashuv tekshirilmaydi.
        </div>
      )}
      <button type="button" onClick={() => saveMut.mutate()} disabled={!point || !radiusValid || accuracyTooLow || saveMut.isPending || saved} className="btn-primary">
        {saveMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
        {saved ? "Saqlangan" : "Saqlash"}
      </button>
    </div>
  );

  if (embedded) return <div className="space-y-4">{map}{controls}</div>;

  return (
    <div className="card flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-[-.01em]">Check-in hududi (asosiy bino)</h2>
          <p className="mt-[3px] text-[13px] text-[var(--text-muted)]">Xodim mobil check-in qilganda shu doira ichida bo‘lishi kerak. Xaritani bosing, belgini suring yoki bino ichida «Hozirgi joyim»ni bosing.</p>
        </div>
        {status && <span className={`whitespace-nowrap rounded-full px-[9px] py-[3px] text-[11.5px] font-semibold ${status[1]}`}>{status[0]}</span>}
      </div>
      <div className="grid grid-cols-1 items-start gap-4 min-[1100px]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        {map}
        {controls}
      </div>
    </div>
  );
}
