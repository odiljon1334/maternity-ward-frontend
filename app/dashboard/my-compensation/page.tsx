/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import { toast } from "sonner";
import {
  AlertCircle, Award, BadgeCheck, Banknote, BellRing, Check, ChevronDown, FileCheck, FileSignature, FileText, Gavel, HandCoins, Hourglass,
  Info, MessageSquareText, Scale, Send, Target, Trophy, X, type LucideIcon,
} from "lucide-react";
import { authApi, compensationApi } from "@/lib/api";
import { cn, groupThousands } from "@/lib/utils";
import { useConfirmation } from "@/components/ui";
import { EmployeeScreen } from "@/components/employee/EmployeeScreen";
import { ECard, MonthNav, Sheet } from "@/components/employee/ui";
import { t, useT, type PlainKey } from "@/lib/i18n";

const LB: Record<string, [PlainKey, LucideIcon, string, 1 | -1]> = {
  CONTRACTUAL_KPI_BONUS: ["w.cmp.kpi", Target, "bg-[var(--success-soft)] text-[var(--success-strong)]", 1],
  ONE_TIME_AWARD: ["w.cmp.award", Award, "bg-[var(--warning-soft)] text-[var(--warning-strong)]", 1],
  DISCIPLINARY_FINE: ["w.cmp.fineCase", Gavel, "bg-[var(--danger-soft)] text-[var(--danger-strong)]", -1],
  OTHER_LAWFUL_DEDUCTION: ["w.cmp.lawful", Scale, "bg-[var(--bg-soft)] text-[var(--text-primary)]", -1],
};
const SL: Record<string, [PlainKey, string, LucideIcon]> = {
  PENDING_EXPLANATION: ["w.cmp.stExpl", "w", MessageSquareText],
  PENDING_APPROVAL: ["w.cmp.stAppr", "w", Hourglass],
  PENDING_ACKNOWLEDGEMENT: ["w.cmp.stAck", "w", FileSignature],
  APPROVED: ["w.cmp.stApproved", "g", Check],
  REJECTED: ["w.cmp.stRejected", "r", X],
  REQUESTED: ["w.cmp.stRequested", "w", Send],
  PAID: ["w.cmp.stPaid", "b", BadgeCheck],
};
const CS: Record<string, string> = {
  w: "bg-[var(--warning-soft)] text-[var(--warning-strong)]", g: "bg-[var(--success-soft)] text-[var(--success-strong)]", r: "bg-[var(--danger-soft)] text-[var(--danger-strong)]",
  n: "bg-[var(--bg-soft)] text-[var(--text-muted)]", b: "bg-[oklch(94%_.03_250)] text-[oklch(46%_.11_255)] dark:bg-[oklch(32%_.05_255)] dark:text-[oklch(86%_.06_255)]",
};
const sum = (v: number) => groupThousands(Math.round(v));
const num = (s: string) => Number(String(s).replace(/\D/g, "")) || 0;
const Pill = ({ k }: { k: string }) => { const s = SL[k], I = s?.[2] ?? Info; return <span className={cn("inline-flex w-fit items-center gap-[5px] rounded-full px-[9px] py-1 text-[11.5px] font-semibold", CS[s?.[1] ?? "n"])}><I className="h-[13px] w-[13px]" />{s ? t(s[0]) : k}</span>; };
const Sec = ({ icon: I, color, title, count }: { icon: LucideIcon; color: string; title: string; count: number }) => (
  <h2 className="oc-row mt-1 flex items-center gap-2 text-[15px] font-semibold"><I className="h-[18px] w-[18px]" style={{ color }} />{title}{count > 0 && <em className="ml-auto text-[12.5px] font-medium not-italic text-[var(--text-muted)]">{t("w.count", { n: count })}</em>}</h2>
);

