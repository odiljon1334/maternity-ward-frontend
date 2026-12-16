"use client";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Bell, Camera, Check, ChevronLeft, Info, MapPin } from "lucide-react";
import { useT, type PlainKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { pushPermissionHelp } from "@/hooks/usePushNotification";
import { LanguageChip } from "./LanguagePicker";

/** Birinchi kirishda ko'rsatilganini eslab qoladi (mobil ilovadagi kalit bilan bir xil) */
export const SETUP_KEY = "sp.setup.v1";

type PermKey = "location" | "camera" | "notifications";
type PermState = "granted" | "ask" | "blocked" | "unsupported";

type Item = { key: PermKey; tone: "brand" | "success" | "warning"; icon: ReactNode; title: PlainKey; why: PlainKey; tip?: PlainKey; required?: boolean };

const ITEMS: Item[] = [
  { key: "location", tone: "brand", icon: <MapPin className="h-[22px] w-[22px]" />, title: "perm.location", why: "perm.locationBody", tip: "w.perm.locationHint", required: true },
  { key: "camera", tone: "success", icon: <Camera className="h-[22px] w-[22px]" />, title: "perm.camera", why: "perm.cameraBody", required: true },
  { key: "notifications", tone: "warning", icon: <Bell className="h-[22px] w-[22px]" />, title: "perm.notifications", why: "w.perm.notificationsBody" },
];

const TONE = {
  brand: "bg-[var(--brand-soft)] text-[var(--brand-strong)]",
  success: "bg-[var(--success-soft)] text-[var(--success-strong)]",
  warning: "bg-[var(--warning-soft)] text-[var(--warning-strong)]",
};

async function query(name: string): Promise<PermState> {
  try {
    const s = await navigator.permissions.query({ name: name as PermissionName });
    return s.state === "granted" ? "granted" : s.state === "denied" ? "blocked" : "ask";
  } catch {
    return "ask"; // Firefox/Safari kamera holatini bermaydi — so'rab ko'riladi
  }
}

async function readPermissions(): Promise<Record<PermKey, PermState>> {
  const has = (k: string) => typeof navigator !== "undefined" && k in navigator;
  return {
    location: has("geolocation") ? await query("geolocation") : "unsupported",
    camera: typeof navigator.mediaDevices?.getUserMedia === "function" ? await query("camera") : "unsupported",
    notifications: typeof Notification === "undefined" ? "unsupported"
      : Notification.permission === "granted" ? "granted" : Notification.permission === "denied" ? "blocked" : "ask",
  };
}

async function requestPermission(key: PermKey): Promise<void> {
  if (key === "location") {
    await new Promise<void>((res) => navigator.geolocation.getCurrentPosition(() => res(), () => res(), { enableHighAccuracy: true, timeout: 15_000 }));
  } else if (key === "camera") {
    const s = await navigator.mediaDevices.getUserMedia({ video: true });
    s.getTracks().forEach((tr) => tr.stop());
  } else {
    await Notification.requestPermission();
  }
}

/**
 * Ruxsatlar ekrani (mobil ilovadagi PermissionsSetup): birinchi kirishda va
 * Ko'proq → Ruxsatlar. Brauzer oynasidan oldin nima uchun kerakligini tushuntiradi.
 */
export function PermissionsSetup({ mode, onDone, onBack }: { mode: "onboarding" | "settings"; onDone?: () => void; onBack?: () => void }) {
  const t = useT();
  const [states, setStates] = useState<Record<PermKey, PermState> | null>(null);
  const [pushRefused, setPushRefused] = useState(false);
  const refresh = useCallback(() => void readPermissions().then(setStates), []);

  useEffect(() => {
    refresh();
    // Brauzer sozlamasidan qaytganda holat yangilanadi
    const onVis = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [refresh]);

  const items = ITEMS.filter((i) => states?.[i.key] !== "unsupported");
  const press = async (key: PermKey) => {
    await requestPermission(key).catch(() => {});
    if (key === "notifications") setPushRefused(Notification.permission !== "granted");
    refresh();
  };
  const done = states ? items.filter((i) => states[i.key] === "granted").length : 0;
  const requiredOk = !!states && items.filter((i) => i.required).every((i) => states[i.key] === "granted");
  const pct = items.length ? (done / items.length) * 100 : 0;

  return (
    <div className="ci min-h-full bg-[var(--bg-primary)] text-[var(--text-primary)]">
      <div className="mx-auto w-full max-w-[520px] pb-8">
        <div className="flex flex-col gap-3.5 rounded-b-[28px] bg-[linear-gradient(135deg,var(--ci-hero),var(--brand-strong)_70%,var(--brand))] px-[22px] pb-[26px] pt-[max(18px,env(safe-area-inset-top))] text-white">
          <div className="flex items-center justify-between">
            {mode === "settings" ? (
              <button type="button" onClick={onBack} aria-label={t("common.back")} className="grid h-10 w-10 place-items-center rounded-[13px] bg-white/15">
                <ChevronLeft className="h-[22px] w-[22px]" />
              </button>
            ) : <span />}
            <LanguageChip onDark />
          </div>
          <h1 className="text-[25px] font-extrabold tracking-[-.02em]">{t(mode === "onboarding" ? "perm.setupTitle" : "perm.title")}</h1>
          <p className="text-[14px] leading-[20px] text-white/80">{t("perm.intro")}</p>
          <div className="flex flex-col gap-2">
            <div className="h-2 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-white transition-[width] duration-500" style={{ width: `${pct}%` }} />
            </div>
            <span className="text-[12.5px] font-bold text-white/85">{t("perm.progress", { done, total: items.length })}</span>
          </div>
        </div>

        <div className="mx-4 mt-4 overflow-hidden rounded-[22px] border border-[var(--border)] bg-[var(--bg-card)]">
          {items.map((it, idx) => {
            const st = states?.[it.key] ?? "ask";
            const granted = st === "granted";
            const tip = it.key === "notifications" && (st === "blocked" || pushRefused) ? pushPermissionHelp(st === "blocked")
              : st === "blocked" ? t("w.perm.blocked") : it.tip ? t(it.tip) : null;
            return (
              <div key={it.key} className={cn("emp-up flex flex-col gap-3 px-4 py-[15px]", idx < items.length - 1 && "border-b border-[var(--border)]")} style={{ animationDelay: `${idx * 60}ms` }}>
                <div className="flex items-start gap-[13px]">
                  <span className={cn("grid h-11 w-11 flex-none place-items-center rounded-[14px]", granted ? TONE.success : TONE[it.tone])}>
                    {granted ? <Check className="h-[22px] w-[22px]" strokeWidth={2.8} /> : it.icon}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
                    <div className="flex items-center gap-2">
                      <b className="text-[15.5px] font-extrabold">{t(it.title)}</b>
                      {it.required && !granted && <span className="text-[11px] font-extrabold text-[var(--warning-strong)]">{t("perm.required")}</span>}
                    </div>
                    <p className="text-[13px] leading-[18.5px] text-[var(--text-muted)]">{t(it.why)}</p>
                  </div>
                  {granted && (
                    <span className="inline-flex items-center gap-[5px] rounded-full bg-[var(--success-soft)] px-[11px] py-[7px] text-[12.5px] font-extrabold text-[var(--success-strong)]">
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />{t("perm.ready")}
                    </span>
                  )}
                </div>
                {!granted && (
                  <div className="flex flex-col gap-2.5 pl-[57px]">
                    {tip && (
                      <p className="flex items-start gap-[7px] text-[12px] leading-[17px] text-[var(--text-muted)]">
                        <Info className="mt-0.5 h-3.5 w-3.5 flex-none" />
                        {tip}
                      </p>
                    )}
                    {st !== "blocked" && (
                      <button type="button" onClick={() => press(it.key)}
                        className={cn("min-h-9 self-start rounded-[12px] px-[18px] text-[13px] font-bold transition active:scale-95",
                          it.required ? "bg-[var(--brand)] text-white" : "border border-[var(--border)] bg-[var(--bg-card)]")}>
                        {t("common.allow")}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {mode === "onboarding" && (
          <div className="mx-4 mt-5 flex flex-col gap-2.5">
            <button type="button" onClick={onDone} disabled={!states}
              className={cn("h-[52px] rounded-[16px] text-[15px] font-extrabold transition active:scale-[.98]",
                requiredOk ? "bg-[var(--brand)] text-white" : "border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)]")}>
              {requiredOk ? t("perm.done") : t("w.perm.later")}
            </button>
            <p className="text-center text-[12px] text-[var(--text-muted)]">{t("perm.laterHint")}</p>
          </div>
        )}
      </div>
    </div>
  );
}
