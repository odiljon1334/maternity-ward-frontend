/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import { toast } from "sonner";
import {
  AlertCircle, Baby, Ban, Check, Hourglass, MessageSquareQuote, Palmtree, Plus, Send, Thermometer, UserRound, WalletMinimal, X, type LucideIcon,
} from "lucide-react";
import { leaveApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useConfirmation } from "@/components/ui";
import { EmployeeScreen } from "@/components/employee/EmployeeScreen";
import { ECard, Sheet } from "@/components/employee/ui";
import { NoticeSheet } from "@/components/employee/NoticeSheet";
import { RequestsActions, RequestsFeed } from "@/components/employee/RequestsFeed";
import { t, tn, useT, type PlainKey } from "@/lib/i18n";

const LT: Record<string, [PlainKey, LucideIcon, string]> = {
  VACATION: ["leave.vacation", Palmtree, "bg-[var(--brand-soft)] text-[var(--brand-strong)]"],
  SICK: ["leave.sick", Thermometer, "bg-[oklch(95%_.03_350)] text-[oklch(50%_.12_350)] dark:bg-[oklch(32%_.04_350)] dark:text-[oklch(86%_.06_350)]"],
  MATERNITY: ["leave.maternity", Baby, "bg-[oklch(95%_.03_300)] text-[oklch(48%_.11_300)] dark:bg-[oklch(32%_.05_300)] dark:text-[oklch(86%_.06_300)]"],
  UNPAID: ["leave.unpaid", WalletMinimal, "bg-[var(--bg-soft)] text-[var(--text-primary)]"],
  PERSONAL: ["leave.personal", UserRound, "bg-[var(--warning-soft)] text-[var(--warning-strong)]"],
};
const ST: Record<string, [PlainKey, LucideIcon, string]> = {
  PENDING: ["status.pending", Hourglass, "bg-[var(--warning-soft)] text-[var(--warning-strong)]"],
  APPROVED: ["status.approved", Check, "bg-[var(--success-soft)] text-[var(--success-strong)]"],
  REJECTED: ["status.rejected", X, "bg-[var(--danger-soft)] text-[var(--danger-strong)]"],
  CANCELLED: ["status.cancelled", Ban, "bg-[var(--bg-soft)] text-[var(--text-muted)]"],
};
const TABS: [string, PlainKey][] = [["", "w.lv.tabAll"], ["PENDING", "w.lv.tabPending"], ["APPROVED", "w.lv.tabApproved"], ["REJECTED", "w.lv.tabRejected"], ["CANCELLED", "w.lv.tabCancelled"]];
const dmy = (d: any) => dayjs(d).format("DD.MM.YYYY");
const nDays = (a: any, b: any) => dayjs(b).startOf("day").diff(dayjs(a).startOf("day"), "day") + 1;

function NextLeave({ list }: { list: any[] }) {
  useT();
  const today = dayjs().startOf("day");
  const a = list.filter((q) => q.status === "APPROVED" && !dayjs(q.endDate).isBefore(today, "day")).sort((x, y) => +new Date(x.startDate) - +new Date(y.startDate))[0];
  const [w, setW] = useState(0);
  const on = a ? !dayjs(a.startDate).isAfter(today, "day") : false;
  const tot = a ? nDays(a.startDate, a.endDate) : 0;
  const n = a ? (on ? nDays(today, a.endDate) : dayjs(a.startDate).diff(today, "day")) : 0;
  const pct = a ? (on ? (nDays(a.startDate, today) / tot) * 100 : Math.max(6, 100 - Math.min(100, (n / 30) * 100))) : 0;
  useEffect(() => { const tm = setTimeout(() => setW(pct), 80); return () => clearTimeout(tm); }, [pct]);
  if (!a) return null;
  return (
    <ECard delay={40} className="flex flex-col gap-3 border-0 bg-[linear-gradient(135deg,var(--brand),oklch(48%_.08_215))] text-white">
      <div className="flex items-start justify-between gap-2.5">
        <div><small className="text-xs opacity-80">{t(on ? "w.lv.onLeave" : "w.lv.nextLeave")}</small><b className="mt-0.5 block text-[20px] font-semibold tracking-[-.01em]">{LT[a.type] ? t(LT[a.type][0]) : a.type}</b><small className="text-xs opacity-80">{dmy(a.startDate)} – {dmy(a.endDate)} · {tn("unit.days", tot)}</small></div>
        <div className="text-right"><b className="block text-[30px] font-semibold leading-none tabular-nums">{n}</b><small className="text-xs opacity-80">{t(on ? "w.lv.daysLeft" : "w.lv.daysUntil")}</small></div>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/20"><i className="block h-full rounded-full bg-white transition-[width] duration-[1100ms] ease-[cubic-bezier(.2,.8,.2,1)]" style={{ width: `${w}%` }} /></div>
      <div className="flex justify-between text-xs opacity-85"><span>{t(on ? "w.lv.started" : "attendance.today")}</span><span>{on ? dmy(a.endDate) : dmy(a.startDate)}</span></div>
    </ECard>
  );
}

