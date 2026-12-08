/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @next/next/no-img-element */
"use client";
import { t, useT } from "@/lib/i18n";
import { monthYear } from "@/lib/i18n/format";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import dayjs from "dayjs";
import { toast } from "sonner";
import {
  AlertCircle, AlertTriangle, Award, BadgeCheck, Banknote, Calculator, Check, ChevronLeft, ChevronRight,
  FilePlus, FileX, Gavel, HandCoins, Hourglass, Inbox, Info, Lock, MessageSquare, MessageSquareDashed,
  MessageSquareText, PenLine, Plus, Scale, Stamp, Target, Timer, TrendingDown, TrendingUp, Users, X,
} from "lucide-react";
import { Topbar } from "@/components/layout/Topbar";
import { compensationApi, employeesApi, photoThumbUrl } from "@/lib/api";
import { cn, getAvatarColor, getInitials, groupThousands, isSuperLike } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import { Button, StatePanel } from "@/components/ui";

// ─── Dizayn konstantalari (StaffPlusPRO KPI jarima avans) ─────────────────────

type TypeKey = "OVERTIME_PAY" | "CONTRACTUAL_KPI_BONUS" | "ONE_TIME_AWARD" | "DISCIPLINARY_FINE" | "OTHER_LAWFUL_DEDUCTION";
const TY: Record<TypeKey, { label: string; sign: 1 | -1; icon: React.ElementType; short: string }> = {
  OVERTIME_PAY:           { get label() { return t("m.cp.1"); }, sign: 1, icon: Timer, get short() { return t("m.cp.2"); } },
  CONTRACTUAL_KPI_BONUS:  { get label() { return t("m.cp.3"); }, sign: 1, icon: Target, get short() { return t("m.cp.4"); } },
  ONE_TIME_AWARD:         { get label() { return t("m.cp.5"); }, sign: 1, icon: Award, get short() { return t("m.cp.6"); } },
  DISCIPLINARY_FINE:      { get label() { return t("m.cp.7"); }, sign: -1, icon: Gavel, get short() { return t("m.cp.8"); } },
  OTHER_LAWFUL_DEDUCTION: { get label() { return t("m.cp.9"); }, sign: -1, icon: Scale, get short() { return t("m.cp.10"); } },
};
const tyOf = (tx: string) => TY[tx as TypeKey] ?? { label: tx, sign: 1 as const, icon: Scale, short: tx };

const SA: Record<string, string> = {
  get PENDING_EXPLANATION() { return t("m.cp.11"); }, get PENDING_APPROVAL() { return t("m.cp.12"); }, get PENDING_ACKNOWLEDGEMENT() { return t("m.cp.13"); },
  get APPROVED() { return t("m.cp.14"); }, get APPLIED() { return t("m.cp.15"); }, get REJECTED() { return t("m.cp.16"); }, get CANCELLED() { return t("m.cp.17"); },
};
const SV: Record<string, string> = {
  get REQUESTED() { return t("m.cp.18"); }, get APPROVED() { return t("m.cp.14"); }, get PAID() { return t("m.cp.19"); }, get APPLIED() { return t("m.cp.15"); }, get REJECTED() { return t("m.cp.16"); }, get CANCELLED() { return t("m.cp.17"); },
};
const ST_CLS: Record<string, string> = {
  PENDING_EXPLANATION: "bg-[var(--warning-soft)] text-[var(--warning-strong)]",
  PENDING_APPROVAL: "bg-[var(--warning-soft)] text-[var(--warning-strong)]",
  REQUESTED: "bg-[var(--warning-soft)] text-[var(--warning-strong)]",
  PENDING_ACKNOWLEDGEMENT: "bg-[var(--brand-soft)] text-[var(--brand-strong)]",
  APPROVED: "bg-[var(--success-soft)] text-[var(--success-strong)]",
  PAID: "bg-[var(--shift-day-soft)] text-[var(--shift-day-strong)]",
  APPLIED: "bg-[var(--shift-day-soft)] text-[var(--shift-day-strong)]",
  REJECTED: "bg-[var(--danger-soft)] text-[var(--danger-strong)]",
  CANCELLED: "bg-[var(--bg-soft)] text-[var(--text-muted)]",
};

const n = (v: any) => Number(v || 0);
const money = (v: number) => t("m.cp.20", { v1: groupThousands(Math.round(v)) });
const num = (s: string) => Number(String(s).replace(/\D/g, "")) || 0;
const fmtIn = (v: number) => (v ? groupThousands(v) : "");
const dd = (d?: string | null) => (d ? dayjs(d).format("DD.MM.YYYY") : "—");
const isPending = (s: string) => s.startsWith("PENDING");

// ─── Kichik UI bo'laklari ─────────────────────────────────────────────────────