function Advance({ month, year, base, used, onDone }: { month: number; year: number; base: number; used: number; onDone: () => void }) {
  useT();
  const [am, setAm] = useState("");
  const [note, setNote] = useState("");
  const [w, setW] = useState(false);
  useEffect(() => { setW(false); const tm = setTimeout(() => setW(true), 60); return () => clearTimeout(tm); }, [month, year]);
  const now = dayjs(), idx = year * 12 + month, ci = now.year() * 12 + now.month() + 1;
  const allowed = idx === ci || idx === ci + 1;
  const left = Math.max(0, base - used), v = num(am);
  const msg = v > base ? t("w.cmp.errOverBase") : v > left ? t("w.cmp.errOverLeft") : "";
  const m = useMutation({
    mutationFn: () => compensationApi.requestMyAdvance({ month, year, amount: v, note: note.trim() }),
    onSuccess: () => { setAm(""); setNote(""); toast.success(t("w.cmp.advSent")); onDone(); },
    onError: (e: any) => toast.error(e?.response?.data?.message || t("w.sch.notSent")),
  });
  return (
    <ECard delay={60} className="flex flex-col gap-3.5">
      <div className="flex items-center gap-2 text-[15px] font-semibold"><HandCoins className="h-[18px] w-[18px]" />{t("w.cmp.askAdvance")}</div>
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between"><small className="text-[12.5px] text-[var(--text-muted)]">{t("w.cmp.canTake")}</small><b className="text-[20px] font-semibold tabular-nums">{sum(left)} {t("unit.som")}</b></div>
        <div className="flex h-2 overflow-hidden rounded-full bg-[var(--bg-soft)]">
          <i className="block h-full bg-[var(--warning)] transition-[width] duration-[900ms]" style={{ width: w && base ? `${(used / base) * 100}%` : 0 }} />
          <i className="block h-full bg-[repeating-linear-gradient(-45deg,var(--brand)_0_4px,oklch(70%_.07_200)_4px_8px)] transition-[width] duration-300" style={{ width: base ? `${(Math.min(v, left) / base) * 100}%` : 0 }} />
        </div>
        <div className="flex gap-3 whitespace-nowrap text-[11.5px] text-[var(--text-muted)]"><span><i className="mr-1 inline-block h-2 w-2 rounded-[2px] bg-[var(--warning)]" />{t("w.cmp.taken", { sum: sum(used) })}</span><span className="ml-auto">{t("w.cmp.limit", { sum: sum(base) })}</span></div>
      </div>
      {allowed ? (
        <>
          <div className="relative">
            <input value={am} onChange={(e) => { const x = num(e.target.value); setAm(x ? sum(x) : ""); }} inputMode="numeric" placeholder="0" aria-label={t("w.cmp.amount")}
              className="input-field !h-[54px] !pr-14 !text-[22px] font-semibold tabular-nums" />
            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-semibold text-[var(--text-muted)]">{t("unit.som")}</span>
          </div>
          <div className="flex gap-1.5">
            {([["25%", 0.25], ["50%", 0.5], [t("w.cmp.max"), 1]] as const).map(([l, k]) => (
              <button key={l} type="button" onClick={() => setAm(sum(Math.floor((left * k) / 10000) * 10000))} className="h-[34px] flex-1 rounded-[11px] border border-[var(--border)] bg-[var(--bg-card)] text-[12.5px] font-semibold active:scale-[.96]">{l}</button>
            ))}
          </div>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder={t("w.cmp.notePh")} aria-label={t("w.cmp.noteA11y")} className="input-field" />
          <p aria-live="polite" className={cn("flex min-h-[18px] items-center gap-1.5 text-[12.5px]", msg ? "text-[var(--danger-strong)]" : "text-[var(--text-muted)]")}>
            {msg ? <><AlertCircle className="h-[15px] w-[15px]" />{msg}</> : v ? t("w.cmp.remains", { sum: sum(left - v) }) : ""}
          </p>
          <button type="button" disabled={!v || !!msg || m.isPending} onClick={() => m.mutate()} className="flex h-[50px] w-full items-center justify-center gap-2 rounded-[15px] bg-[var(--brand)] text-[15px] font-semibold text-white disabled:opacity-50">
            {m.isPending ? <span className="h-[18px] w-[18px] animate-spin rounded-full border-[2.5px] border-white/35 border-t-white" /> : <Send className="h-[18px] w-[18px]" />}{t(m.isPending ? "w.sending" : "w.sendRequest")}
          </button>
        </>
      ) : <p className="flex items-center gap-1.5 text-[12.5px] text-[var(--text-muted)]"><Info className="h-[15px] w-[15px]" />{t("w.cmp.onlyCur")}</p>}
    </ECard>
  );
}

