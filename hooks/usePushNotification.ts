"use client";
import { t } from "@/lib/i18n";
import { useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api";

const SUBSCRIBED_KEY = "push_subscribed";
const STEP_TIMEOUT_MS = 15_000;
// Android Chrome'da birinchi FCM ro'yxatdan o'tishi sekin tarmoqda 15s dan
// oshishi mumkin — obuna qadamiga ko'proq vaqt beriladi.
const SUBSCRIBE_TIMEOUT_MS = 30_000;

function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray.buffer;
}

// ─────────────────────────────────────────────
// FAZA 1.3 tuzatishi (2026-09-19): Apple qurilmalarida (iOS PWA / macOS
// Safari orqali Dock'ga qo'shilgan veb-ilova) WebKit ko'pincha
// Notification.requestPermission() yoki pushManager.subscribe()
// promise'ini "standalone" (Bosh ekranga/Dock'ga qo'shilgan) holatda
// bo'lmasa umuman hal qilmaydi — na resolve, na reject. Natijada
// try/finally'dagi `finally` HECH QACHON ishga tushmaydi va tugma
// abadiy "Yuklanmoqda..." holatida qoladi. Ikki qatlamli himoya:
//  1) Standalone-holat oldindan tekshiriladi — bo'lmasa, so'rov umuman
//     yuborilmaydi (hang boshlanishining oldi olinadi).
//  2) Har bir asosiy qadam timeout bilan o'raladi — agar (1) yetarli
//     bo'lmagan boshqa holat topilsa ham, UI abadiy osilib qolmaydi.
// ─────────────────────────────────────────────

function isApplePlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isIOSDevice = /iPad|iPhone|iPod/.test(ua);
  // iPadOS 13+ "Macintosh" deb ko'rinadi, lekin touch qo'llab-quvvatlaydi
  const isIPadOS =
    /Macintosh/.test(ua) && typeof document !== "undefined" && "ontouchend" in document;
  const isMacSafari =
    /Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|CriOS|Edg|OPR/.test(ua);
  return isIOSDevice || isIPadOS || isMacSafari;
}

function isStandaloneDisplay(): boolean {
  if (typeof window === "undefined") return false;
  const mm = window.matchMedia?.("(display-mode: standalone)").matches ?? false;
  const iosStandalone =
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  return mm || iosStandalone;
}

class PushTimeoutError extends Error {
  constructor(step: string, ms: number) {
    super(t("m.h16.1", { step, v1: ms / 1000 }));
    this.name = "PushTimeoutError";
  }
}

function withTimeout<T>(promise: Promise<T>, step: string, ms = STEP_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new PushTimeoutError(step, ms)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

const MESSAGES = {
  get requiresStandalone() { return t("m.h16.2"); },
  get pushServiceUnavailable() { return t("m.h16.15"); },
  get invalidVapidKey() { return t("m.h16.16"); },
};

/**
 * Ruxsat olinmaganda shu qurilmadagi to'g'ri yo'l.
 * Android 13+: Chrome'ning O'ZIGA bildirishnoma ruxsati berilmagan bo'lsa, sayt
 * oynasida «Ruxsat berish» bosilsa ham requestPermission() "default" qaytaradi —
 * buni faqat telefon sozlamasidan yoqish mumkin, manzil satridan emas.
 */
export function pushPermissionHelp(denied: boolean): string {
  if (isApplePlatform()) return t("m.h16.19");
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) {
    if (isStandaloneDisplay()) return t("m.h16.18", { app: "StaffPlusPRO" });
    const app = /SamsungBrowser/.test(ua) ? "Samsung Internet" : /EdgA/.test(ua) ? "Edge"
      : /YaBrowser/.test(ua) ? "Yandex" : /OPR/.test(ua) ? "Opera" : /Firefox/.test(ua) ? "Firefox" : "Chrome";
    return t("m.h16.18", { app }) + (denied ? ` ${t("m.h16.20")}` : "");
  }
  return t(denied ? "m.s1.64" : "m.h16.14");
}

