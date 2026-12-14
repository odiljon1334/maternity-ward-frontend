/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { BadgeCheck, Building2, CalendarDays, Clock3, Hash, LogIn, Phone, X } from "lucide-react";
import { ministryApi, photoThumbUrl, photoUrl } from "@/lib/api";
import { t, tn, useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Ava } from "@/components/panel/ui";

/** Xodim rasmi; rasm yo'q yoki yuklanmasa — bosh harflar */
export function Photo({ name, url, size = 34, full, ring, className }: { name: string; url?: string | null; size?: number; full?: boolean; ring?: string; className?: string }) {
  const [bad, setBad] = useState(false);
  const src = full ? photoUrl(url) : photoThumbUrl(url);
  const box = { width: size, height: size, boxShadow: ring ? `0 0 0 2px var(--bg-card), 0 0 0 4px ${ring}` : undefined };
  if (!src || bad) return <span className={cn("inline-grid flex-shrink-0 rounded-full", className)} style={box}><Ava name={name} size={size} /></span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" loading="lazy" onError={() => setBad(true)} className={cn("flex-shrink-0 rounded-full bg-[var(--bg-soft)] object-cover", className)} style={box} />;
}

const PRESENT = ["PRESENT", "LATE", "LATE_EARLY", "EARLY_LEAVE"];
const hm = (d?: string | null) => (d ? dayjs(d).format("HH:mm") : "—");
const dur = (min: number) => (min < 60 ? t("m.lf3.1", { totalLateMin: min }) : min % 60 ? t("m.g10.x.e.hm", { h: Math.floor(min / 60), m: min % 60 }) : t("m.g10.x.e.h", { h: min / 60 }));

/** Kun kvadrati rangi: keldi / kechikdi / kelmadi / dam yoki grafiksiz */
function dayTone(x: any, isToday: boolean): [string, string] {
  if (PRESENT.includes(x.status)) return x.lateMinutes > 0 ? ["var(--warning-strong)", t("m.g10.x.e.lgLate")] : ["var(--success-strong)", t("m.g10.x.e.lgPresent")];
  if (x.schedule === "WORKING" && !isToday) return ["var(--danger-strong)", t("m.g10.x.e.lgAbsent")];
  if (x.schedule === "WORKING") return ["var(--border-strong)", t("m.g10.x.e.waiting")];
  return ["var(--bg-soft)", t("m.g10.x.e.lgOff")];
}

/** Bugungi holat: matn va rang */
function todayState(p: any): { tone: string; soft: string; text: string } {
  const td = p.today;
  if (PRESENT.includes(td.status)) return { tone: "var(--success-strong)", soft: "var(--success-soft)", text: t("m.g10.x.e.came", { v: hm(td.checkIn) }) };
  if (td.dayOff) return { tone: "var(--text-muted)", soft: "var(--bg-soft)", text: t("m.g10.x.e.dayOff") };
  if (!td.shift) return { tone: "var(--text-muted)", soft: "var(--bg-soft)", text: t("m.g10.x.e.noShift") };
  const late = dayjs().diff(dayjs(td.shift.start), "minute");
  return late > 0
    ? { tone: "var(--danger-strong)", soft: "var(--danger-soft)", text: t("m.g10.x.e.absentFor", { v: dur(late) }) }
    : { tone: "var(--warning-strong)", soft: "var(--warning-soft)", text: t("m.g10.x.e.waiting") };
}

function Ring({ pct, color, size = 52 }: { pct: number; color: string; size?: number }) {
  const r = size / 2 - 5, c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} className="-rotate-90" aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--bg-soft)" strokeWidth="6" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(pct, 100) / 100)} className="transition-[stroke-dashoffset] duration-700" />
    </svg>
  );
}

