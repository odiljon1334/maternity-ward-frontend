/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertCircle, BadgeCheck, Bus, Check, CheckCheck, Clock3, FileText, House, Info, Lock, Send,
  Stethoscope, Timer, TrafficCone, X, XCircle,
} from "lucide-react";
import dayjs from "dayjs";
import { noticeApi, photoThumbUrl } from "@/lib/api";
import { useAuthStore } from "@/stores/auth";
import { cn, getAvatarColor, getInitials, isSuperLike } from "@/lib/utils";
import { Topbar } from "@/components/layout/Topbar";
import { StatePanel } from "@/components/ui";

// ─── Dizayn konstantalari (StaffPlusPRO Kechikish xabarlari) ───────────────────

const REASONS: Record<string, { label: string; icon: React.ElementType }> = {
  TRAFFIC:   { label: "Yo'l tirband", icon: TrafficCone },
  TRANSPORT: { label: "Transport (taksi, avtobus)", icon: Bus },
  FAMILY:    { label: "Oilaviy sabab", icon: House },
  HEALTH:    { label: "Sog'liq", icon: Stethoscope },
  OTHER:     { label: "Boshqa sabab", icon: FileText },
};
const reasonOf = (r: string) => REASONS[r] ?? { label: r, icon: FileText };

const STATUS: Record<string, { label: string; cls: string }> = {
  PENDING:   { label: "Kutilmoqda", cls: "bg-[var(--warning-soft)] text-[var(--warning-strong)]" },
  APPROVED:  { label: "Uzrli", cls: "bg-[var(--success-soft)] text-[var(--success-strong)]" },
  REJECTED:  { label: "Rad etildi", cls: "bg-[var(--danger-soft)] text-[var(--danger-strong)]" },
  CANCELLED: { label: "Bekor qilindi", cls: "bg-[var(--bg-soft)] text-[var(--text-muted)]" },
};

const OY = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const dayLabel = (d: string) => {
  const k = dayjs().startOf("day").diff(dayjs(d).startOf("day"), "day");
  return k === 0 ? "Bugun" : k === 1 ? "Kecha" : `${dayjs(d).date()}-${OY[dayjs(d).month()]}`;
};
const agoLabel = (d: string) => {
  const m = dayjs().diff(dayjs(d), "minute");
  return m < 1 ? "hozir" : m < 60 ? `${m} daq oldin` : m < 1440 ? `${Math.floor(m / 60)} soat oldin` : `${Math.floor(m / 1440)} kun oldin`;
};

function Avatar({ emp, size = 40 }: { emp: any; size?: number }) {
  const name = emp?.fullName ?? "?";
  const src = emp?.photoUrl ? photoThumbUrl(emp.photoUrl) : undefined;
  return src ? (
    <img src={src} alt={name} className="flex-shrink-0 rounded-full object-cover" style={{ width: size, height: size }} loading="lazy" />
  ) : (
    <span className={cn("grid flex-shrink-0 place-items-center rounded-full font-semibold text-white", getAvatarColor(name))} style={{ width: size, height: size, fontSize: size * 0.34 }}>
      {getInitials(name)}
    </span>
  );
}