export default function MyCompensationPage() {
  useT();
  const qc = useQueryClient();
  const { confirm } = useConfirmation();
  const now = dayjs();
  const [month, setMonth] = useState(now.month() + 1);
  const [year, setYear] = useState(now.year());
  const [ex, setEx] = useState<any>(null);
  const [exText, setExText] = useState("");
  const params = { month, year };
  const adjQ = useQuery({ queryKey: ["my-adjustments", params], queryFn: () => compensationApi.myAdjustments(params) });
  const advQ = useQuery({ queryKey: ["my-advances", params], queryFn: () => compensationApi.myAdvances(params) });
  const { data: profile } = useQuery({ queryKey: ["auth-profile"], queryFn: () => authApi.profile() });
  const adj = (adjQ.data ?? []) as any[], adv = (advQ.data ?? []) as any[];
  const base = Number((profile as any)?.employee?.baseSalary ?? 0);
  const used = adv.filter((a) => a.status !== "REJECTED").reduce((s, a) => s + Number(a.paidAmount ?? a.approvedAmount ?? a.requestedAmount ?? 0), 0);
  const waiting = adj.filter((a) => a.status === "PENDING_EXPLANATION" || a.status === "PENDING_ACKNOWLEDGEMENT").length;
  const inv = () => { qc.invalidateQueries({ queryKey: ["my-adjustments"] }); qc.invalidateQueries({ queryKey: ["my-advances"] }); };
  const exM = useMutation({
    mutationFn: () => compensationApi.submitExplanation(ex.id, exText.trim()),
    onSuccess: () => { setEx(null); inv(); toast.success(t("w.cmp.explSent")); },
    onError: (e: any) => toast.error(e?.response?.data?.message || t("common.sendFailed")),
  });
  const ack = async (a: any) => {
    const ok = await confirm({ title: t("w.cmp.ackQ"), description: t("w.cmp.ackBody", { order: a.orderNumber || t("w.cmp.noNumber") }), confirmLabel: t("w.cmp.ackBtn"), cancelLabel: t("common.cancel") });
    if (!ok) return;
    try { await compensationApi.acknowledgeAdjustment(a.id); inv(); toast.success(t("w.cmp.ackDone")); } catch (e: any) { toast.error(e?.response?.data?.message || t("w.cmp.ackFail")); }
  };
  const step = (on: boolean, run: boolean) => (run ? "text-[var(--text-primary)] [&>i]:bg-[var(--warning)]" : on ? "text-[var(--text-primary)] [&>i]:bg-[var(--success)]" : "text-[var(--text-muted)] [&>i]:bg-[var(--border)]");
  const act = "flex h-11 items-center justify-center gap-[7px] rounded-[13px] bg-[var(--text-primary)] text-[13.5px] font-semibold text-[var(--bg-card)]";

  return (
    <EmployeeScreen title={t("more.comp")} subtitle={t("w.cmp.subtitle")} backHref="/dashboard/more"
      action={<MonthNav month={month} year={year} max={{ month: now.month() === 11 ? 1 : now.month() + 2, year: now.month() === 11 ? now.year() + 1 : now.year() }} onChange={(m, y) => { setMonth(m); setYear(y); }} />}>
      {waiting > 0 && (
        <button type="button" onClick={() => document.getElementById("comp-adj")?.scrollIntoView({ behavior: "smooth" })}
          className="emp-attn oc-row flex w-full items-center gap-3 rounded-[18px] bg-[var(--warning-soft)] px-3.5 py-3 text-left text-[var(--warning-strong)]">
          <BellRing className="h-5 w-5 flex-none" /><div className="flex-1"><b className="block text-sm font-semibold">{t("w.cmp.waiting", { n: waiting })}</b><span className="text-[12.5px]">{t("w.cmp.waitingSub")}</span></div><ChevronDown className="h-5 w-5" />
        </button>
      )}

      <Advance month={month} year={year} base={base} used={used} onDone={inv} />

      <div id="comp-adj"><Sec icon={Trophy} color="var(--warning)" title={t("w.cmp.adjTitle")} count={adj.length} /></div>
      <div className="flex flex-col gap-2.5">
        {adjQ.isLoading ? [0, 1].map((i) => <div key={i} className="h-[120px] animate-pulse rounded-[22px] bg-[var(--bg-soft)]" />)
          : adjQ.isError ? <ECard className="flex flex-col items-center gap-1.5 py-5 text-center text-[13px] text-[var(--danger-strong)]">{t("w.cmp.loadFail")}<button type="button" onClick={() => void adjQ.refetch()} className="font-semibold underline">{t("common.retry")}</button></ECard>
          : adj.length ? adj.map((a, i) => {
            const lb = LB[a.type], TI = lb?.[1] ?? Scale, sign = lb?.[3] ?? 1, v = Number(a.approvedAmount ?? a.proposedAmount ?? 0), fine = a.type === "DISCIPLINARY_FINE";
            return (
              <ECard key={a.id} delay={i * 50} className="flex flex-col gap-2.5">
                <div className="flex items-center gap-3">
                  <span className={cn("grid h-[42px] w-[42px] flex-none place-items-center rounded-[14px]", lb?.[2] ?? "bg-[var(--bg-soft)]")}><TI className="h-5 w-5" /></span>
                  <div className="min-w-0 flex-1"><b className="block font-semibold">{lb ? t(lb[0]) : a.type}</b><small className="text-[12.5px] text-[var(--text-muted)]">{t(["PENDING_EXPLANATION", "PENDING_APPROVAL"].includes(a.status) ? "w.cmp.proposed" : "w.cmp.sum")}</small></div>
                  <span className={cn("whitespace-nowrap font-semibold tabular-nums", sign > 0 ? "text-[var(--success-strong)]" : "text-[var(--danger-strong)]")}>{sign > 0 ? "+" : "−"}{sum(v)}</span>
                </div>
                {a.reason && <p className="text-[13px] leading-snug">{a.reason}</p>}
                {fine && (
                  <div className="grid grid-cols-3 gap-1 text-[10.5px] leading-tight">
                    <div className={cn("flex flex-col gap-[5px] [&>i]:h-1 [&>i]:rounded-full", step(true, a.status === "PENDING_EXPLANATION"))}><i />{t("w.cmp.stepExpl")}</div>
                    <div className={cn("flex flex-col gap-[5px] [&>i]:h-1 [&>i]:rounded-full", step(["APPROVED", "REJECTED", "PENDING_ACKNOWLEDGEMENT"].includes(a.status), a.status === "PENDING_APPROVAL"))}><i />{t("w.cmp.stepDecision")}</div>
                    <div className={cn("flex flex-col gap-[5px] [&>i]:h-1 [&>i]:rounded-full", step(a.status === "APPROVED", a.status === "PENDING_ACKNOWLEDGEMENT"))}><i />{t("w.cmp.stepAck")}</div>
                  </div>
                )}
                <Pill k={a.status} />
                {a.orderNumber && <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]"><FileText className="h-3.5 w-3.5" />{t("w.cmp.order", { n: a.orderNumber })}</div>}
                {a.status === "PENDING_EXPLANATION" && <button type="button" className={act} onClick={() => { setEx(a); setExText(""); }}><MessageSquareText className="h-4 w-4" />{t("w.cmp.giveExpl")}</button>}
                {a.status === "PENDING_ACKNOWLEDGEMENT" && <button type="button" className={act} onClick={() => void ack(a)}><FileCheck className="h-4 w-4" />{t("w.cmp.ackOrder")}</button>}
              </ECard>
            );
          }) : <ECard className="flex flex-col items-center gap-1.5 px-3.5 py-5 text-center text-[13px] text-[var(--text-muted)]"><Trophy className="h-[26px] w-[26px] text-[var(--border)]" />{t("w.cmp.noAdj")}</ECard>}
      </div>

      <Sec icon={HandCoins} color="var(--success)" title={t("w.cmp.myAdv")} count={adv.length} />
      <div className="flex flex-col gap-2.5">
        {advQ.isLoading ? <div className="h-[70px] animate-pulse rounded-[22px] bg-[var(--bg-soft)]" />
          : adv.length ? adv.map((a, i) => (
            <ECard key={a.id} delay={i * 50} className="flex items-center gap-3">
              <span className="grid h-[42px] w-[42px] flex-none place-items-center rounded-[14px] bg-[var(--success-soft)] text-[var(--success-strong)]"><Banknote className="h-5 w-5" /></span>
              <div className="flex min-w-0 flex-1 flex-col gap-1"><b className="truncate font-semibold">{a.note || t("w.cmp.adv")}</b><Pill k={a.status} /></div>
              <span className="whitespace-nowrap font-semibold tabular-nums">{sum(Number(a.paidAmount ?? a.approvedAmount ?? a.requestedAmount ?? 0))}</span>
            </ECard>
          )) : <ECard className="flex flex-col items-center gap-1.5 px-3.5 py-5 text-center text-[13px] text-[var(--text-muted)]"><HandCoins className="h-[26px] w-[26px] text-[var(--border)]" />{t("w.cmp.noAdv")}</ECard>}
      </div>

      <Sheet open={!!ex} onClose={() => setEx(null)} title={t("w.cmp.sendExpl")}>
        {ex && (
          <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); if (exText.trim()) exM.mutate(); }}>
            <p className="text-[13px] text-[var(--text-muted)]">{t("w.cmp.explHint")}</p>
            <div className="flex gap-2.5 rounded-[14px] bg-[var(--bg-soft)] px-3 py-2.5 text-[13px]"><Gavel className="mt-0.5 h-4 w-4 flex-none" /><span><b className="block">{LB[ex.type] ? t(LB[ex.type][0]) : ex.type} · −{sum(Number(ex.proposedAmount ?? 0))}</b>{ex.reason}</span></div>
            <label className="text-[12.5px] font-semibold">{t("w.cmp.stepExpl")}
              <textarea autoFocus value={exText} onChange={(e) => setExText(e.target.value)} maxLength={2000} placeholder={t("w.cmp.explPh")} className="input-field mt-1.5 !h-[110px] resize-none py-2.5 text-sm font-normal" />
            </label>
            <p className="text-[12.5px] text-[var(--text-muted)]">{exText.length} / 2000</p>
            <button type="submit" disabled={!exText.trim() || exM.isPending} className="flex h-[50px] items-center justify-center gap-2 rounded-[15px] bg-[var(--brand)] text-[15px] font-semibold text-white disabled:opacity-50">
              {exM.isPending ? <span className="h-[18px] w-[18px] animate-spin rounded-full border-[2.5px] border-white/35 border-t-white" /> : <Send className="h-[18px] w-[18px]" />}{t(exM.isPending ? "w.sending" : "common.send")}
            </button>
          </form>
        )}
      </Sheet>
    </EmployeeScreen>
  );
}
