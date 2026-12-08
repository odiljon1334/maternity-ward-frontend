/* eslint-disable @next/next/no-img-element */
"use client";
import dayjs from "dayjs";
import { t, useT } from "@/lib/i18n";
import { dayMonth, monthName } from "@/lib/i18n/format";

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarOff, ImageOff, RefreshCw } from "lucide-react";
import { hikvisionApi, photoThumbUrl } from "@/lib/api";
import { cn, getAvatarColor, getInitials } from "@/lib/utils";
import { CAT_META, CAT_OF, dayKey, hhmm, leavePeriods, useMonthsAttendance, yearMonths, type Cat, type DayRecord } from "./year-attendance";

const card = "card flex min-w-0 flex-col gap-3.5 px-[22px] py-5";
const fmtDay = (k: string) => dayMonth(dayjs(k));

// ─── Yillik davomat: har bir katak — bitta kun ────────────────────────────────
export function YearCalendar({ employeeId, year }: { employeeId: string; year: number }) {
  useT();
  const { records, isLoading } = useMonthsAttendance(employeeId, yearMonths(year));

  const { weeks, monthCols, counts, lateMin } = useMemo(() => {
    const byDay = new Map<string, DayRecord>();
    for (const r of records) byDay.set(dayKey(r), r);
    const jan1 = new Date(year, 0, 1);
    const start = new Date(jan1);
    start.setDate(1 - ((jan1.getDay() + 6) % 7)); // dushanbadan
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const weeks: { key: string; inYear: boolean; future: boolean; cat?: Cat; rec?: DayRecord; date: Date }[][] = [];
    const monthCols: { col: number; label: string }[] = [];
    const counts: Record<string, number> = {};
    let lateMin = 0;
    for (let d = new Date(start), w = 0; d.getFullYear() <= year; w++) {
      const col = [];
      for (let i = 0; i < 7; i++, d.setDate(d.getDate() + 1)) {
        const date = new Date(d);
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
        const inYear = date.getFullYear() === year;
        if (inYear && date.getDate() === 1) monthCols.push({ col: w, label: monthName(date.getMonth() + 1).slice(0, 3) });
        const rec = inYear ? byDay.get(key) : undefined;
        const cat = rec ? CAT_OF[rec.status] : undefined;
        if (cat) counts[cat] = (counts[cat] ?? 0) + 1;
        if (cat === "L") lateMin += rec?.lateMinutes ?? 0;
        col.push({ key, inYear, future: date > today, cat, rec, date });
      }
      weeks.push(col);
    }
    return { weeks, monthCols, counts, lateMin };
  }, [records, year]);

  const c = (k: Cat) => counts[k] ?? 0;
  const onTime = Math.round((c("P") / (c("P") + c("L") + c("A") || 1)) * 100);
  const summary = [
    [t("attendance.present"), c("P") + c("L")],
    [t("attendance.late"), `${c("L")} · ${t("m.pf.lateMin", { n: lateMin })}`],
    [t("attendance.absent"), c("A")],
    [t("m.pf2.1"), c("V") + c("S")],
    [t("m.pf.onTime"), `${onTime}%`],
  ] as const;

  return (
    <section className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">{t("m.pf.yearTitle")}</h3>
          <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">{t("m.pf.cellHint")}</p>
        </div>
        <span className="text-[12.5px] text-[var(--text-muted)]">{t("m.lf9.1", { year })}</span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {summary.map(([l, v]) => (
          <div key={l} className="rounded-[14px] bg-[var(--bg-soft)] px-3.5 py-3">
            <span className="block text-[12.5px] text-[var(--text-muted)]">{l}</span>
            <b className={cn("text-2xl font-semibold tabular-nums tracking-tight", isLoading && "animate-pulse opacity-50")}>{isLoading ? "—" : v}</b>
          </div>
        ))}
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="grid min-w-[760px] grid-cols-[28px_minmax(0,1fr)] gap-x-2">
          <span />
          <div className="relative mb-1.5 h-4 text-[11px] text-[var(--text-muted)]">
            {monthCols.map((m) => (
              <span key={m.label} className="absolute" style={{ left: `${(m.col / weeks.length) * 100}%` }}>{m.label}</span>
            ))}
          </div>
          <div className="grid grid-rows-7 gap-[3px] text-[10.5px] text-[var(--text-muted)]">
            {[t("m.f12.1"), "", t("m.f12.2"), "", t("m.f12.3"), "", ""].map((l, i) => <span key={i} className="flex items-center leading-none">{l}</span>)}
          </div>
          <div className="grid grid-flow-col grid-rows-7 gap-[3px]" style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }}>
            {weeks.flat().map((d) => {
              const meta = d.cat && d.cat !== "F" ? CAT_META[d.cat] : null;
              const tip = d.inYear
                ? `${dayMonth(dayjs(d.date))} · ${meta ? meta.label : d.cat === "F" ? t("m.att.scheduled") : d.future ? t("m.ya.future") : t("m.ya.noData")}${d.rec?.checkIn ? ` · ${hhmm(d.rec.checkIn)}–${hhmm(d.rec.checkOut) || "…"}` : ""}${d.rec?.lateMinutes ? ` · ${t("m.ya.lateMin", { n: d.rec.lateMinutes })}` : ""}`
                : undefined;
              return (
                <i
                  key={d.key}
                  title={tip}
                  className={cn(
                    "aspect-square rounded-[4px]",
                    !d.inYear ? "invisible" : meta ? meta.cls : d.future || d.cat === "F" ? "border border-dashed border-[var(--border)]" : "bg-[var(--bg-soft)] opacity-60",
                    isLoading && d.inYear && "animate-pulse",
                  )}
                />
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-x-3.5 gap-y-1.5 text-xs text-[var(--text-muted)]">
        {Object.values(CAT_META).map((m) => (
          <span key={m.label} className="flex items-center gap-1.5"><i className={cn("h-2.5 w-2.5 rounded-[3px]", m.cls)} />{m.label}</span>
        ))}
      </div>
    </section>
  );
}

// ─── Ta'tillar ────────────────────────────────────────────────────────────────
export function LeavesSection({ employeeId, year }: { employeeId: string; year: number }) {
  useT();
  const { records, isLoading } = useMonthsAttendance(employeeId, yearMonths(year));
  const periods = useMemo(() => leavePeriods(records), [records]);
  return (
    <section className={card}>
      <div>
        <h3 className="text-base font-semibold">{t("m.pf.leaves")}</h3>
        <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">{t("m.pf.leavesSub", { year })}</p>
      </div>
      {isLoading ? (
        <div className="h-16 animate-pulse rounded-[14px] bg-[var(--bg-soft)]" />
      ) : periods.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-8 text-center text-[13px] text-[var(--text-muted)]">
          <CalendarOff className="h-6 w-6" aria-hidden />
          {t("m.pf.noLeaves")}
        </div>
      ) : (
        <div className="flex flex-col">
          {periods.map((p) => (
            <div key={p.start} className="flex items-center justify-between gap-3 border-b border-[var(--border)] py-3 last:border-b-0">
              <span className="min-w-0">
                <b className="block font-semibold">{p.label}</b>
                <span className="text-[12.5px] text-[var(--text-muted)]">{fmtDay(p.start)} — {fmtDay(p.end)}</span>
              </span>
              <span className="whitespace-nowrap rounded-full bg-[var(--bg-soft)] px-[9px] py-[3px] text-[11.5px] font-semibold tabular-nums text-[var(--text-muted)]">{t("m.pf.days", { n: p.days })}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ─── Terminal rasmlari: har bir terminalga yuborilgan rasm holati ──────────────
const STATE: Record<string, { label: string; cls: string }> = {
  DELIVERED: { get label() { return t("m.pf.delivered"); }, cls: "bg-[var(--success-soft)] text-[var(--success-strong)]" },
  ERROR: { get label() { return t("m.pf.error"); }, cls: "bg-[var(--danger-soft)] text-[var(--danger-strong)]" },
  WAITING: { get label() { return t("m.pf.waiting"); }, cls: "bg-[var(--warning-soft)] text-[var(--warning-strong)]" },
  ACTIVE: { get label() { return t("m.pf.active"); }, cls: "bg-[var(--brand-soft)] text-[var(--brand-strong)]" },
};

export function TerminalPhotosSection({ employeeId, hospitalId, fullName }: { employeeId: string; hospitalId: string; fullName: string }) {
  useT();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["person-delivery-errors", hospitalId, employeeId],
    queryFn: () => hikvisionApi.personDeliveryPeople(hospitalId, employeeId, "ALL"),
    enabled: !!hospitalId,
    refetchInterval: (query) =>
      query.state.data?.employees.some((e) => e.deliveries.some((d) => ["WAITING", "ACTIVE"].includes(d.state))) ? 5000 : false,
  });
  const retry = useMutation({
    mutationFn: (id: string) => hikvisionApi.retryPersonDelivery(hospitalId, id),
    onSettled: () => {
      void q.refetch();
      void qc.invalidateQueries({ queryKey: ["person-deliveries", hospitalId] });
    },
  });
  const emp = q.data?.employees.find((e) => e.id === employeeId) ?? q.data?.employees[0];
  const items = emp?.deliveries ?? [];

  return (
    <section className={card}>
      <div>
        <h3 className="text-base font-semibold">{t("m.pf.photos")}</h3>
        <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">{t("m.pf.photosSub")}</p>
      </div>
      {q.isLoading ? (
        <div className="h-24 animate-pulse rounded-[14px] bg-[var(--bg-soft)]" />
      ) : q.isError ? (
        <p className="text-[13px] text-[var(--danger-strong)]">{t("m.pf.loadFail")}</p>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-8 text-center text-[13px] text-[var(--text-muted)]">
          <ImageOff className="h-6 w-6" aria-hidden />
          {emp?.photoUrl ? t("m.pf.noTerm") : t("m.pf.noPhoto")}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((d) => {
            const st = STATE[d.state] ?? { label: d.state, cls: "bg-[var(--bg-soft)] text-[var(--text-muted)]" };
            const src = photoThumbUrl(d.photoUrl ?? emp?.photoUrl ?? null);
            return (
              <div key={d.id} className="flex gap-3 rounded-[14px] border border-[var(--border)] p-2.5">
                {src ? (
                  <img src={src} alt={fullName} className="h-[72px] w-[60px] flex-shrink-0 rounded-[10px] object-cover" loading="lazy" />
                ) : (
                  <span className={cn("grid h-[72px] w-[60px] flex-shrink-0 place-items-center rounded-[10px] text-lg font-semibold text-white", getAvatarColor(fullName))}>
                    {getInitials(fullName)}
                  </span>
                )}
                <div className="flex min-w-0 flex-col gap-1">
                  <b className="truncate text-[13.5px] font-semibold">{d.terminalName}</b>
                  <span className="text-xs text-[var(--text-muted)]">{t("m.pf.termId", { id: d.employeeNo || "—" })}</span>
                  <span className={cn("self-start rounded-full px-2 py-0.5 text-[11px] font-semibold", st.cls)}>{st.label}</span>
                  {d.state === "ERROR" && (
                    <>
                      {d.lastError && <span className="line-clamp-2 text-[11px] text-[var(--danger-strong)]">{d.lastError}</span>}
                      <button
                        type="button"
                        onClick={() => retry.mutate(d.id)}
                        disabled={retry.isPending}
                        className="inline-flex items-center gap-1 self-start text-xs font-semibold text-[var(--brand-strong)] hover:underline disabled:opacity-50"
                      >
                        <RefreshCw className={cn("h-3 w-3", retry.isPending && retry.variables === d.id && "animate-spin")} aria-hidden /> {t("m.pf.resend")}
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