/** O'ng tomondan chiqadigan xodim kartasi (vazirlik — faqat ko'rish) */
export function EmployeeSheet({ id, date, onClose }: { id: string | null; date: string; onClose: () => void }) {
  useT();
  const { data, isLoading, isError } = useQuery({ queryKey: ["ministry-employee", id, date], queryFn: () => ministryApi.employeeProfile(id!, { date }), enabled: !!id });
  const p = data as any;
  const st = p?.today ? todayState(p) : null;
  const m = p?.month ?? {};
  const rate = m.workDays ? Math.round((m.present / m.workDays) * 100) : 0;
  const todayKey = dayjs().format("YYYY-MM-DD");
  return (
    <DialogPrimitive.Root open={!!id} onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ui-dialog-backdrop" />
        <DialogPrimitive.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[460px] flex-col overflow-hidden border-l border-[var(--border)] bg-[var(--bg-card)] shadow-[var(--shadow-dialog)] outline-none [animation:emp-sheet-in_.32s_cubic-bezier(.2,.8,.2,1)]">
          <DialogPrimitive.Title className="sr-only">{p?.fullName ?? t("m.g10.x.e.title")}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">{t("m.g10.x.e.title")}</DialogPrimitive.Description>
          <DialogPrimitive.Close aria-label={t("m.pv6.8")} className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-[var(--bg-card)]/80 text-[var(--text-muted)] backdrop-blur hover:bg-[var(--bg-soft)]"><X className="h-4 w-4" /></DialogPrimitive.Close>
          {isError ? <p className="p-8 text-center text-[var(--text-muted)]">{t("m.g10.x.e.fail")}</p> : isLoading || !st ? (
            <div className="flex flex-col gap-4 p-6"><div className="h-40 animate-pulse rounded-[20px] bg-[var(--bg-soft)]" /><div className="h-24 animate-pulse rounded-[16px] bg-[var(--bg-soft)]" /><div className="h-32 animate-pulse rounded-[16px] bg-[var(--bg-soft)]" /></div>
          ) : (
            <div className="flex-1 overflow-y-auto">
              {/* Hero: holat rangidagi yorug'lik ustida katta rasm */}
              <div className="relative px-6 pb-5 pt-8 text-center" style={{ background: `radial-gradient(120% 90% at 50% 0%, ${st!.soft}, transparent 70%)` }}>
                <Photo name={p.fullName} url={p.photoUrl} size={104} full ring={st!.tone} className="mx-auto" />
                <h3 className="mt-4 text-[19px] font-semibold leading-tight">{p.fullName}</h3>
                <p className="mt-1 text-[13px] text-[var(--text-muted)]">{p.position?.name} · {p.department?.name}</p>
                <span className="mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-semibold" style={{ background: st!.soft, color: st!.tone }}>
                  <i className="h-2 w-2 rounded-full" style={{ background: st!.tone }} />{st!.text}
                </span>
                {p.phone && (
                  <a href={`tel:${p.phone.replace(/[^+\d]/g, "")}`} className="btn-secondary mx-auto mt-4 !h-[38px] w-fit gap-2"><Phone className="h-4 w-4 text-[var(--brand-strong)]" /><span className="tabular-nums">{p.phone}</span></a>
                )}
              </div>

              <div className="flex flex-col gap-4 px-5 pb-6">
                {/* Ma'lumotlar */}
                <dl className="grid grid-cols-2 gap-2 text-[12.5px]">
                  {([
                    [Building2, t("m.g10.1"), p.hospital?.name],
                    [Clock3, t("m.g10.x.e.shift"), p.today.shift ? `${p.today.shift.name} · ${hm(p.today.shift.start)}–${p.today.shift.endTime}` : p.today.dayOff ? t("m.g10.x.e.dayOff") : t("m.g10.x.e.noShift")],
                    [CalendarDays, t("m.g10.x.e.hired"), p.hiredAt ? dayjs(p.hiredAt).format("DD.MM.YYYY") : "—"],
                    [LogIn, t("m.g10.x.e.lastIn"), p.lastCheckInAt ? dayjs(p.lastCheckInAt).format("DD.MM · HH:mm") : t("m.g10.x.e.never")],
                    ...(p.employeeNo ? [[Hash, t("m.g10.x.e.no"), p.employeeNo]] : []),
                  ] as [typeof Hash, string, string][]).map(([I, l, v]) => (
                    <div key={l} className="min-w-0 rounded-[14px] bg-[var(--bg-soft)] px-3 py-2.5">
                      <dt className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]"><I className="h-3.5 w-3.5" />{l}</dt>
                      <dd className="mt-0.5 truncate font-semibold">{v}</dd>
                    </div>
                  ))}
                </dl>

                {/* Shu oy */}
                <section className="rounded-[18px] border border-[var(--border)] p-4">
                  <h4 className="mb-3 flex items-center justify-between text-xs font-semibold uppercase tracking-[.06em] text-[var(--text-muted)]">{t("m.g10.x.e.month")}<BadgeCheck className="h-4 w-4" /></h4>
                  <div className="flex items-center gap-4">
                    <div className="relative grid place-items-center">
                      <Ring pct={rate} size={72} color={rate < 85 ? "var(--danger-strong)" : rate < 93 ? "var(--warning-strong)" : "var(--success-strong)"} />
                      <b className="absolute text-[15px] tabular-nums">{m.workDays ? `${rate}%` : "—"}</b>
                    </div>
                    <div className="grid flex-1 grid-cols-2 gap-x-3 gap-y-2 text-[12.5px]">
                      {([[t("m.g10.x.e.present"), `${m.present ?? 0} / ${m.workDays ?? 0}`, ""], [t("m.g10.x.e.absentDays"), m.absent ?? 0, (m.absent ?? 0) > 0 ? "text-[var(--danger-strong)]" : ""], [t("m.g10.x.e.late"), tn("m.pl.times", m.late ?? 0), (m.late ?? 0) > 0 ? "text-[var(--warning-strong)]" : ""], [t("m.g10.x.e.lateMin"), dur(m.lateMinutes ?? 0), (m.lateMinutes ?? 0) > 0 ? "text-[var(--warning-strong)]" : ""]] as const).map(([l, v, c]) => (
                        <div key={l}><small className="block text-[11px] text-[var(--text-muted)]">{l}</small><b className={cn("text-[15px] tabular-nums", c)}>{v}</b></div>
                      ))}
                    </div>
                  </div>
                </section>

                {/* Oxirgi 14 kun */}
                <section className="rounded-[18px] border border-[var(--border)] p-4">
                  <h4 className="mb-3 text-xs font-semibold uppercase tracking-[.06em] text-[var(--text-muted)]">{t("m.g10.x.e.days")}</h4>
                  <div className="grid grid-cols-7 gap-1.5">
                    {(p.days ?? []).map((x: any) => {
                      const [c, l] = dayTone(x, x.date === todayKey);
                      return (
                        <div key={x.date} title={`${dayjs(x.date).format("DD.MM")} — ${l}${x.checkIn ? ` · ${hm(x.checkIn)}` : ""}${x.lateMinutes ? ` (+${x.lateMinutes})` : ""}`}
                          className={cn("flex aspect-square flex-col items-center justify-center rounded-[10px] text-[10.5px] font-semibold", x.date === todayKey && "ring-2 ring-[var(--brand)] ring-offset-1 ring-offset-[var(--bg-card)]")}
                          style={{ background: c, color: c === "var(--bg-soft)" || c === "var(--border-strong)" ? "var(--text-muted)" : "#fff" }}>
                          <span>{dayjs(x.date).format("D")}</span>
                          {x.checkIn && <span className="text-[9px] font-medium opacity-90">{hm(x.checkIn)}</span>}
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
                    {([["var(--success-strong)", "m.g10.x.e.lgPresent"], ["var(--warning-strong)", "m.g10.x.e.lgLate"], ["var(--danger-strong)", "m.g10.x.e.lgAbsent"], ["var(--bg-soft)", "m.g10.x.e.lgOff"]] as const).map(([c, k]) => (
                      <span key={k} className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-[3px] border border-[var(--border)]" style={{ background: c }} />{t(k)}</span>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
