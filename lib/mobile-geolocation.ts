import { t, type PlainKey } from "@/lib/i18n";
export type LocationIssue =
  | "permission-denied"
  | "position-unavailable"
  | "timeout"
  | "unsupported"
  | "secure-context-required";

export type LocationPlatform =
  | "ios-pwa"
  | "ios-browser"
  | "android-pwa"
  | "android-browser"
  | "other";

export interface LocationPoint {
  lat: number;
  lng: number;
  accuracy: number;
}

export interface LocationIssueContent {
  title: string;
  message: string;
  details: string[];
  canRetry: boolean;
}

interface GeolocationLike {
  getCurrentPosition(
    successCallback: PositionCallback,
    errorCallback?: PositionErrorCallback | null,
    options?: PositionOptions,
  ): void;
  watchPosition(
    successCallback: PositionCallback,
    errorCallback?: PositionErrorCallback | null,
    options?: PositionOptions,
  ): number;
  clearWatch(watchId: number): void;
}

interface AccurateLocationRequestOptions {
  geolocation: GeolocationLike;
  onPosition: (point: LocationPoint) => void;
  onIssue: (issue: LocationIssue) => void;
  onFinished?: () => void;
  targetAccuracyM?: number;
  initialTimeoutMs?: number;
  maxWaitMs?: number;
  setTimer?: typeof setTimeout;
  clearTimer?: typeof clearTimeout;
}

export interface AccurateLocationRequest {
  stop(): void;
}

function normalizeLocationIssue(error: Pick<GeolocationPositionError, "code">): LocationIssue {
  if (error.code === 1) return "permission-denied";
  if (error.code === 2) return "position-unavailable";
  return "timeout";
}

function toLocationPoint(position: GeolocationPosition): LocationPoint {
  return {
    lat: position.coords.latitude,
    lng: position.coords.longitude,
    accuracy: position.coords.accuracy,
  };
}

/**
 * Mobil PWA uchun permission so'rovini foydalanuvchi harakatiga bevosita
 * bog'laydi: avval bir martalik getCurrentPosition, keyin kerak bo'lsa aniqroq
 * natija uchun watchPosition. Permissions API faqat maslahat uchun ham
 * ishlatilmaydi — ayrim iOS PWA versiyalarida uning holati ishonchli emas.
 */
export function createAccurateLocationRequest({
  geolocation,
  onPosition,
  onIssue,
  onFinished,
  targetAccuracyM = 25,
  initialTimeoutMs = 10_000,
  maxWaitMs = 25_000,
  setTimer = setTimeout,
  clearTimer = clearTimeout,
}: AccurateLocationRequestOptions): AccurateLocationRequest {
  let best: LocationPoint | null = null;
  let watchId: number | null = null;
  let timerId: ReturnType<typeof setTimeout> | null = null;
  let finished = false;

  const clearResources = () => {
    if (watchId !== null) {
      geolocation.clearWatch(watchId);
      watchId = null;
    }
    if (timerId !== null) {
      clearTimer(timerId);
      timerId = null;
    }
  };

  const stop = () => {
    if (finished) return;
    finished = true;
    clearResources();
  };

  const finish = () => {
    if (finished) return;
    finished = true;
    clearResources();
    onFinished?.();
  };

  const fail = (issue: LocationIssue) => {
    if (finished) return;
    onIssue(issue);
    finish();
  };

  const acceptPosition = (position: GeolocationPosition) => {
    if (finished) return;
    const next = toLocationPoint(position);
    if (!best || next.accuracy < best.accuracy) {
      best = next;
      onPosition(next);
    }
    if (next.accuracy <= targetAccuracyM) finish();
  };

  const startHighAccuracyWatch = () => {
    if (finished || watchId !== null) return;

    const newWatchId = geolocation.watchPosition(
      acceptPosition,
      (error) => {
        if (finished) return;
        const issue = normalizeLocationIssue(error);
        if (issue === "permission-denied" || !best) fail(issue);
        else finish();
      },
      { enableHighAccuracy: true, timeout: maxWaitMs, maximumAge: 0 },
    );

    // Mock yoki noodatiy brauzer callbackni sinxron chaqirsa ham watch ochiq
    // qolib ketmasin.
    if (finished) {
      geolocation.clearWatch(newWatchId);
      return;
    }
    watchId = newWatchId;
    timerId = setTimer(() => {
      if (best) finish();
      else fail("timeout");
    }, maxWaitMs);
  };

  geolocation.getCurrentPosition(
    (position) => {
      acceptPosition(position);
      if (!finished) startHighAccuracyWatch();
    },
    (error) => {
      const issue = normalizeLocationIssue(error);
      // Permission rad etilgan bo'lsa qayta prompt qilmaymiz. GPS hali tayyor
      // bo'lmasa yoki bir martalik so'rov timeout bo'lsa, watchPosition qolgan
      // vaqt davomida koordinata topishga urinadi.
      if (issue === "permission-denied") fail(issue);
      else startHighAccuracyWatch();
    },
    {
      enableHighAccuracy: false,
      timeout: initialTimeoutMs,
      // Keshdagi nuqta emas: endi yetib kelgan xodim hali "tashqarida" ko'rinib qolmasin
      maximumAge: 0,
    },
  );

  return { stop };
}

export function detectLocationPlatform(userAgent: string, standalone: boolean): LocationPlatform {
  if (/iPad|iPhone|iPod/i.test(userAgent)) return standalone ? "ios-pwa" : "ios-browser";
  if (/Android/i.test(userAgent)) return standalone ? "android-pwa" : "android-browser";
  return "other";
}

export function getLocationIssueContent(
  issue: LocationIssue,
  platform: LocationPlatform,
): LocationIssueContent {
  const c = (title: PlainKey, message: PlainKey, details: PlainKey[], canRetry = true): LocationIssueContent =>
    ({ title: t(title), message: t(message), details: details.map((d) => t(d)), canRetry });
  if (issue === "unsupported") return c("w.geo.unsupT", "w.geo.unsupM", ["w.geo.unsupD"], false);
  if (issue === "secure-context-required") return c("w.geo.httpsT", "w.geo.httpsM", ["w.geo.httpsD"], false);
  if (issue === "position-unavailable") return c("w.geo.unavT", "w.geo.unavM", ["w.geo.unavD1", "w.geo.unavD2"]);
  if (issue === "timeout") return c("w.geo.toT", "w.geo.toM", ["w.geo.toD1", "w.geo.toD2"]);
  if (platform === "ios-pwa") return c("w.geo.appT", "w.geo.iosPwaM", ["w.geo.iosPwaD1", "w.geo.iosPwaD2", "w.geo.iosPwaD3"]);
  if (platform === "ios-browser") return c("w.geo.safariT", "w.geo.safariM", ["w.geo.safariD1", "w.geo.safariD2"]);
  if (platform === "android-pwa") return c("w.geo.appT", "w.geo.andPwaM", ["w.geo.andPwaD1", "w.geo.chromeSiteD"]);
  if (platform === "android-browser") return c("w.geo.chromeT", "w.geo.chromeM", ["w.geo.chromeD1", "w.geo.chromeSiteD"]);
  return c("w.geo.deniedT", "w.geo.deniedM", ["w.geo.deniedD"]);
}
