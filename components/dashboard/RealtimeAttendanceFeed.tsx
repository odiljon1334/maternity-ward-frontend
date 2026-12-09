/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { t, useT } from "@/lib/i18n";

import { useEffect, useMemo, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { API_ORIGIN, photoThumbUrl } from "@/lib/api";
import { cn, getInitials, getAvatarColor } from "@/lib/utils";
import { LogIn, LogOut, WifiOff } from "lucide-react";
import dayjs from "dayjs";

/** Kartochkada saqlanadigan hodisalar soni */
const MAX_EVENTS = 25;

interface AttendanceEvent {
  id: string;
  action: "CHECK_IN" | "CHECK_OUT";
  /** Qaysi kasalxonaga tegishli — SUPER_ADMIN uchun filtrlash kaliti */
  hospitalId?: string | null;
  at?: string;
  employee: {
    id: string;
    fullName: string;
    photoUrl?: string | null;
    department?: string | null;
    position?: string | null;
  };
  lateMinutes?: number;
  earlyLeaveMin?: number;
  status?: string;
}

/**
 * "hozirgina" / "5 daq oldin" — soat yonida QO'SHIMCHA izoh sifatida.
 *
 * ⚠️ 1 soatdan oshganda bo'sh qaytaradi: aks holda soat ikki marta
 * chiqib qolardi ("18:31 18:31").
 */
function relTime(iso?: string): string {
  if (!iso) return "";
  const diffSec = Math.max(0, dayjs().diff(dayjs(iso), "second"));
  if (diffSec < 45) return "hozirgina";
  const min = Math.round(diffSec / 60);
  if (min < 60) return t("m.f3.1", { min });
  return "";
}

/**
 * Dashboard `overview.todayAttendances` yozuvlarini tasma hodisalariga o'giradi.
 * Bitta davomat yozuvi ikkita hodisa berishi mumkin: keldi va ketdi.
 */
function normalizeInitial(records?: any[]): AttendanceEvent[] {
  if (!Array.isArray(records)) return [];
  const out: AttendanceEvent[] = [];

  for (const r of records) {
    const employee = {
      id: r.employeeId ?? r.id,
      fullName: r.employeeName ?? r.employee?.fullName ?? "—",
      photoUrl: r.photoUrl ?? r.employee?.photoUrl ?? null,
      department: r.department ?? r.employee?.department?.name ?? null,
      position: r.position ?? r.employee?.position?.name ?? null,
    };
    if (r.checkIn) {
      out.push({
        id: `${r.id}-CHECK_IN`,
        action: "CHECK_IN",
        at: r.checkIn,
        employee,
        lateMinutes: r.lateMinutes ?? 0,
        status: r.status,
      });
    }
    if (r.checkOut) {
      out.push({
        id: `${r.id}-CHECK_OUT`,
        action: "CHECK_OUT",
        at: r.checkOut,
        employee,
        earlyLeaveMin: r.earlyLeaveMin ?? 0,
        status: r.status,
      });
    }
  }

  // Eng yangisi tepada
  return out
    .sort((a, b) => dayjs(b.at).valueOf() - dayjs(a.at).valueOf())
    .slice(0, MAX_EVENTS);
}

/**
 * Dashboarddagi jonli "Keldi / Ketdi" tasmasi.
 *
 * Backend har bir check-in/check-out da `attendance:event` yuboradi
 * (/live-location namespace, live-map bilan bir xil ulanish).
 * Polling yo'q — ma'lumot o'zi keladi.
 */
export default function RealtimeAttendanceFeed({
  initialEvents,
  hospitalId,
}: {
  /** Sahifa ochilganda ko'rsatiladigan bugungi davomat yozuvlari */
  initialEvents?: any[];
  /**
   * Tanlangan kasalxona (SUPER_ADMIN uchun).
   *
   * ⚠️ SUPER_ADMIN socket'da 'super-admins' xonasiga qo'shiladi va u yerga
   * BARCHA kasalxonalar hodisasi keladi. Bu bo'lmasa boshqa shifoxonaning
   * kirdi-chiqdisi shu kartochkada ko'rinib qolardi.
   */
  hospitalId?: string;
}) {
  useT();
  const seeded = useMemo(() => normalizeInitial(initialEvents), [initialEvents]);
  const [events, setEvents] = useState<AttendanceEvent[]>(seeded);
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  // Vaqt yozuvlari ("hozirgina") o'z-o'zidan yangilanishi uchun
  const [, forceTick] = useState(0);

  // Boshlang'ich ro'yxat kechroq kelsa (so'rov tugagach) — o'rnatamiz.
  // Socket orqali kelgan yangi hodisalar ustiga yozib yubormaslik uchun
  // faqat tasma bo'sh bo'lganda to'ldiriladi.
  useEffect(() => {
    if (seeded.length) {
      setEvents((prev) => (prev.length ? prev : seeded));
    }
  }, [seeded]);

  useEffect(() => {
    const timer = setInterval(() => forceTick((t) => t + 1), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!API_ORIGIN) return;

    const socket = io(`${API_ORIGIN}/live-location`, {
      transports: ["polling", "websocket"],
      withCredentials: true,
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      socket.emit("join:admin", {});
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("connect_error", () => setConnected(false));

    socket.on("attendance:event", (ev: AttendanceEvent) => {
      // Boshqa kasalxona hodisasini ko'rsatmaymiz
      if (hospitalId && ev.hospitalId && ev.hospitalId !== hospitalId) return;

      setEvents((prev) => {
        // Bir hodisa ikki marta kelib qolmasligi uchun
        if (prev.some((p) => p.id === ev.id)) return prev;
        return [ev, ...prev].slice(0, MAX_EVENTS);
      });
    });

    return () => {
      socket.off("attendance:event");
      socket.disconnect();
      socketRef.current = null;
    };
  }, [hospitalId]);

  // Kasalxona almashtirilganda eski hodisalar qolib ketmasligi kerak
  useEffect(() => {
    setEvents(seeded);
  }, [hospitalId]); // eslint-disable-line react-hooks/exhaustive-deps

  const summary = useMemo(() => {
    const today = dayjs().format("YYYY-MM-DD");
    const todays = events.filter((e) => !e.at || dayjs(e.at).format("YYYY-MM-DD") === today);
    return {
      in: todays.filter((e) => e.action === "CHECK_IN").length,
      out: todays.filter((e) => e.action === "CHECK_OUT").length,
    };
  }, [events]);

  return (
    <div className="card flex min-w-0 flex-col gap-3.5 px-[22px] py-5">
      {/* Sarlavha + ulanish holati */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">{t("m.rt.title")}</h3>
          <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)] tabular-nums">
            {t("m.rt.sub", { in: summary.in, out: summary.out })}
          </p>
        </div>
        <span
          role="status"
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold",
            connected ? "text-[var(--success)]" : "text-[var(--text-muted)]",
          )}
        >
          {connected ? (
            <span className="h-[7px] w-[7px] rounded-full bg-[var(--success)] motion-safe:animate-pulse" />
          ) : (
            <WifiOff className="h-3.5 w-3.5" aria-hidden />
          )}
          {t(connected ? "m.rt.live" : "m.rt.waiting")}
        </span>
      </div>

      {/* Hodisalar tasmasi */}
      <div className="flex max-h-[262px] flex-col gap-0.5 overflow-y-auto pr-1">
        {events.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-soft)]">
              <LogIn className="w-4 h-4 text-[var(--text-muted)]" />
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              {t("m.rt.empty")}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] opacity-70">
              {t("m.rt.emptySub")}
            </p>
          </div>
        )}

        {events.map((ev) => {
          const isIn = ev.action === "CHECK_IN";
          const late = (ev.lateMinutes ?? 0) > 0;
          const early = (ev.earlyLeaveMin ?? 0) > 0;
          const thumb = photoThumbUrl(ev.employee.photoUrl);

          return (
            <div
              key={ev.id}
              className="flex items-center gap-2.5 rounded-xl px-1.5 py-2 transition-colors hover:bg-[var(--bg-soft)]"
            >
              <div className="h-[34px] w-[34px] flex-shrink-0 overflow-hidden rounded-full">
                {thumb ? (
                  <img
                    src={thumb}
                    alt={ev.employee.fullName}
                    className="w-full h-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <div
                    className={cn(
                      "w-full h-full flex items-center justify-center text-xs font-semibold text-white",
                      getAvatarColor(ev.employee.fullName)
                    )}
                  >
                    {getInitials(ev.employee.fullName)}
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <p className="truncate font-semibold">
                  {ev.employee.fullName}
                </p>
                <p className="truncate text-xs text-[var(--text-muted)]">
                  {ev.employee.department ?? "—"}
                  {late && <span className="ml-1 text-[var(--warning-strong)]">{t("m.f3.2", { lateMinutes: ev.lateMinutes })}</span>}
                  {early && <span className="ml-1 text-[var(--danger-strong)]">{t("m.f3.3", { earlyLeaveMin: ev.earlyLeaveMin })}</span>}
                </p>
              </div>

              <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
                <span
                  className={cn(
                    "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-[9px] py-[3px] text-[11.5px] font-semibold",
                    !isIn
                      ? "bg-[var(--danger-soft)] text-[var(--danger-strong)]"
                      : late
                      ? "bg-[var(--warning-soft)] text-[var(--warning-strong)]"
                      : "bg-[var(--success-soft)] text-[var(--success-strong)]"
                  )}
                >
                  {isIn ? <LogIn className="h-3 w-3" aria-hidden /> : <LogOut className="h-3 w-3" aria-hidden />}
                  {t(isIn ? (late ? "attendance.late" : "attendance.present") : "m.rt.left")}
                </span>
                <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
                  {ev.at ? dayjs(ev.at).format("HH:mm") : ""}
                  {relTime(ev.at) && (
                    <span className="ml-1 opacity-60">{relTime(ev.at)}</span>
                  )}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