function Avatar({ emp, size = 34 }: { emp: any; size?: number }) {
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

const StatusPill = ({ s, label }: { s: string; label: string }) => (
  <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-semibold before:h-1.5 before:w-1.5 before:rounded-full before:bg-current before:opacity-80", ST_CLS[s] ?? ST_CLS.CANCELLED)}>{label}</span>
);

function TypeBadge({ tx }: { tx: string }) {
  const ty = tyOf(tx);
  const Icon = ty.icon;
  return (
    <span className="inline-flex items-center gap-[7px] whitespace-nowrap text-[13px] font-semibold" title={ty.label}>
      <i className={cn("grid h-7 w-7 flex-shrink-0 place-items-center rounded-[9px]", ty.sign > 0 ? "bg-[var(--success-soft)] text-[var(--success-strong)]" : "bg-[var(--danger-soft)] text-[var(--danger-strong)]")}>
        <Icon className="h-[15px] w-[15px]" aria-hidden />
      </i>
      {ty.short}
    </span>
  );
}

function Fld({ id, label, req, hint, error, children }: { id: string; label: string; req?: boolean; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[12.5px] font-semibold">{label}{req && <em className="not-italic text-[var(--danger-strong)]"> *</em>}</label>
      {children}
      {error ? (
        <div className="flex items-center gap-1.5 text-xs text-[var(--danger-strong)]"><AlertCircle className="h-[13px] w-[13px]" aria-hidden />{error}</div>
      ) : hint ? <div className="text-[11.5px] leading-snug text-[var(--text-muted)]">{hint}</div> : null}
    </div>
  );
}
const inCls = (bad?: string) => cn("input-field", bad && "!border-[var(--danger)] !shadow-[0_0_0_3px_var(--danger-soft)]");

const Box = ({ tone, icon: Icon, children }: { tone?: "warn" | "info"; icon?: React.ElementType; children: React.ReactNode }) => (
  <div className={cn("flex gap-2 rounded-[14px] px-3.5 py-3 text-[12.5px] leading-relaxed",
    tone === "warn" ? "bg-[var(--warning-soft)] text-[var(--warning-strong)]" : tone === "info" ? "bg-[var(--brand-soft)] text-[var(--brand-strong)]" : "bg-[var(--bg-soft)]")}>
    {Icon && <Icon className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden />}<div className="min-w-0">{children}</div>
  </div>
);

function Meter({ value, max, mark, over, left, right }: { value: number; max: number; mark?: number; over?: boolean; left: string; right: string }) {
  return (
    <div>
      <div className="relative h-2 rounded-full bg-[var(--bg-soft)]">
        <i className={cn("block h-full rounded-full transition-[width] duration-300", over ? "bg-[var(--danger)]" : "bg-[var(--brand)]")} style={{ width: `${Math.min(100, max ? (value / max) * 100 : 0)}%` }} />
        {mark != null && <u className="absolute -bottom-[3px] -top-[3px] w-0.5 rounded-sm bg-[var(--text-primary)]" style={{ left: `${mark}%` }} />}
      </div>
      <div className="mt-1.5 flex justify-between text-[11.5px] tabular-nums text-[var(--text-muted)]"><span>{left}</span><span>{right}</span></div>
    </div>
  );
}

function Modal({ title, sub, onClose, children, footer, wide }: { title: string; sub?: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) {
  useT();
  return (
    <DialogPrimitive.Root open onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ui-dialog-backdrop" />
        <DialogPrimitive.Content className={cn("ui-dialog-panel !flex !max-h-[92vh] !flex-col !p-0", wide ? "!max-w-[620px]" : "!max-w-[520px]")}>
          <div className="flex flex-shrink-0 items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
            <div className="min-w-0">
              <DialogPrimitive.Title className="text-[17px] font-semibold">{title}</DialogPrimitive.Title>
              {sub && <DialogPrimitive.Description className="text-[12.5px] text-[var(--text-muted)]">{sub}</DialogPrimitive.Description>}
            </div>
            <DialogPrimitive.Close aria-label={t("m.cp.21")} className="grid h-9 w-9 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]"><X className="h-4 w-4" /></DialogPrimitive.Close>
          </div>
          <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto px-5 py-4">{children}</div>
          {footer && <div className="grid flex-shrink-0 grid-cols-2 gap-2.5 border-t border-[var(--border)] px-5 py-3.5">{footer}</div>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

const okBtn = "inline-flex min-h-[42px] items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--success)] px-4 text-sm font-semibold text-white hover:brightness-105 disabled:opacity-60";
const noBtn = "btn-secondary !text-[var(--danger-strong)] hover:!bg-[var(--danger-soft)]";
const Spin = () => <span className="h-[15px] w-[15px] animate-spin rounded-full border-2 border-white/40 border-t-white" />;

// ─── Yozuv jarayoni (timeline) ────────────────────────────────────────────────

function Steps({ a }: { a: any }) {
  useT();
  const F = a.type === "DISCIPLINARY_FINE";
  const S: [string, React.ElementType, string, string, string?][] = [["dn", FilePlus, t("m.cp.22"), `${dd(a.createdAt)} · ${dayjs(a.createdAt).format("HH:mm")}`]];
  if (F) {
    S.push([a.explanationSubmittedAt || a.explanationRefusedAt ? "dn" : a.status === "PENDING_EXPLANATION" ? "cur" : "dn", MessageSquare, t("m.cp.23"), t("m.cp.24", { v1: dd(a.explanationRequestedAt ?? a.createdAt) })]);
    S.push(a.explanationSubmittedAt ? ["dn", MessageSquareText, t("m.cp.25"), dd(a.explanationSubmittedAt), a.employeeExplanation]
      : a.explanationRefusedAt ? ["dn", FileX, t("m.cp.26"), (a.evidence?.refusalActReference ? t("m.cp.x.actRef", { ref: a.evidence.refusalActReference }) : t("m.cp.x.act"))]
      : ["", MessageSquareText, t("m.cp.27"), t("m.cp.28")]);
  }
  if (a.decidedAt) {
    const rej = a.status === "REJECTED";
    S.push([rej ? "x" : "dn", Stamp, rej ? t("m.cp.29") : F && a.orderNumber ? t("m.cp.30", { orderNumber: a.orderNumber, v1: dd(a.orderDate) }) : t("m.cp.31"), `${dd(a.decidedAt)}${a.finePercent ? t("m.cp.32", { v1: n(a.finePercent) }) : ""}`, a.decisionReason]);
  } else {
    S.push([a.status === "PENDING_APPROVAL" ? "cur" : "", Stamp, t("m.cp.33"), a.status === "PENDING_APPROVAL" ? t("m.cp.34") : "—"]);
  }
  if (F && a.status !== "REJECTED") {
    S.push([a.acknowledgedAt || ["APPROVED", "APPLIED"].includes(a.status) ? "dn" : a.status === "PENDING_ACKNOWLEDGEMENT" ? "cur" : "", PenLine, t("m.cp.35"),
      a.status === "PENDING_ACKNOWLEDGEMENT" ? t("m.cp.36") : a.acknowledgedAt ? dd(a.acknowledgedAt) : "—"]);
  }
  if (a.status !== "REJECTED") S.push([a.status === "APPLIED" ? "dn" : "", Calculator, t("m.cp.37"), a.status === "APPLIED" ? t("m.cp.38") : t("m.cp.39")]);

  return (
    <div className="ml-1 flex flex-col">
      {S.map(([c, Icon, tx, s, q], i) => (
        <div key={i} className="relative grid grid-cols-[22px_1fr] gap-2.5 pb-3.5 last:pb-0">
          {i < S.length - 1 && <span className="absolute bottom-0 left-2.5 top-5 w-0.5 bg-[var(--border)]" aria-hidden />}
          <i className={cn("z-[1] grid h-[22px] w-[22px] place-items-center rounded-full",
            c === "dn" ? "bg-[var(--success)] text-white" : c === "x" ? "bg-[var(--danger)] text-white" : c === "cur" ? "bg-[var(--warning)] text-white shadow-[0_0_0_4px_var(--warning-soft)]" : "bg-[var(--bg-soft)] text-[var(--text-muted)]")}>
            {c === "dn" ? <Check className="h-3 w-3" /> : c === "x" ? <X className="h-3 w-3" /> : <Icon className="h-3 w-3" />}
          </i>
          <div className="min-w-0">
            <b className="block text-[13px] font-semibold">{tx}</b>
            <small className="block text-xs leading-snug text-[var(--text-muted)]">{s}</small>
            {q && <q className="mt-1 block rounded-[10px] bg-[var(--bg-soft)] px-2.5 py-2 text-[12.5px] before:content-none after:content-none">{q}</q>}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Hisob-kitob tafsiloti va qaror ───────────────────────────────────────────

function AdjustmentModal({ a, emp, period, canDecide, targetHospitalId, onClose, onDone }: {
  a: any; emp: any; period: string; canDecide: boolean; targetHospitalId?: string; onClose: () => void; onDone: () => void;
}) {
  useT();
  const ty = tyOf(a.type);
  const F = a.type === "DISCIPLINARY_FINE";
  const KPI = a.type === "CONTRACTUAL_KPI_BONUS";
  const open = isPending(a.status) && a.status !== "PENDING_ACKNOWLEDGEMENT";
  const editable = open && canDecide;
  const proposed = n(a.proposedAmount);
  const base = n(a.calculationBaseAmount ?? emp?.baseSalary);
  const [amount, setAmount] = useState(fmtIn(proposed));
  const [refused, setRefused] = useState(false);
  const [refusalAct, setRefusalAct] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [orderDate, setOrderDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [finePercent, setFinePercent] = useState("30");
  const [policyRef, setPolicyRef] = useState(a.policyReference ?? "");
  const [reason, setReason] = useState("");
  const [errs, setErrs] = useState<Record<string, string>>({});

  const v = KPI ? proposed : num(amount);
  const pct = Math.min(50, Number(finePercent) || 0);
  const limit = (base * pct) / 100;

  const decide = useMutation({
    mutationFn: (decision: "APPROVED" | "REJECTED") => {
      const body: any = { decision, decisionReason: reason.trim() };
      if (decision === "APPROVED") {
        body.approvedAmount = v;
        if (F) {
          body.orderNumber = orderNumber.trim();
          body.orderDate = orderDate;
          body.finePercent = pct;
          if (policyRef.trim()) body.policyReference = policyRef.trim();
          if (!a.employeeExplanation) {
            body.explanationRefused = refused;
            if (refused) body.refusalActReference = refusalAct.trim();
          }
        }
      }
      return compensationApi.decideAdjustment(a.id, body, { targetHospitalId });
    },
    onSuccess: (_d, decision) => {
      toast.success(decision === "REJECTED" ? t("m.cp.40") : F ? t("m.cp.41") : t("m.cp.42"));
      onDone();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || t("m.cp.43")),
  });

  const submit = (decision: "APPROVED" | "REJECTED") => {
    const e: Record<string, string> = {};
    if (!reason.trim()) e.dr = decision === "REJECTED" ? t("m.cp.44") : t("m.cp.45");
    if (decision === "APPROVED") {
      if (!KPI) {
        if (!v) e.aa = t("m.cp.46");
        else if (a.type === "OVERTIME_PAY" && v < proposed) e.aa = t("m.cp.47");
        else if (ty.sign < 0 && v > proposed) e.aa = t("m.cp.48");
      }
      if (F) {
        if (!a.employeeExplanation && !refused) e.rf = t("m.cp.49");
        if (refused && !refusalAct.trim()) e.ra = t("m.cp.50");
        if (!orderNumber.trim()) e.on = t("m.cp.51");
        if (!orderDate) e.od = t("m.cp.52");
        if (Number(finePercent) < 0 || Number(finePercent) > 50) e.fp = t("m.cp.53");
        if (pct > 30 && !policyRef.trim()) e.pr = t("m.cp.54");
        if (!e.aa && v > limit) e.aa = t("m.cp.55", { pct });
      }
    }
    setErrs(e);
    if (!Object.keys(e).length) decide.mutate(decision);
  };

  const shown = n(a.approvedAmount ?? a.proposedAmount);
  return (
    <Modal wide title={ty.label} sub={`${a.employee?.fullName} · ${period}`} onClose={onClose}
      footer={editable ? (
        <>
          <button type="button" className={noBtn} disabled={decide.isPending} onClick={() => submit("REJECTED")}>
            {decide.isPending && decide.variables === "REJECTED" ? <span className="h-[15px] w-[15px] animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--danger)]" /> : <><X className="h-4 w-4" />{t("m.cp.56")}</>}
          </button>
          <button type="button" className={okBtn} disabled={decide.isPending} onClick={() => submit("APPROVED")}>
            {decide.isPending && decide.variables === "APPROVED" ? <Spin /> : <><Check className="h-4 w-4" />{F ? t("m.cp.57") : t("m.cp.58")}</>}
          </button>
        </>
      ) : open ? (
        <div className="col-span-2"><Box icon={Lock}>{t("m.cp.59")}</Box></div>
      ) : undefined}>
      <div className="flex items-center gap-3">
        <Avatar emp={emp ?? a.employee} size={44} />
        <div className="min-w-0 flex-1">
          <b className="block font-semibold">{a.employee?.fullName}</b>
          <small className="text-[12.5px] text-[var(--text-muted)]">{emp?.position?.name ?? "—"}{emp?.baseSalary ? t("m.cp.60", { v1: money(n(emp.baseSalary)) }) : ""}</small>
        </div>
        <b className={cn("whitespace-nowrap text-lg font-bold tabular-nums", ty.sign > 0 ? "text-[var(--success-strong)]" : "text-[var(--danger-strong)]")}>{ty.sign > 0 ? "+" : "−"} {money(shown)}</b>
      </div>

      <Box>
        <b className="font-semibold">{t("m.cp.184")}</b> {a.reason}<br />
        <b className="font-semibold">{t("m.cp.61")}</b> {a.policyReference || "—"}
        {F && base ? <><br /><b className="font-semibold">{t("m.cp.62")}</b> {money(base)}</> : null}
        {a.evidence && Object.keys(a.evidence).filter((k) => typeof a.evidence[k] === "string").length > 0 && (
          <><br /><b className="font-semibold">{t("m.cp.185")}</b> {Object.values(a.evidence).filter((x) => typeof x === "string").join(" · ")}</>
        )}
      </Box>

      {a.type === "OVERTIME_PAY" && (
        <Box tone="info" icon={Calculator}>{t("m.cp.63")} <b>1,5×</b>{t("m.cp.64")} <b>2×</b> {t("m.cp.65")}</Box>
      )}

      <div>
        <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-[.06em] text-[var(--text-muted)]">{t("m.cp.66")}</h4>
        <Steps a={a} />
      </div>

      {editable && (
        <>
          {KPI ? (
            <Box tone="info" icon={Lock}>{t("m.cp.67")} <b>{money(proposed)}</b>{t("m.cp.68")}</Box>
          ) : (
            <Fld id="aa" label={t("m.cp.69")} error={errs.aa}
              hint={a.type === "OVERTIME_PAY" ? t("m.cp.70") : ty.sign < 0 ? t("m.cp.48") : undefined}>
              <input id="aa" inputMode="numeric" value={amount} onChange={(e) => setAmount(fmtIn(num(e.target.value)))} className={inCls(errs.aa)} />
            </Fld>
          )}
          {F && (
            <>
              {!a.employeeExplanation && (
                <div>
                  <label className="flex cursor-pointer items-start gap-2 text-[13px]">
                    <input type="checkbox" checked={refused} onChange={(e) => setRefused(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--brand)]" />{t("m.cp.71")}</label>
                  {errs.rf && <div className="mt-1 flex items-center gap-1.5 text-xs text-[var(--danger-strong)]"><AlertCircle className="h-[13px] w-[13px]" />{errs.rf}</div>}
                </div>
              )}
              {refused && (
                <Fld id="ra" label={t("m.cp.72")} req error={errs.ra}>
                  <input id="ra" value={refusalAct} onChange={(e) => setRefusalAct(e.target.value)} placeholder={t("m.lf1.1")} className={inCls(errs.ra)} />
                </Fld>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Fld id="on" label={t("m.cp.73")} req error={errs.on}><input id="on" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} placeholder={t("m.lf1.2")} className={inCls(errs.on)} /></Fld>
                <Fld id="od" label={t("m.cp.74")} req error={errs.od}><input id="od" type="date" value={orderDate} onChange={(e) => setOrderDate(e.target.value)} className={inCls(errs.od)} /></Fld>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Fld id="fp" label={t("m.cp.75")} hint={t("m.cp.76")} error={errs.fp}><input id="fp" type="number" min={0} max={50} value={finePercent} onChange={(e) => setFinePercent(e.target.value)} className={inCls(errs.fp)} /></Fld>
                <Fld id="pr" label={t("m.cp.77")} hint={t("m.cp.78")} error={errs.pr}><input id="pr" value={policyRef} onChange={(e) => setPolicyRef(e.target.value)} className={inCls(errs.pr)} /></Fld>
              </div>
              {base > 0 && (
                <Meter value={v} max={base * 0.5} mark={pct * 2} over={v > limit}
                  left={t("m.cp.79", { v1: money(v), v2: ((v / base) * 100).toFixed(1).replace(".", ",") })} right={t("m.cp.80", { pct, v1: money(limit) })} />
              )}
            </>
          )}
          <Fld id="dr" label={t("m.cp.81")} req hint={t("m.cp.82")} error={errs.dr}>
            <textarea id="dr" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("m.cp.83")} className={cn(inCls(errs.dr), "resize-none")} />
          </Fld>
        </>
      )}
    </Modal>
  );
}

// ─── Yangi hisob-kitob yozuvi ─────────────────────────────────────────────────

function NewAdjustmentModal({ employees, month, year, period, targetHospitalId, onClose, onDone }: {
  employees: any[]; month: number; year: number; period: string; targetHospitalId?: string; onClose: () => void; onDone: () => void;
}) {
  useT();
  const [T, setT] = useState<TypeKey>("CONTRACTUAL_KPI_BONUS");
  const [employeeId, setEmployeeId] = useState("");
  const [amount, setAmount] = useState("");
  const [base, setBase] = useState("");
  const [reason, setReason] = useState("");
  const [policy, setPolicy] = useState("");
  const [timesheet, setTimesheet] = useState("");
  const [errs, setErrs] = useState<Record<string, string>>({});
  const F = T === "DISCIPLINARY_FINE", O = T === "OVERTIME_PAY";
  const emp = employees.find((e) => e.id === employeeId);

  const create = useMutation({
    mutationFn: () => compensationApi.createAdjustment({
      employeeId, month, year, type: T,
      // Overtime summasi davomatdan serverda hisoblanadi
      proposedAmount: O ? 1 : num(amount),
      reason: reason.trim(),
      policyReference: policy.trim() || undefined,
      evidence: O ? { consentOrOrderReference: policy.trim(), timesheetReference: timesheet.trim() } : undefined,
      calculationBaseAmount: F ? num(base) || undefined : undefined,
    }, { targetHospitalId }),
    onSuccess: () => { toast.success(F ? t("m.cp.84") : t("m.cp.22")); onDone(); },
    onError: (e: any) => toast.error(e?.response?.data?.message || t("m.cp.85")),
  });

  const submit = () => {
    const e: Record<string, string> = {};
    if (!employeeId) e.ne = t("m.cp.86");
    if (!O && !num(amount)) e.na = t("m.cp.46");
    if (F && !num(base)) e.nc = t("m.cp.87");
    if (!reason.trim()) e.nr = t("m.cp.88");
    if (T === "CONTRACTUAL_KPI_BONUS" && !policy.trim()) e.np = t("m.cp.89");
    if (O && !policy.trim()) e.np = t("m.cp.90");
    if (O && !timesheet.trim()) e.nv = t("m.cp.91");
    setErrs(e);
    if (!Object.keys(e).length) create.mutate();
  };

  const policyLabel = T === "CONTRACTUAL_KPI_BONUS" ? t("m.cp.92") : O ? t("m.cp.93") : F ? t("m.cp.77") : T === "ONE_TIME_AWARD" ? t("m.cp.94") : t("m.cp.95");

  return (
    <Modal wide title={t("m.cp.96")} sub={t("m.cp.97", { period })} onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>{t("m.cp.98")}</Button><Button onClick={submit} loading={create.isPending}><Plus className="h-4 w-4" />{t("m.cp.99")}</Button></>}>
      <div className="flex flex-col gap-1.5">
        <span className="text-[12.5px] font-semibold">{t("m.cp.100")}</span>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-2" role="radiogroup" aria-label={t("m.cp.100")}>
          {(Object.keys(TY) as TypeKey[]).map((k) => {
            const tx = TY[k];
            const Icon = tx.icon;
            return (
              <button key={k} type="button" role="radio" aria-checked={T === k} onClick={() => { setT(k); setErrs({}); }}
                className={cn("flex items-center gap-[9px] rounded-[14px] border px-3 py-2.5 text-left text-[12.5px] font-semibold transition-colors",
                  T === k ? "border-[var(--brand)] bg-[var(--brand-soft)]" : "border-[var(--border-hover)] bg-[var(--bg-card)] hover:bg-[var(--bg-soft)]")}>
                <i className={cn("grid h-7 w-7 flex-shrink-0 place-items-center rounded-[9px]", tx.sign > 0 ? "bg-[var(--success-soft)] text-[var(--success-strong)]" : "bg-[var(--danger-soft)] text-[var(--danger-strong)]")}><Icon className="h-[15px] w-[15px]" aria-hidden /></i>
                {tx.label}
              </button>
            );
          })}
        </div>
      </div>
      <Fld id="ne" label={t("m.cp.101")} req error={errs.ne}>
        <select id="ne" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className={inCls(errs.ne)}>
          <option value="">{t("m.cp.86")}</option>
          {employees.map((e) => <option key={e.id} value={e.id}>{e.fullName}{e.position?.name ? ` — ${e.position.name}` : ""}</option>)}
        </select>
      </Fld>
      {O ? (
        <Box tone="info" icon={Calculator}>{t("m.cp.102")} <b>{t("m.cp.104")}</b>{t("m.cp.103")}</Box>
      ) : (
        <Fld id="na" label={F ? t("m.cp.105") : t("m.cp.102")} req error={errs.na}>
          <input id="na" inputMode="numeric" value={amount} onChange={(e) => setAmount(fmtIn(num(e.target.value)))} placeholder={t("m.lf1.3")} className={inCls(errs.na)} />
        </Fld>
      )}
      {F && (
        <Fld id="nc" label={t("m.cp.106")} req hint={t("m.cp.107")} error={errs.nc}>
          <input id="nc" inputMode="numeric" value={base} onChange={(e) => setBase(fmtIn(num(e.target.value)))} placeholder={emp?.baseSalary ? fmtIn(n(emp.baseSalary)) : t("m.cp.108")} className={inCls(errs.nc)} />
        </Fld>
      )}
      <Fld id="nr" label={F ? t("m.cp.109") : t("m.cp.110")} req error={errs.nr}>
        <textarea id="nr" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className={cn(inCls(errs.nr), "resize-none")} />
      </Fld>
      <Fld id="np" label={policyLabel} req={T === "CONTRACTUAL_KPI_BONUS" || O} error={errs.np}>
        <input id="np" value={policy} onChange={(e) => setPolicy(e.target.value)} className={inCls(errs.np)} />
      </Fld>
      {O && (
        <Fld id="nv" label={t("m.cp.111")} req error={errs.nv}>
          <input id="nv" value={timesheet} onChange={(e) => setTimesheet(e.target.value)} placeholder={t("m.cp.112")} className={inCls(errs.nv)} />
        </Fld>
      )}
      {F && <Box tone="warn" icon={MessageSquare}>{t("m.cp.113")} <b>{t("m.cp.115")}</b>{t("m.cp.114")}</Box>}
    </Modal>
  );
}

// ─── Avans: qaror, to'lov, yangi so'rov ───────────────────────────────────────

function AdvanceActionModal({ kind, a, emp, taken, period, targetHospitalId, onClose, onDone }: {
  kind: "ok" | "rej" | "pay"; a: any; emp: any; taken: number; period: string; targetHospitalId?: string; onClose: () => void; onDone: () => void;
}) {
  useT();
  const sal = n(emp?.baseSalary);
  const req = n(a.requestedAmount), appr = n(a.approvedAmount);
  const rest = sal ? Math.max(0, sal - taken) : req;
  const [amount, setAmount] = useState(fmtIn(kind === "pay" ? appr : Math.min(req, rest || req)));
  const [note, setNote] = useState("");
  const [ref, setRef] = useState("");
  const [errs, setErrs] = useState<Record<string, string>>({});
  const v = num(amount);

  const m = useMutation({
    mutationFn: () => kind === "pay"
      ? compensationApi.markAdvancePaid(a.id, { paidAmount: v, paymentReference: ref.trim() }, { targetHospitalId })
      : compensationApi.decideAdvance(a.id, { decision: kind === "ok" ? "APPROVED" : "REJECTED", approvedAmount: kind === "ok" ? v : undefined, note: note.trim() || undefined }, { targetHospitalId }),
    onSuccess: () => {
      toast.success(kind === "ok" ? t("m.cp.116", { v1: groupThousands(v) }) : kind === "pay" ? t("m.cp.117") : t("m.cp.118"));
      onDone();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || t("m.cp.85")),
  });
  const submit = () => {
    const e: Record<string, string> = {};
    if (kind === "ok") { if (!v) e.va = t("m.cp.46"); else if (sal && v > sal) e.va = t("m.cp.119"); }
    if (kind === "pay") { if (!v) e.va = t("m.cp.46"); else if (v > appr) e.va = t("m.cp.120"); if (!ref.trim()) e.vr = t("m.cp.121"); }
    setErrs(e);
    if (!Object.keys(e).length) m.mutate();
  };

  return (
    <Modal title={kind === "pay" ? t("m.cp.122") : kind === "ok" ? t("m.cp.123") : t("m.cp.124")} sub={`${a.employee?.fullName} · ${period}`} onClose={onClose}
      footer={<>
        <Button variant="secondary" onClick={onClose}>{t("m.cp.98")}</Button>
        {kind === "rej"
          ? <button type="button" className={noBtn} disabled={m.isPending} onClick={submit}>{m.isPending ? "..." : t("m.cp.56")}</button>
          : <button type="button" className={okBtn} disabled={m.isPending} onClick={submit}>{m.isPending ? <Spin /> : kind === "pay" ? t("m.cp.125") : t("m.cp.58")}</button>}
      </>}>
      <Box>
        <b className="font-semibold">{t("m.lf1.4")}</b> {money(req)}{appr ? <> · <b className="font-semibold">{t("m.cp.186")}</b> {money(appr)}</> : null}<br />
        {sal ? <><b className="font-semibold">{t("m.cp.126")}</b> {money(sal)} · </> : null}<b className="font-semibold">{t("m.cp.127")}</b> {money(taken)}
        {a.note ? <><br /><b className="font-semibold">{t("m.cp.187")}</b> {a.note}</> : null}
      </Box>
      {kind === "ok" && (
        <>
          <Fld id="va" label={t("m.cp.69")} req hint={sal ? t("m.cp.128", { v1: money(rest) }) : undefined} error={errs.va}>
            <input id="va" inputMode="numeric" value={amount} onChange={(e) => setAmount(fmtIn(num(e.target.value)))} className={inCls(errs.va)} />
          </Fld>
          <Fld id="vn" label={t("m.cp.129")}><input id="vn" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("m.cp.130")} className="input-field" /></Fld>
          {sal > 0 && taken + v > sal && <Box tone="warn" icon={AlertTriangle}>{t("m.cp.131", { v1: money(taken + v), v2: money(taken + v - sal) })}</Box>}
        </>
      )}
      {kind === "pay" && (
        <>
          <Fld id="va" label={t("m.cp.132")} req hint={t("m.cp.133")} error={errs.va}>
            <input id="va" inputMode="numeric" value={amount} onChange={(e) => setAmount(fmtIn(num(e.target.value)))} className={inCls(errs.va)} />
          </Fld>
          <Fld id="vr" label={t("m.cp.134")} req error={errs.vr}>
            <input id="vr" value={ref} onChange={(e) => setRef(e.target.value)} placeholder={t("m.lf1.5")} className={inCls(errs.vr)} />
          </Fld>
        </>
      )}
      {kind === "rej" && (
        <Fld id="vn" label={t("m.cp.135")}><textarea id="vn" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("m.cp.136")} className="input-field resize-none" /></Fld>
      )}
    </Modal>
  );
}

function NewAdvanceModal({ employees, takenOf, month, year, period, targetHospitalId, onClose, onDone }: {
  employees: any[]; takenOf: (id: string) => number; month: number; year: number; period: string; targetHospitalId?: string; onClose: () => void; onDone: () => void;
}) {
  useT();
  const [employeeId, setEmployeeId] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [errs, setErrs] = useState<Record<string, string>>({});
  const emp = employees.find((e) => e.id === employeeId);
  const sal = n(emp?.baseSalary), v = num(amount), taken = employeeId ? takenOf(employeeId) : 0;
  const create = useMutation({
    mutationFn: () => compensationApi.createAdvance({ employeeId, month, year, amount: v, note: note.trim() || undefined }, { targetHospitalId }),
    onSuccess: () => { toast.success(t("m.cp.137")); onDone(); },
    onError: (e: any) => toast.error(e?.response?.data?.message || t("m.cp.85")),
  });
  const submit = () => {
    const e: Record<string, string> = {};
    if (!employeeId) e.ne = t("m.cp.86");
    if (!v) e.na = t("m.cp.46");
    else if (sal && v > sal) e.na = t("m.cp.138");
    else if (sal && taken + v > sal) e.na = t("m.cp.139");
    setErrs(e);
    if (!Object.keys(e).length) create.mutate();
  };
  return (
    <Modal title={t("m.cp.140")} sub={t("m.cp.97", { period })} onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>{t("m.cp.98")}</Button><Button onClick={submit} loading={create.isPending}>{t("m.cp.141")}</Button></>}>
      <Fld id="ne" label={t("m.cp.101")} req error={errs.ne}>
        <select id="ne" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className={inCls(errs.ne)}>
          <option value="">{t("m.cp.86")}</option>
          {employees.map((e) => <option key={e.id} value={e.id}>{e.fullName}{e.position?.name ? ` — ${e.position.name}` : ""}</option>)}
        </select>
      </Fld>
      {emp && sal > 0 && <Meter value={taken + v} max={sal} over={taken + v > sal} left={t("m.cp.142", { v1: money(taken), v2: money(v) })} right={t("m.cp.x.limit", { v: money(sal) })} />}
      <Fld id="na" label={t("m.cp.143")} req error={errs.na}>
        <input id="na" inputMode="numeric" value={amount} onChange={(e) => setAmount(fmtIn(num(e.target.value)))} placeholder={t("m.lf1.3")} className={inCls(errs.na)} />
      </Fld>
      <Fld id="nn" label={t("m.cp.129")}><input id="nn" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("m.cp.130")} className="input-field" /></Fld>
      <Box icon={Info}>{t("m.cp.144")}</Box>
    </Modal>
  );
}

// ─── SAHIFA ────────────────────────────────────────────────────────────────────

export default function CompensationPage() {
  useT();
  const qc = useQueryClient();
  const { user, selectedHospital } = useAuthStore();
  const targetHospitalId = isSuperLike(user?.role) ? selectedHospital?.id : undefined;
  // Qaror va to'lov — backend: SUPER_ADMIN, ADMIN, DIRECTOR (ASSISTANT_ADMIN faqat ko'radi va yaratadi)
  const canDecide = user?.role !== "ASSISTANT_ADMIN";
  const [period, setPeriod] = useState(() => dayjs().startOf("month"));
  const month = period.month() + 1, year = period.year();
  const periodLabel = monthYear(period.month() + 1, year);
  const [tab, setTab] = useState<"adj" | "adv">("adj");
  const [af, setAf] = useState("");
  const [vf, setVf] = useState("");
  const [openAdj, setOpenAdj] = useState<any | null>(null);
  const [advAct, setAdvAct] = useState<{ kind: "ok" | "rej" | "pay"; a: any } | null>(null);
  const [newOpen, setNewOpen] = useState(false);

  const params = { month, year, targetHospitalId };
  const empQ = useQuery({
    queryKey: ["compensation-employees", targetHospitalId],
    queryFn: () => employeesApi.list({ limit: 500, targetHospitalId }),
  });
  const employees: any[] = useMemo(() => {
    const r: any = empQ.data;
    return r?.data ?? r?.employees ?? (Array.isArray(r) ? r : []);
  }, [empQ.data]);
  const empById = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees]);
  const adjQ = useQuery({ queryKey: ["compensation-adjustments", params], queryFn: () => compensationApi.adjustments(params) });
  const advQ = useQuery({ queryKey: ["compensation-advances", params], queryFn: () => compensationApi.advances(params) });
  const ADJ: any[] = useMemo(() => (Array.isArray(adjQ.data) ? adjQ.data : []), [adjQ.data]);
  const ADV: any[] = useMemo(() => (Array.isArray(advQ.data) ? advQ.data : []), [advQ.data]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["compensation-adjustments"] });
    qc.invalidateQueries({ queryKey: ["compensation-advances"] });
    qc.invalidateQueries({ queryKey: ["payroll"] });
  };
  const takenOf = (empId: string, exceptId?: string) =>
    ADV.filter((a) => a.employeeId === empId && a.id !== exceptId && ["REQUESTED", "APPROVED", "PAID"].includes(a.status))
      .reduce((s, a) => s + n(a.paidAmount ?? a.approvedAmount ?? a.requestedAmount), 0);

  const pendAdj = ADJ.filter((a) => a.status === "PENDING_APPROVAL").length;
  const reqAdv = ADV.filter((a) => a.status === "REQUESTED").length;

  const summary = tab === "adj" ? (() => {
    const ok = ADJ.filter((a) => ["APPROVED", "APPLIED", "PENDING_ACKNOWLEDGEMENT"].includes(a.status));
    const pos = ok.filter((a) => tyOf(a.type).sign > 0).reduce((s, a) => s + n(a.approvedAmount), 0);
    const neg = ok.filter((a) => tyOf(a.type).sign < 0).reduce((s, a) => s + n(a.approvedAmount), 0);
    return [
      { Icon: TrendingUp, l: t("m.cp.145"), v: `+ ${money(pos)}`, c: "text-[var(--success-strong)]", p: t("m.cp.146") },
      { Icon: TrendingDown, l: t("m.cp.147"), v: `− ${money(neg)}`, c: "text-[var(--danger-strong)]", p: t("m.cp.148") },
      { Icon: Hourglass, l: t("m.cp.12"), v: String(pendAdj), c: "", p: t("m.cp.149") },
      { Icon: MessageSquareDashed, l: t("m.cp.11"), v: String(ADJ.filter((a) => a.status === "PENDING_EXPLANATION").length), c: "", p: t("m.cp.150") },
    ];
  })() : (() => {
    const s = (k: string) => ADV.filter((a) => a.status === k);
    return [
      { Icon: Inbox, l: t("m.cp.151"), v: String(reqAdv), c: "", p: t("m.cp.152") },
      { Icon: BadgeCheck, l: t("m.cp.153"), v: money(s("APPROVED").reduce((x, a) => x + n(a.approvedAmount), 0)), c: "", p: t("m.cp.154", { length: s("APPROVED").length }) },
      { Icon: Banknote, l: t("m.cp.19"), v: `+ ${money(s("PAID").reduce((x, a) => x + n(a.paidAmount), 0))}`, c: "text-[var(--success-strong)]", p: t("m.cp.155") },
      { Icon: Users, l: t("m.cp.156"), v: String(new Set(ADV.filter((a) => ["APPROVED", "PAID"].includes(a.status)).map((a) => a.employeeId)).size), c: "", p: t("m.cp.157") },
    ];
  })();

  const adjList = ADJ.filter((a) => !af || (af === "pend" ? isPending(a.status) : af === "pos" ? tyOf(a.type).sign > 0 : tyOf(a.type).sign < 0))
    .sort((a, b) => Number(isPending(b.status)) - Number(isPending(a.status)) || dayjs(b.createdAt).diff(dayjs(a.createdAt)));
  const advList = ADV.filter((a) => !vf || a.status === vf)
    .sort((a, b) => Number(b.status === "REQUESTED") - Number(a.status === "REQUESTED") || dayjs(b.createdAt).diff(dayjs(a.createdAt)));
  const activeQ = tab === "adj" ? adjQ : advQ;
  const chip = (on: boolean) => cn("h-[30px] rounded-full border px-[11px] text-xs font-semibold transition-colors", on ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-card)]" : "border-[var(--border-hover)] bg-[var(--bg-card)] hover:bg-[var(--bg-soft)]");

  return (
    <div className="min-h-screen">
      <Topbar title={t("m.cp.158")} subtitle={t("m.cp.159")} />
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 p-4 lg:p-6">
        <section className="card flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-3">
          <div className="flex gap-1 rounded-[14px] bg-[var(--bg-soft)] p-1" role="tablist" aria-label={t("m.cp.160")}>
            {([["adj", "Hisob-kitob", Scale, pendAdj], ["adv", t("m.cp.161"), HandCoins, reqAdv]] as const).map(([k, l, Icon, c]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                className={cn("flex h-[34px] items-center gap-[7px] rounded-[10px] px-3.5 text-[13px] font-semibold transition-colors",
                  tab === k ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-card" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]")}>
                <Icon className="h-4 w-4" aria-hidden />{l}
                {c > 0 && <em className="grid h-5 min-w-5 place-items-center rounded-full bg-[var(--warning)] px-1.5 text-[11px] not-italic text-white">{c}</em>}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 rounded-[12px] bg-[var(--bg-soft)] p-1">
              <button type="button" aria-label={t("m.cp.162")} onClick={() => setPeriod((p) => p.subtract(1, "month"))} className="grid h-8 w-8 place-items-center rounded-[9px] text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"><ChevronLeft className="h-4 w-4" /></button>
              <b className="min-w-[118px] text-center text-[13.5px] font-semibold">{periodLabel}</b>
              <button type="button" aria-label={t("m.cp.163")} onClick={() => setPeriod((p) => p.add(1, "month"))} className="grid h-8 w-8 place-items-center rounded-[9px] text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"><ChevronRight className="h-4 w-4" /></button>
            </div>
            <Button onClick={() => setNewOpen(true)} disabled={empQ.isLoading || empQ.isError}><Plus className="h-4 w-4" />{tab === "adj" ? t("m.cp.164") : t("m.cp.140")}</Button>
          </div>
        </section>

        {empQ.isError && (
          <StatePanel kind="error" title={t("m.cp.165")} description={t("m.cp.166")} actionLabel={t("m.cp.167")} onAction={() => void empQ.refetch()} actionLoading={empQ.isFetching} className="min-h-32" />
        )}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {summary.map(({ Icon, l, v, c, p }) => (
            <div key={l} className="card px-[18px] py-4">
              <small className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]"><Icon className="h-3.5 w-3.5" aria-hidden />{l}</small>
              <b className={cn("mt-1.5 block truncate text-[21px] font-bold tabular-nums", c)}>{activeQ.isLoading ? "—" : v}</b>
              <p className="mt-0.5 text-[11.5px] text-[var(--text-muted)]">{p}</p>
            </div>
          ))}
        </div>

        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border)] px-[18px] py-4">
            <div>
              <h2 className="text-[15px] font-semibold">{tab === "adj" ? t("m.cp.168") : t("m.cp.169")}</h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {tab === "adj" ? t("m.cp.170") : t("m.cp.171")}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {tab === "adj"
                ? ([["", t("m.cp.172")], ["pend", t("m.cp.28")], ["pos", t("m.cp.173")], ["neg", t("m.cp.147")]] as const).map(([k, l]) => <button key={k} type="button" onClick={() => setAf(k)} className={chip(af === k)}>{l}</button>)
                : ([["", t("m.cp.172")], ["REQUESTED", t("m.cp.18")], ["APPROVED", t("m.cp.14")], ["PAID", t("m.cp.19")]] as const).map(([k, l]) => <button key={k} type="button" onClick={() => setVf(k)} className={chip(vf === k)}>{l}</button>)}
            </div>
          </div>

          {activeQ.isError ? (
            <div className="p-4"><StatePanel kind="error" title={t("m.cp.174")} actionLabel={t("m.cp.167")} onAction={() => void activeQ.refetch()} actionLoading={activeQ.isFetching} /></div>
          ) : activeQ.isLoading ? (
            <div className="flex flex-col gap-2 p-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-12 animate-pulse rounded-[12px] bg-[var(--bg-soft)]" />)}</div>
          ) : tab === "adj" ? (
            adjList.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead>
                    <tr className="bg-[var(--bg-soft)] text-[11.5px] font-semibold text-[var(--text-muted)]">
                      <th className="px-[18px] py-[11px]">{t("m.cp.101")}</th><th className="px-[18px] py-[11px]">{t("m.cp.175")}</th>
                      <th className="hidden px-[18px] py-[11px] md:table-cell">{t("m.cp.176")}</th><th className="px-[18px] py-[11px]">{t("m.cp.177")}</th>
                      <th className="px-[18px] py-[11px] text-right">{t("m.cp.102")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adjList.map((a, i) => {
                      const emp = empById.get(a.employeeId);
                      const ty = tyOf(a.type);
                      const dead = ["REJECTED", "CANCELLED"].includes(a.status);
                      const shown = n(a.approvedAmount ?? a.proposedAmount);
                      return (
                        <tr key={a.id} tabIndex={0} onClick={() => setOpenAdj(a)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpenAdj(a); } }}
                          className="oc-row cursor-pointer border-t border-[var(--border)] hover:bg-[var(--bg-soft)] focus-visible:bg-[var(--bg-soft)] focus-visible:outline-none" style={{ animationDelay: `${i * 25}ms` }}>
                          <td className="px-[18px] py-3">
                            <div className="flex items-center gap-2.5">
                              <Avatar emp={emp ?? a.employee} />
                              <div className="min-w-0"><b className="block whitespace-nowrap font-semibold">{a.employee?.fullName}</b><small className="whitespace-nowrap text-xs text-[var(--text-muted)]">{emp?.position?.name ?? "—"} · {emp?.department?.name ?? "—"}</small></div>
                            </div>
                          </td>
                          <td className="px-[18px] py-3"><TypeBadge tx={a.type} /></td>
                          <td className="hidden px-[18px] py-3 md:table-cell">
                            <div className="max-w-[300px] truncate text-[12.5px] text-[var(--text-muted)]" title={a.reason}>{a.reason}</div>
                            {a.policyReference && <small className="whitespace-nowrap text-xs text-[var(--text-muted)]">{a.policyReference}</small>}
                          </td>
                          <td className="px-[18px] py-3"><StatusPill s={a.status} label={SA[a.status] ?? a.status} /></td>
                          <td className={cn("whitespace-nowrap px-[18px] py-3 text-right font-bold tabular-nums", dead ? "text-[var(--text-muted)] line-through" : ty.sign > 0 ? "text-[var(--success-strong)]" : "text-[var(--danger-strong)]")}>
                            {ty.sign > 0 ? "+" : "−"} {money(shown)}
                            {a.approvedAmount != null && n(a.approvedAmount) !== n(a.proposedAmount) && <small className="block text-[11.5px] font-medium text-[var(--text-muted)] line-through">{money(n(a.proposedAmount))}</small>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : <p className="px-5 py-11 text-center text-[13px] text-[var(--text-muted)]">{t("m.cp.178")}</p>
          ) : advList.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="bg-[var(--bg-soft)] text-[11.5px] font-semibold text-[var(--text-muted)]">
                    <th className="px-[18px] py-[11px]">{t("m.cp.101")}</th><th className="px-[18px] py-[11px] text-right">{t("m.cp.102")}</th>
                    <th className="hidden px-[18px] py-[11px] md:table-cell">{t("m.cp.179")}</th><th className="px-[18px] py-[11px]">{t("m.cp.177")}</th><th className="px-[18px] py-[11px]" />
                  </tr>
                </thead>
                <tbody>
                  {advList.map((a, i) => {
                    const emp = empById.get(a.employeeId);
                    const sal = n(emp?.baseSalary), tx = takenOf(a.employeeId), pct = sal ? Math.min(100, (tx / sal) * 100) : 0;
                    const main = n(a.paidAmount ?? a.approvedAmount ?? a.requestedAmount), req = n(a.requestedAmount);
                    const byEmp = a.requestedBy?.employee?.id ? a.requestedBy.employee.id === a.employeeId : undefined;
                    return (
                      <tr key={a.id} className="oc-row border-t border-[var(--border)] hover:bg-[var(--bg-soft)]" style={{ animationDelay: `${i * 25}ms` }}>
                        <td className="px-[18px] py-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar emp={emp ?? a.employee} />
                            <div className="min-w-0"><b className="block whitespace-nowrap font-semibold">{a.employee?.fullName}</b>
                              <small className="whitespace-nowrap text-xs text-[var(--text-muted)]">{byEmp === undefined ? "" : byEmp ? tx("m.cp.180") : tx("m.cp.181")}{dd(a.createdAt)}</small></div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-3 text-right font-bold tabular-nums">
                          {money(main)}
                          {(main !== req || a.paymentReference) && <span className="block text-xs font-medium text-[var(--text-muted)]">{main !== req ? tx("m.cp.182", { v1: money(req) }) : ""}{a.paymentReference ? `${main !== req ? " · " : ""}${a.paymentReference}` : ""}</span>}
                          {a.note && <span className="ml-auto block max-w-[220px] truncate text-xs font-medium text-[var(--text-muted)]" title={a.note}><MessageSquare className="mr-1 inline h-3 w-3" />{a.note}</span>}
                        </td>
                        <td className="hidden px-[18px] py-3 md:table-cell">
                          {sal ? (
                            <div className="flex min-w-[150px] flex-col gap-[5px]">
                              <small className="whitespace-nowrap text-[11.5px] tabular-nums text-[var(--text-muted)]">{money(tx)} / {money(sal)}</small>
                              <div className="h-1.5 rounded-full bg-[var(--bg-soft)]"><i className={cn("block h-full rounded-full transition-[width] duration-700", pct > 80 ? "bg-[var(--warning)]" : "bg-[var(--brand)]")} style={{ width: `${pct}%` }} /></div>
                            </div>
                          ) : <span className="text-[var(--text-muted)]">—</span>}
                        </td>
                        <td className="px-[18px] py-3"><StatusPill s={a.status} label={SV[a.status] ?? a.status} /></td>
                        <td className="px-[18px] py-3">
                          <div className="flex justify-end gap-1.5">
                            {canDecide && a.status === "REQUESTED" && (
                              <>
                                <button type="button" aria-label={tx("m.cp.56")} title={tx("m.cp.56")} onClick={() => setAdvAct({ kind: "rej", a })} className="grid h-8 w-8 place-items-center rounded-[10px] text-[var(--danger-strong)] hover:bg-[var(--danger-soft)]"><X className="h-[15px] w-[15px]" /></button>
                                <button type="button" onClick={() => setAdvAct({ kind: "ok", a })} className={cn(okBtn, "!min-h-8 !px-[11px] !text-[12.5px]")}><Check className="h-[15px] w-[15px]" />{tx("m.cp.58")}</button>
                              </>
                            )}
                            {canDecide && a.status === "APPROVED" && (
                              <button type="button" onClick={() => setAdvAct({ kind: "pay", a })} className="btn-secondary !min-h-8 !px-[11px] !text-[12.5px]"><Banknote className="h-[15px] w-[15px]" />{tx("m.cp.125")}</button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <p className="px-5 py-11 text-center text-[13px] text-[var(--text-muted)]">{t("m.cp.183")}</p>}
        </section>
      </div>

      {openAdj && (
        <AdjustmentModal a={openAdj} emp={empById.get(openAdj.employeeId)} period={periodLabel} canDecide={canDecide} targetHospitalId={targetHospitalId}
          onClose={() => setOpenAdj(null)} onDone={() => { setOpenAdj(null); refresh(); }} />
      )}
      {advAct && (
        <AdvanceActionModal kind={advAct.kind} a={advAct.a} emp={empById.get(advAct.a.employeeId)} taken={takenOf(advAct.a.employeeId, advAct.a.id)} period={periodLabel} targetHospitalId={targetHospitalId}
          onClose={() => setAdvAct(null)} onDone={() => { setAdvAct(null); refresh(); }} />
      )}
      {newOpen && tab === "adj" && (
        <NewAdjustmentModal employees={employees} month={month} year={year} period={periodLabel} targetHospitalId={targetHospitalId}
          onClose={() => setNewOpen(false)} onDone={() => { setNewOpen(false); setAf(""); refresh(); }} />
      )}
      {newOpen && tab === "adv" && (
        <NewAdvanceModal employees={employees} takenOf={(id) => takenOf(id)} month={month} year={year} period={periodLabel} targetHospitalId={targetHospitalId}
          onClose={() => setNewOpen(false)} onDone={() => { setNewOpen(false); setVf(""); refresh(); }} />
      )}
    </div>
  );
}