/** Mavjud obuna joriy VAPID kaliti bilan yaratilganmi? Bilib bo'lmasa — true. */
function hasSameServerKey(sub: PushSubscription, key: ArrayBuffer): boolean {
  const current = sub.options?.applicationServerKey;
  if (!current) return true;
  const a = new Uint8Array(current);
  const b = new Uint8Array(key);
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Brauzer xatosini foydalanuvchiga tushunarli matnga aylantirish */
function describePushError(err: unknown, step: string): string {
  if (err instanceof PushTimeoutError) return t("m.h16.12", { step });
  const name = err instanceof Error ? err.name : "";
  // Chrome/Edge: "Registration failed - push service not available / error"
  // (Android'da Google Play xizmatlari yo'q/cheklangan, Windows'da FCM/WNS'ga ulanib bo'lmadi)
  if (name === "AbortError") return MESSAGES.pushServiceUnavailable;
  if (name === "NotAllowedError") return pushPermissionHelp(true);
  // Server bergan VAPID kaliti base64url emas yoki P-256 nuqta emas
  if (name === "InvalidCharacterError" || name === "InvalidAccessError") return MESSAGES.invalidVapidKey;
  return t("m.h16.17", { step, code: name || "Error" });
}

export type PushSubscribeResult = { ok: boolean; error: string | null };

export type PushPermission = NotificationPermission;

export function usePushNotification() {
  const [permission, setPermission] = useState<PushPermission>("default");
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [supported, setSupported] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const ok = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    setSupported(ok);
    if (ok) {
      setPermission(Notification.permission as PushPermission);
      // localStorage faqat tezkor UI cache. Haqiqiy holatni PushManager'dan
      // olamiz — brauzer obunani o'chirgan/yangilagan bo'lishi mumkin.
      setSubscribed(localStorage.getItem(SUBSCRIBED_KEY) === "true");

      let cancelled = false;
      void navigator.serviceWorker
        .getRegistration("/")
        .then((registration) => registration?.pushManager.getSubscription() ?? null)
        .then((subscription) => {
          if (cancelled) return;
          const active = Boolean(subscription);
          setSubscribed(active);
          if (active) localStorage.setItem(SUBSCRIBED_KEY, "true");
          else localStorage.removeItem(SUBSCRIBED_KEY);
        })
        .catch(() => {
          // Brauzer statusni o'qishga ruxsat bermasa cached qiymat saqlanadi.
        });

      const handleSubscriptionChange = (event: MessageEvent) => {
        if (event.data?.type !== "PUSH_SUBSCRIPTION_CHANGED" || !event.data.subscription) return;
        const subscription = event.data.subscription as PushSubscriptionJSON;
        void api
          .post("/push/subscribe", {
            endpoint: subscription.endpoint,
            keys: subscription.keys,
            userAgent: navigator.userAgent,
          })
          .then(() => {
            localStorage.setItem(SUBSCRIBED_KEY, "true");
            setSubscribed(true);
          })
          .catch(() => {
            localStorage.removeItem(SUBSCRIBED_KEY);
            setSubscribed(false);
          });
      };

      // Telefon sozlamasidan ruxsat berib qaytganda holat yangilanadi
      const refreshPermission = () => setPermission(Notification.permission);
      document.addEventListener("visibilitychange", refreshPermission);
      navigator.serviceWorker.addEventListener("message", handleSubscriptionChange);
      return () => {
        cancelled = true;
        document.removeEventListener("visibilitychange", refreshPermission);
        navigator.serviceWorker.removeEventListener("message", handleSubscriptionChange);
      };
    }
  }, []);

  const getVapidKey = useCallback(async (): Promise<string> => {
    const res = await api.get("/push/vapid-key");
    return res.data.data?.publicKey ?? res.data?.publicKey ?? "";
  }, []);

  const getSwRegistration = useCallback(async (): Promise<ServiceWorkerRegistration> => {
    const swFile = process.env.NODE_ENV === "production" ? "/sw.js" : "/sw-push.js";

    // Avval mavjud registrationni tekshiramiz
    const existing = await navigator.serviceWorker.getRegistration("/");

    if (existing?.active) {
      console.log("✅ Active Service Worker mavjud:", existing.active.scriptURL);
      return existing;
    }

    console.log("🔄 Service Worker register qilinmoqda:", swFile);

    await navigator.serviceWorker.register(swFile, {
      scope: "/",
    });

    // Eng muhim qism:
    // Service Worker active bo'lguncha kutamiz
    const activeReg = await navigator.serviceWorker.ready;

    console.log("✅ Service Worker READY:", activeReg.active?.scriptURL, activeReg.active?.state);

    if (!activeReg.active) {
      throw new Error(t("m.h16.4"));
    }

    return activeReg;
  }, []);

  const subscribe = useCallback(async (): Promise<PushSubscribeResult> => {
    if (!supported || loading) return { ok: false, error: null };
    setLoading(true);
    setLastError(null);

    const fail = (error: string | null): PushSubscribeResult => {
      setLastError(error);
      return { ok: false, error };
    };

    const apple = isApplePlatform();

    // 0. Apple WebKit'da standalone bo'lmasa — so'rov umuman yuborilmaydi
    // (WebKit'ning abadiy osilib qolishining oldi shu yerda olinadi).
    if (apple && !isStandaloneDisplay()) {
      setLoading(false);
      return fail(MESSAGES.requiresStandalone);
    }

    let step = t("m.h16.5");
    try {
      // 1. Ruxsat so'rash.
      // Chrome/Edge (Android, Windows) ruxsat oynasini foydalanuvchi javob
      // berguncha ochiq tutadi, "jim" rejimda esa faqat manzil satridagi
      // qo'ng'iroqcha belgisini ko'rsatadi — promise bir necha daqiqa kutishi
      // normal holat. Shu sababli timeout faqat Apple'da qoladi (WebKit hang).
      const permissionRequest = Notification.requestPermission();
      const perm = apple ? await withTimeout(permissionRequest, step) : await permissionRequest;
      // Javob va haqiqiy holat farq qilishi mumkin (Chrome: "default", lekin endi bloklangan)
      setPermission(Notification.permission);
      if (perm !== "granted") return fail(pushPermissionHelp(Notification.permission === "denied"));

      // 2. SW registration
      step = t("m.h16.6");
      const reg = await withTimeout(getSwRegistration(), step);

      // 3. VAPID public key
      step = t("m.h16.7");
      const vapidKey = (await withTimeout(getVapidKey(), step)).trim();
      if (!vapidKey) return fail(t("m.h16.8"));
      const serverKey = urlBase64ToUint8Array(vapidKey);

      // 4. Subscribe
      step = t("m.h16.10");
      let existingSub = await withTimeout(reg.pushManager.getSubscription(), step);

      // Eski VAPID kaliti bilan yaratilgan obuna yangi kalit bilan ishlamaydi
      // (FCM 403 qaytaradi) — uni bekor qilib, qaytadan obuna bo'lamiz.
      if (existingSub && !hasSameServerKey(existingSub, serverKey)) {
        const staleEndpoint = existingSub.endpoint;
        await existingSub.unsubscribe().catch(() => false);
        await api.delete("/push/unsubscribe", { data: { endpoint: staleEndpoint } }).catch(() => null);
        existingSub = null;
      }

      step = t("m.h16.9");
      const doSubscribe = () =>
        withTimeout(
          reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: serverKey }),
          step,
          SUBSCRIBE_TIMEOUT_MS,
        );

      let pushSub: PushSubscription;
      if (existingSub) {
        pushSub = existingSub;
      } else {
        try {
          pushSub = await doSubscribe();
        } catch (err) {
          // Chrome: boshqa kalit bilan obuna allaqachon bor (getSubscription uni
          // ko'rsatmagan bo'lishi mumkin) — eskisini o'chirib bir marta qayta urinamiz.
          if (!(err instanceof Error && err.name === "InvalidStateError")) throw err;
          const stale = await reg.pushManager.getSubscription();
          await stale?.unsubscribe().catch(() => false);
          pushSub = await doSubscribe();
        }
      }

      // 5. Backendga yuborish
      step = t("m.h16.11");
      const subJson = pushSub.toJSON();
      await withTimeout(
        api.post("/push/subscribe", {
          endpoint: subJson.endpoint,
          keys: subJson.keys,
          userAgent: navigator.userAgent,
        }),
        step,
      );

      localStorage.setItem(SUBSCRIBED_KEY, "true");
      localStorage.setItem("sw_version", "v2");
      setSubscribed(true);
      return { ok: true, error: null };
    } catch (err) {
      console.error(`Push subscribe failed at step "${step}":`, err);
      return fail(describePushError(err, step));
    } finally {
      setLoading(false);
    }
  }, [supported, loading, getVapidKey, getSwRegistration]);

  const unsubscribe = useCallback(async () => {
    if (!supported || loading) return;
    setLoading(true);
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      const pushReg = regs.find(
        (r) =>
          r.active?.scriptURL.includes("sw.js") || r.active?.scriptURL.includes("sw-push.js"),
      );
      if (pushReg) {
        const pushSub = await pushReg.pushManager.getSubscription();
        if (pushSub) {
          await api
            .delete("/push/unsubscribe", { data: { endpoint: pushSub.endpoint } })
            .catch(() => null);
          await pushSub.unsubscribe();
        }
      }
      localStorage.removeItem(SUBSCRIBED_KEY);
      setSubscribed(false);
    } catch (err) {
      console.error("Push unsubscribe failed:", err);
    } finally {
      setLoading(false);
    }
  }, [supported, loading]);

  return { supported, permission, subscribed, loading, lastError, subscribe, unsubscribe };
}