/** Raqam 0 dan sanab chiqadi (dizayn countUp) */
function CountUp({ value }: { value: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setV(value); return; }
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 700);
      setV(Math.round(value * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{v}</>;
}

function NoticeCard({ n, index, canReview, targetHospitalId }: { n: any; index: number; canReview: boolean; targetHospitalId?: string }) {
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<"" | "ok" | "no">("");
  const r = reasonOf(n.reason);
  const RIcon = r.icon;

  const mutation = useMutation({
    mutationFn: (decision: "APPROVED" | "REJECTED") => noticeApi.review(n.id, { decision, note: note.trim() || undefined }, targetHospitalId),
    onSuccess: (_d, decision) => {
      setLeaving(decision === "APPROVED" ? "ok" : "no");
      toast.success(decision === "APPROVED" ? `${n.employee?.fullName} — kechikish uzrli (≤${n.delayMinutes} daq)` : `${n.employee?.fullName} — xabar rad etildi`);
      // Karta chiqib ketish animatsiyasidan keyin ro'yxat yangilanadi
      setTimeout(() => qc.invalidateQueries({ queryKey: ["attendance-notices"] }), 600);
    },
    onError: (e: any) => {
      setError(e?.response?.data?.message ?? "Xatolik yuz berdi");
      qc.invalidateQueries({ queryKey: ["attendance-notices"] });
    },
  });

  return (
    <article
      className={cn(
        "card oc-row relative flex flex-col gap-3.5 overflow-hidden p-[18px] transition-[transform,opacity] duration-300",
        "before:absolute before:inset-y-0 before:left-0 before:w-[3px]",
        leaving === "ok" ? "before:bg-[var(--success)]" : leaving === "no" ? "before:bg-[var(--danger)]" : "before:bg-[var(--warning)]",
        leaving && "translate-y-2 scale-[.96] opacity-0 [transition-delay:350ms]",
      )}
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <div className="flex items-center gap-[11px]">
        <Avatar emp={n.employee} />
        <div className="min-w-0 flex-1">
          <b className="block truncate font-semibold">{n.employee?.fullName}</b>
          <small className="block truncate text-xs text-[var(--text-muted)]">{n.employee?.position?.name || "—"} · {n.employee?.department?.name || "—"}</small>
        </div>
        <span className="flex items-center gap-1 self-start whitespace-nowrap text-[11.5px] text-[var(--text-muted)]"><Send className="h-3 w-3" aria-hidden />{agoLabel(n.createdAt)}</span>
      </div>

      <div className="grid grid-cols-[auto_1fr] items-center gap-3.5 rounded-[16px] bg-[var(--bg-soft)] px-3.5 py-3">
        <div className="flex items-baseline gap-1">
          <b className="text-[30px] font-bold leading-none tabular-nums text-[var(--warning-strong)]"><CountUp value={n.delayMinutes} /></b>
          <span className="text-xs font-semibold text-[var(--text-muted)]">daqiqa</span>
        </div>
        <div className="flex min-w-0 flex-col gap-[3px] border-l border-[var(--border-hover)] pl-3.5 text-[13px]">
          <span className="flex items-center gap-[7px] font-semibold"><RIcon className="h-4 w-4 text-[var(--text-muted)]" aria-hidden />{r.label}</span>
          <small className="text-xs text-[var(--text-muted)]">Taxminiy kechikish · {dayLabel(n.workDate)}</small>
        </div>
      </div>

      {n.comment && <p className="px-0.5 text-[13px] leading-normal"><span className="text-[var(--text-muted)]">“</span>{n.comment}<span className="text-[var(--text-muted)]">”</span></p>}

      {canReview ? (
        <>
          <p className="flex gap-[7px] text-xs leading-relaxed text-[var(--text-muted)]">
            <Info className="mt-px h-3.5 w-3.5 flex-shrink-0 text-[var(--brand-strong)]" aria-hidden />
            <span>Tasdiqlansa, kelishdagi kechikishdan <b className="text-[var(--text-primary)]">ko&apos;pi bilan {n.delayMinutes} daqiqa</b> uzrli bo&apos;ladi. Ortig&apos;i va tushlikdan kechikish uzrsiz qoladi.</span>
          </p>
          <div className="flex flex-col gap-2">
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Izoh (ixtiyoriy) — xodimga boradi" aria-label={`${n.employee?.fullName} uchun izoh`} className="input-field !min-h-[38px] text-[13px]" />
            {error && (
              <div role="alert" className="flex items-center gap-1.5 rounded-[10px] bg-[var(--danger-soft)] px-2.5 py-2 text-[12.5px] text-[var(--danger-strong)]">
                <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" aria-hidden />{error}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={mutation.isPending || !!leaving} onClick={() => mutation.mutate("REJECTED")}
                className="btn-secondary !text-[var(--danger-strong)] hover:!bg-[var(--danger-soft)]">
                {mutation.isPending && mutation.variables === "REJECTED" ? <span className="h-[15px] w-[15px] animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--danger)]" /> : <><X className="h-4 w-4" />Rad etish</>}
              </button>
              <button type="button" disabled={mutation.isPending || !!leaving} onClick={() => mutation.mutate("APPROVED")}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--success)] px-4 text-sm font-semibold text-white transition-[filter] hover:brightness-105 disabled:opacity-60">
                {mutation.isPending && mutation.variables === "APPROVED" ? <span className="h-[15px] w-[15px] animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <><Check className="h-4 w-4" />Tasdiqlash</>}
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="flex items-center gap-1.5 rounded-[12px] border border-dashed border-[var(--border-hover)] px-3 py-2.5 text-xs text-[var(--text-muted)]">
          <Lock className="h-3.5 w-3.5" aria-hidden />Faqat direktor yoki administrator tasdiqlaydi
        </div>
      )}
    </article>
  );
}

export default function AttendanceNoticesPage() {
  const { user, selectedHospital } = useAuthStore();
  const targetHospitalId = isSuperLike(user?.role) ? selectedHospital?.id : undefined;
  const canReview = user?.role !== "DEPARTMENT_HEAD";
  const [view, setView] = useState<"PENDING" | "ALL">("PENDING");
  const [days, setDays] = useState(14);

  // Bitta so'rov: tanlangan davrdagi barcha xabarlar (backend ≤200 ta qaytaradi)
  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["attendance-notices", "ALL", days, targetHospitalId],
    queryFn: () => noticeApi.list({ days, targetHospitalId }),
    refetchInterval: 60_000,
  });
  const all: any[] = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const pending = all.filter((n) => n.status === "PENDING");
  const reviewed = all.filter((n) => n.status !== "PENDING")
    .sort((a, b) => dayjs(b.workDate).diff(dayjs(a.workDate)) || dayjs(b.createdAt).diff(dayjs(a.createdAt)));
  const groups = reviewed.reduce<Record<string, any[]>>((g, n) => ((g[dayLabel(n.workDate)] ??= []).push(n), g), {});
  const c = (s: string) => all.filter((n) => n.status === s).length;
  const excused = all.filter((n) => n.status === "APPROVED").reduce((a, n) => a + (n.delayMinutes ?? 0), 0);

  const summary = [
    { Icon: Clock3, tone: "bg-[var(--warning-soft)] text-[var(--warning-strong)]", v: c("PENDING"), l: "Kutilmoqda" },
    { Icon: BadgeCheck, tone: "bg-[var(--success-soft)] text-[var(--success-strong)]", v: c("APPROVED"), l: "Uzrli deb topildi" },
    { Icon: XCircle, tone: "bg-[var(--danger-soft)] text-[var(--danger-strong)]", v: c("REJECTED"), l: "Rad etildi" },
    { Icon: Timer, tone: "bg-[var(--brand-soft)] text-[var(--brand-strong)]", v: excused, l: "daqiqagacha uzr berildi" },
  ];

  return (
    <div className="min-h-screen">
      <Topbar title="Kechikish xabarlari" subtitle="Xodimlarning «Kechikaman» xabarlari — tasdiqlansa, kelishdagi kechikish uzrli hisoblanadi" />
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 p-4 lg:p-6">
        <section className="card flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-3">
          <div className="flex gap-1 rounded-[14px] bg-[var(--bg-soft)] p-1" role="tablist" aria-label="Ko'rinish">
            {([["PENDING", "Kutilmoqda"], ["ALL", "Barcha xabarlar"]] as const).map(([v, l]) => (
              <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)}
                className={cn("flex h-[34px] items-center gap-[7px] rounded-[10px] px-3.5 text-[13px] font-semibold transition-colors",
                  view === v ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-card" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]")}>
                {l}
                {v === "PENDING" && (
                  <em className={cn("grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] not-italic tabular-nums",
                    pending.length ? "bg-[var(--warning)] text-white" : "bg-[var(--border)] text-[var(--text-muted)]")}>{pending.length}</em>
                )}
              </button>
            ))}
          </div>
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Davr" className="input-field !w-auto">
            {[7, 14, 30, 90].map((d) => <option key={d} value={d}>So&apos;nggi {d} kun</option>)}
          </select>
        </section>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {summary.map(({ Icon, tone, v, l }) => (
            <div key={l} className="card flex items-center gap-3 px-4 py-3.5">
              <span className={cn("grid h-[38px] w-[38px] flex-shrink-0 place-items-center rounded-[12px]", tone)}><Icon className="h-[18px] w-[18px]" aria-hidden /></span>
              <div className="min-w-0">
                <b className="block text-[22px] font-bold leading-tight tabular-nums">{isLoading ? "—" : <CountUp value={v} />}</b>
                <small className="text-xs text-[var(--text-muted)]">{l}</small>
              </div>
            </div>
          ))}
        </div>

        {isError ? (
          <StatePanel kind="error" title="Xabarlarni yuklab bo'lmadi" description="Aloqani tekshirib, qayta urinib ko'ring." actionLabel="Qayta urinish" onAction={() => void refetch()} actionLoading={isFetching} />
        ) : isLoading ? (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-[repeat(auto-fill,minmax(330px,1fr))]">
            {[0, 1, 2].map((i) => <div key={i} className="card h-72 animate-pulse bg-[var(--bg-soft)]" />)}
          </div>
        ) : (
          <>
            {(view === "PENDING" || pending.length > 0) && (
              <div className="flex flex-col gap-3.5">
                <div className="mx-0.5 mt-1.5 flex items-baseline justify-between">
                  <h2 className="text-[15px] font-semibold">Ko&apos;rib chiqish kerak</h2>
                  {pending.length > 0 && <small className="text-xs text-[var(--text-muted)]">{pending.length} ta xabar</small>}
                </div>
                {pending.length ? (
                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-[repeat(auto-fill,minmax(330px,1fr))]">
                    {pending.map((n, i) => <NoticeCard key={n.id} n={n} index={i} canReview={canReview} targetHospitalId={targetHospitalId} />)}
                  </div>
                ) : (
                  <section className="card px-5 py-11 text-center">
                    <span className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-[18px] bg-[var(--success-soft)] text-[var(--success-strong)]"><CheckCheck className="h-[26px] w-[26px]" aria-hidden /></span>
                    <b className="block text-[15px] font-semibold">Hammasi ko&apos;rib chiqilgan</b>
                    <p className="mt-1 text-[13px] text-[var(--text-muted)]">Yangi «Kechikaman» xabari kelganda shu yerda paydo bo&apos;ladi.</p>
                  </section>
                )}
              </div>
            )}

            {view === "ALL" && (
              <div className="flex flex-col gap-3.5">
                <div className="mx-0.5 mt-1.5 flex items-baseline justify-between">
                  <h2 className="text-[15px] font-semibold">Ko&apos;rib chiqilganlar</h2>
                  <small className="text-xs text-[var(--text-muted)]">{reviewed.length} ta · so&apos;nggi {days} kun</small>
                </div>
                <section className="card overflow-hidden">
                  {reviewed.length ? (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[640px] text-left text-sm">
                        <thead>
                          <tr className="bg-[var(--bg-soft)] text-[11.5px] font-semibold text-[var(--text-muted)]">
                            <th className="px-[18px] py-[11px]">Xodim</th>
                            <th className="px-[18px] py-[11px]">Sabab</th>
                            <th className="px-[18px] py-[11px] text-right">Taxminiy</th>
                            <th className="px-[18px] py-[11px]">Holat</th>
                            <th className="hidden px-[18px] py-[11px] md:table-cell">Rahbar izohi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.entries(groups).map(([d, list]) => [
                            <tr key={`d${d}`}><td colSpan={5} className="border-t border-[var(--border)] bg-[var(--bg-soft)] px-[18px] py-2 text-[11.5px] font-bold uppercase tracking-[.06em] text-[var(--text-muted)]">{d}</td></tr>,
                            ...list.map((n) => {
                              const r = reasonOf(n.reason);
                              const RIcon = r.icon;
                              const st = STATUS[n.status] ?? STATUS.CANCELLED;
                              return (
                                <tr key={n.id} className="border-t border-[var(--border)] hover:bg-[var(--bg-soft)]">
                                  <td className="px-[18px] py-3">
                                    <div className="flex items-center gap-2.5">
                                      <Avatar emp={n.employee} size={32} />
                                      <div>
                                        <b className="block whitespace-nowrap font-semibold">{n.employee?.fullName}</b>
                                        <small className="whitespace-nowrap text-xs text-[var(--text-muted)]">{dayjs(n.createdAt).format("HH:mm")} da yuborgan</small>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="px-[18px] py-3">
                                    <span className="flex items-center gap-[7px] whitespace-nowrap"><RIcon className="h-4 w-4 text-[var(--text-muted)]" aria-hidden />{r.label}</span>
                                    {n.comment && <small className="block max-w-[240px] truncate text-xs text-[var(--text-muted)]" title={n.comment}>{n.comment}</small>}
                                  </td>
                                  <td className="whitespace-nowrap px-[18px] py-3 text-right font-semibold tabular-nums">{n.delayMinutes} daq</td>
                                  <td className="px-[18px] py-3">
                                    <span className={cn("whitespace-nowrap rounded-full px-[9px] py-[3px] text-[11.5px] font-semibold", st.cls)}>{st.label}</span>
                                    {n.reviewedAt && <small className="mt-[3px] block whitespace-nowrap text-xs text-[var(--text-muted)]">{dayjs(n.reviewedAt).format("HH:mm")}</small>}
                                  </td>
                                  <td className="hidden max-w-[260px] px-[18px] py-3 text-[12.5px] text-[var(--text-muted)] md:table-cell">
                                    {n.reviewNote ? <span className="text-[var(--text-primary)]">{n.reviewNote}</span> : n.status === "CANCELLED" ? "Xodim o'zi bekor qildi" : "—"}
                                  </td>
                                </tr>
                              );
                            }),
                          ])}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="px-5 py-11 text-center text-[13px] text-[var(--text-muted)]">Bu davrda ko&apos;rib chiqilgan xabar yo&apos;q</p>
                  )}
                </section>
              </div>
            )}
          </>
        )}

        <section className="card flex items-center gap-2.5 px-4 py-3 text-[12.5px] leading-normal text-[var(--text-muted)]">
          <Send className="h-[18px] w-[18px] flex-shrink-0 text-[var(--shift-day)]" aria-hidden />
          <p>Yangi xabar rahbarlarga <b className="font-semibold text-[var(--text-primary)]">Telegram</b> va push orqali ham boradi. Telegramdagi «Tasdiqlash / Rad etish» tugmasi bosilsa, bu yerda ham darhol yangilanadi — kim birinchi bossa, o&apos;shaniki o&apos;tadi.</p>
        </section>
      </div>
    </div>
  );
}