function NewLeave({ open, onClose, existing, onDone }: { open: boolean; onClose: () => void; existing: any[]; onDone: (id?: string) => void }) {
  useT();
  const today = dayjs().format("YYYY-MM-DD");
  const [type, setType] = useState("VACATION");
  const [sd, setSd] = useState(dayjs().add(7, "day").format("YYYY-MM-DD"));
  const [ed, setEd] = useState(dayjs().add(13, "day").format("YYYY-MM-DD"));
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (open) { setType("VACATION"); setSd(dayjs().add(7, "day").format("YYYY-MM-DD")); setEd(dayjs().add(13, "day").format("YYYY-MM-DD")); setReason(""); setErr(null); } }, [open]);
  const n = sd && ed ? nDays(sd, ed) : 0;
  const ov = existing.find((q) => ["PENDING", "APPROVED"].includes(q.status) && !dayjs(q.startDate).isAfter(ed, "day") && !dayjs(q.endDate).isBefore(sd, "day"));
  const bad = !sd || !ed ? "" : n < 1 ? t("w.lv.errBefore") : n > 365 ? t("w.lv.errMax")
    : ov ? t(ov.status === "PENDING" ? "w.lv.errPending" : "w.lv.errApproved") : "";
  const m = useMutation({
    mutationFn: () => leaveApi.create({ type, startDate: sd, endDate: ed, reason: reason.trim() || undefined }),
    onSuccess: (r: any) => { toast.success(t("w.lv.sent")); navigator.vibrate?.(12); onDone(r?.id); },
    onError: (e: any) => setErr(e?.response?.data?.message ?? t("w.netErr")),
  });
  return (
    <Sheet open={open} onClose={onClose} title={t("w.lv.newTitle")}>
      <form className="flex flex-col gap-3.5" noValidate onSubmit={(e) => { e.preventDefault(); if (n > 0 && !bad) { setErr(null); m.mutate(); } }}>
        <div>
          <span className="mb-1.5 block text-[12.5px] font-semibold">{t("w.lv.type")}</span>
          <div role="radiogroup" aria-label={t("w.lv.type")} className="grid grid-cols-3 gap-1.5">
            {Object.entries(LT).map(([k, [l, I]]) => (
              <label key={k} className={cn("relative flex cursor-pointer flex-col items-center gap-[5px] rounded-[14px] border px-1.5 py-2.5 text-center text-xs font-semibold transition active:scale-[.96] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--brand)]",
                type === k ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-strong)]" : "border-[var(--border)]")}>
                <input type="radio" name="lt" value={k} checked={type === k} onChange={() => setType(k)} className="absolute opacity-0" /><I className="h-5 w-5" />{t(l)}
              </label>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[12.5px] font-semibold">{t("w.lv.start")}<input type="date" min={today} value={sd} onChange={(e) => { setSd(e.target.value); if (ed < e.target.value) setEd(e.target.value); }} className="input-field mt-1.5 !h-[46px] text-sm font-normal" /></label>
          <label className="text-[12.5px] font-semibold">{t("w.lv.end")}<input type="date" min={sd || today} value={ed} onChange={(e) => setEd(e.target.value)} className="input-field mt-1.5 !h-[46px] text-sm font-normal" /></label>
        </div>
        <div className={cn("flex items-center gap-3 rounded-[14px] px-3.5 py-3 text-[13px] transition-colors", bad ? "bg-[var(--danger-soft)] text-[var(--danger-strong)]" : "bg-[var(--bg-soft)]")}>
          {bad ? <><AlertCircle className="h-4 w-4 flex-none" /><span>{bad}</span></> : (
            <><b className="min-w-7 text-[20px] font-semibold tabular-nums">{n || "—"}</b>
              <div>{t("w.lv.duration")}<small className="block text-xs text-[var(--text-muted)]">{n ? `${dmy(sd)} – ${dmy(ed)}${n >= 7 ? ` · ${t("w.lv.weeks", { n: Math.floor(n / 7) })}${n % 7 ? ` ${tn("unit.days", n % 7)}` : ""}` : ""}` : t("leaveNew.pickDates")}</small></div></>
          )}
        </div>
        <label className="text-[12.5px] font-semibold">{t("w.lv.reason")} <span className="font-medium text-[var(--text-muted)]">{t("w.optional")}</span>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder={t("w.lv.reasonPh")} className="input-field mt-1.5 !h-[76px] resize-none py-2.5 text-sm font-normal" />
        </label>
        {err && <p role="alert" className="flex items-center gap-1.5 text-[12.5px] text-[var(--danger-strong)]"><AlertCircle className="h-[15px] w-[15px]" />{err}</p>}
        <button type="submit" disabled={!n || !!bad || m.isPending} className="flex h-[52px] items-center justify-center gap-2 rounded-[16px] bg-[var(--brand)] text-[15px] font-semibold text-white disabled:opacity-60">
          {m.isPending ? <span className="h-[18px] w-[18px] animate-spin rounded-full border-[2.5px] border-white/35 border-t-white" /> : <Send className="h-[18px] w-[18px]" />}
          {t(m.isPending ? "w.sending" : "w.sendRequest")}
        </button>
      </form>
    </Sheet>
  );
}

function LeavesInner() {
  useT();
  const qc = useQueryClient();
  const { confirm } = useConfirmation();
  const hl = useSearchParams().get("highlight");
  const [f, setF] = useState("");
  const [open, setOpen] = useState(false);
  const [lateOpen, setLateOpen] = useState(false);
  const [fresh, setFresh] = useState<string | null>(hl);
  // Hammasi bitta so'rovda olinadi — tablar soni va "keyingi ta'til" shundan hisoblanadi
  const { data, isLoading } = useQuery({ queryKey: ["my-leaves", "ALL"], queryFn: () => leaveApi.my({ status: "ALL", limit: 100 }) });
  const all: any[] = useMemo(() => ((data as any)?.records ?? []), [data]);
  const list = all.filter((q) => !f || q.status === f).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  const cancel = useMutation({
    mutationFn: (id: string) => leaveApi.cancel(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["my-leaves"] }); toast.success(t("w.lv.cancelled")); },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? t("w.lv.cancelFail")),
  });
  useEffect(() => { if (!fresh) return; const tm = setTimeout(() => document.getElementById(`lv-${fresh}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 300); return () => clearTimeout(tm); }, [fresh, data]);
  const addBtn = (
    <button type="button" onClick={() => setOpen(true)} className="flex h-[42px] items-center gap-1.5 rounded-[14px] bg-[var(--text-primary)] px-3.5 text-[13.5px] font-semibold text-[var(--bg-card)]">
      <Plus className="h-[17px] w-[17px]" />{t("w.lv.new")}
    </button>
  );

  return (
    <EmployeeScreen title={t("nav.requests")}>
      <RequestsActions onLate={() => setLateOpen(true)} onLeave={() => setOpen(true)} />
      <RequestsFeed />
      <h2 className="-mb-1 px-1 text-[13px] font-semibold text-[var(--text-muted)]">{t("w.lv.title")}</h2>
      <NextLeave list={all} />
      <div role="tablist" aria-label={t("w.lv.byStatus")} className="oc-row -mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0" style={{ animationDelay: "80ms" }}>
        {TABS.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={f === k} onClick={() => setF(k)}
            className={cn("flex h-9 flex-none items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-semibold transition-colors", f === k ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-card)]" : "border-[var(--border)] bg-[var(--bg-card)]")}>
            {t(l)}<em className={cn("grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] not-italic tabular-nums", f === k ? "bg-white/15" : "bg-[var(--bg-soft)]")}>{all.filter((q) => !k || q.status === k).length}</em>
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-2.5" aria-live="polite">
        {isLoading ? [0, 1, 2].map((i) => <div key={i} className="h-[150px] animate-pulse rounded-[22px] bg-[var(--bg-soft)]" />)
          : list.length ? list.map((q, i) => {
            const lt = LT[q.type], s = ST[q.status], n = nDays(q.startDate, q.endDate), TI = lt?.[1] ?? Palmtree, SI = s?.[1] ?? Hourglass;
            const typeName = lt ? t(lt[0]) : q.type;
            return (
              <ECard key={q.id} id={`lv-${q.id}`} delay={i * 50} className={cn("flex flex-col gap-2.5", fresh === q.id && "emp-new")} onAnimationEnd={() => fresh === q.id && setFresh(null)}>
                <div className="flex items-center gap-3">
                  <span className={cn("grid h-[42px] w-[42px] flex-none place-items-center rounded-[14px]", lt?.[2] ?? "bg-[var(--bg-soft)]")}><TI className="h-5 w-5" /></span>
                  <div className="min-w-0 flex-1"><b className="block font-semibold">{typeName}</b><small className="text-[12.5px] tabular-nums text-[var(--text-muted)]">{n === 1 ? dmy(q.startDate) : `${dmy(q.startDate)} – ${dmy(q.endDate)}`} · {tn("unit.days", n)}</small></div>
                  <span className={cn("inline-flex items-center gap-[5px] whitespace-nowrap rounded-full px-[9px] py-1 text-[11.5px] font-semibold", s?.[2])}><SI className="h-[13px] w-[13px]" />{s ? t(s[0]) : q.status}</span>
                </div>
                {q.status !== "CANCELLED" && (
                  <div aria-label={t("w.lv.steps")} className="grid grid-cols-3 gap-1 text-[11px]">
                    {[[t("w.lv.stepSent"), "ok"], [t("w.lv.stepReview"), q.status === "PENDING" ? "run" : "ok"], [t(q.status === "REJECTED" ? "status.rejected" : "w.lv.stepDecision"), q.status === "APPROVED" ? "ok" : q.status === "REJECTED" ? "bad" : ""]].map(([l, k]) => (
                      <div key={l} className={cn("flex flex-col gap-[5px]", k ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]")}>
                        <i className={cn("h-1 rounded-full", k === "ok" ? "bg-[var(--success)]" : k === "bad" ? "bg-[var(--danger)]" : k === "run" ? "emp-prun" : "bg-[var(--border)]")} />{l}
                      </div>
                    ))}
                  </div>
                )}
                {q.reason && <p className="text-[13px] leading-normal"><span className="text-[var(--text-muted)]">{t("w.lv.noteLabel")}</span> {q.reason}</p>}
                {q.reviewNote && (
                  <div className="flex gap-2.5 rounded-[14px] bg-[var(--bg-soft)] px-3 py-2.5 text-[13px] leading-snug">
                    <MessageSquareQuote className="mt-0.5 h-4 w-4 flex-none text-[var(--text-muted)]" /><div><b className="block text-[11.5px] font-semibold text-[var(--text-muted)]">{t("w.lv.managerNote")}</b>{q.reviewNote}</div>
                  </div>
                )}
                <div className="flex items-center justify-between text-[11.5px] text-[var(--text-muted)]">
                  <span>{t("w.lv.sentAt", { date: dmy(q.createdAt) })}</span>
                  {q.status === "PENDING" && (
                    <button type="button" disabled={cancel.isPending}
                      onClick={() => void confirm({ title: t("w.lv.cancelQ"), description: `${typeName} · ${dmy(q.startDate)}${n > 1 ? ` – ${dmy(q.endDate)}` : ""}. ${t("w.lv.cancelHint")}`, confirmLabel: t("common.cancel"), cancelLabel: t("common.close"), tone: "danger" }).then((ok) => ok && cancel.mutate(q.id))}
                      className="flex items-center gap-[5px] rounded-[10px] px-2 py-1.5 text-[12.5px] font-semibold text-[var(--danger-strong)] hover:bg-[var(--danger-soft)]"><X className="h-3.5 w-3.5" />{t("common.cancel")}</button>
                  )}
                </div>
              </ECard>
            );
          }) : (
            <ECard className="flex flex-col items-center gap-2 px-4 py-[30px] text-center">
              <span className="grid h-[42px] w-[42px] place-items-center rounded-[14px] bg-[var(--bg-soft)] text-[var(--text-muted)]"><Palmtree className="h-5 w-5" /></span>
              <b className="font-semibold">{t("w.lv.empty")}</b>
              <p className="text-[13px] text-[var(--text-muted)]">{t(f ? "w.lv.emptyFilter" : "w.lv.emptyAll")}</p>
              {!f && <div className="mt-1.5">{addBtn}</div>}
            </ECard>
          )}
      </div>
      <NoticeSheet open={lateOpen} onClose={() => setLateOpen(false)} />
      <NewLeave open={open} onClose={() => setOpen(false)} existing={all} onDone={(id) => { setOpen(false); setF(""); if (id) setFresh(id); qc.invalidateQueries({ queryKey: ["my-leaves"] }); }} />
    </EmployeeScreen>
  );
}

export default function MyLeavesPage() {
  return <Suspense fallback={null}><LeavesInner /></Suspense>;
}
