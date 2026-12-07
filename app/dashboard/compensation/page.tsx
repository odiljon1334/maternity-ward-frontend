/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @next/next/no-img-element */
"use client";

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

const OY = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"];
type TypeKey = "OVERTIME_PAY" | "CONTRACTUAL_KPI_BONUS" | "ONE_TIME_AWARD" | "DISCIPLINARY_FINE" | "OTHER_LAWFUL_DEDUCTION";
const TY: Record<TypeKey, { label: string; sign: 1 | -1; icon: React.ElementType; short: string }> = {
  OVERTIME_PAY:           { label: "Tasdiqlangan overtime to‘lovi", sign: 1, icon: Timer, short: "Overtime" },
  CONTRACTUAL_KPI_BONUS:  { label: "Shartli KPI bonusi", sign: 1, icon: Target, short: "KPI bonusi" },
  ONE_TIME_AWARD:         { label: "Bir martalik mukofot", sign: 1, icon: Award, short: "Mukofot" },
  DISCIPLINARY_FINE:      { label: "Intizomiy jarima", sign: -1, icon: Gavel, short: "Jarima" },
  OTHER_LAWFUL_DEDUCTION: { label: "Boshqa qonuniy ushlanma", sign: -1, icon: Scale, short: "Ushlanma" },
};
const tyOf = (t: string) => TY[t as TypeKey] ?? { label: t, sign: 1 as const, icon: Scale, short: t };

const SA: Record<string, string> = {
  PENDING_EXPLANATION: "Tushuntirish kutilmoqda", PENDING_APPROVAL: "Qaror kutilmoqda", PENDING_ACKNOWLEDGEMENT: "Tanishish kutilmoqda",
  APPROVED: "Tasdiqlangan", APPLIED: "Payrollga qo‘llangan", REJECTED: "Rad etilgan", CANCELLED: "Bekor qilingan",
};
const SV: Record<string, string> = {
  REQUESTED: "So‘ralgan", APPROVED: "Tasdiqlangan", PAID: "To‘langan", APPLIED: "Payrollga qo‘llangan", REJECTED: "Rad etilgan", CANCELLED: "Bekor qilingan",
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
const money = (v: number) => `${groupThousands(Math.round(v))} so‘m`;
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

function TypeBadge({ t }: { t: string }) {
  const ty = tyOf(t);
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
            <DialogPrimitive.Close aria-label="Yopish" className="grid h-9 w-9 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]"><X className="h-4 w-4" /></DialogPrimitive.Close>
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
  const F = a.type === "DISCIPLINARY_FINE";
  const S: [string, React.ElementType, string, string, string?][] = [["dn", FilePlus, "Yozuv yaratildi", `${dd(a.createdAt)} · ${dayjs(a.createdAt).format("HH:mm")}`]];
  if (F) {
    S.push([a.explanationSubmittedAt || a.explanationRefusedAt ? "dn" : a.status === "PENDING_EXPLANATION" ? "cur" : "dn", MessageSquare, "Tushuntirish so‘raldi", `${dd(a.explanationRequestedAt ?? a.createdAt)} · xodimga bildirishnoma yuborildi`]);
    S.push(a.explanationSubmittedAt ? ["dn", MessageSquareText, "Xodim tushuntirish berdi", dd(a.explanationSubmittedAt), a.employeeExplanation]
      : a.explanationRefusedAt ? ["dn", FileX, "Tushuntirishdan bosh tortdi", `Dalolatnoma${a.evidence?.refusalActReference ? ` ${a.evidence.refusalActReference}` : ""}`]
      : ["", MessageSquareText, "Xodim tushuntirishi", "Kutilmoqda"]);
  }
  if (a.decidedAt) {
    const rej = a.status === "REJECTED";
    S.push([rej ? "x" : "dn", Stamp, rej ? "Rad etildi" : F && a.orderNumber ? `Buyruq №${a.orderNumber} (${dd(a.orderDate)})` : "Tasdiqlandi", `${dd(a.decidedAt)}${a.finePercent ? ` · limit ${n(a.finePercent)}%` : ""}`, a.decisionReason]);
  } else {
    S.push([a.status === "PENDING_APPROVAL" ? "cur" : "", Stamp, "Rahbar qarori", a.status === "PENDING_APPROVAL" ? "Sizning qaroringiz kutilmoqda" : "—"]);
  }
  if (F && a.status !== "REJECTED") {
    S.push([a.acknowledgedAt || ["APPROVED", "APPLIED"].includes(a.status) ? "dn" : a.status === "PENDING_ACKNOWLEDGEMENT" ? "cur" : "", PenLine, "Xodim buyruq bilan tanishdi",
      a.status === "PENDING_ACKNOWLEDGEMENT" ? "Xodim ilovada tanishishi kutilmoqda" : a.acknowledgedAt ? dd(a.acknowledgedAt) : "—"]);
  }
  if (a.status !== "REJECTED") S.push([a.status === "APPLIED" ? "dn" : "", Calculator, "Oylikka qo‘llanadi", a.status === "APPLIED" ? "Payroll hisobiga kiritilgan" : "Oylik hisoblanganda avtomatik"]);

  return (
    <div className="ml-1 flex flex-col">
      {S.map(([c, Icon, t, s, q], i) => (
        <div key={i} className="relative grid grid-cols-[22px_1fr] gap-2.5 pb-3.5 last:pb-0">
          {i < S.length - 1 && <span className="absolute bottom-0 left-2.5 top-5 w-0.5 bg-[var(--border)]" aria-hidden />}
          <i className={cn("z-[1] grid h-[22px] w-[22px] place-items-center rounded-full",
            c === "dn" ? "bg-[var(--success)] text-white" : c === "x" ? "bg-[var(--danger)] text-white" : c === "cur" ? "bg-[var(--warning)] text-white shadow-[0_0_0_4px_var(--warning-soft)]" : "bg-[var(--bg-soft)] text-[var(--text-muted)]")}>
            {c === "dn" ? <Check className="h-3 w-3" /> : c === "x" ? <X className="h-3 w-3" /> : <Icon className="h-3 w-3" />}
          </i>
          <div className="min-w-0">
            <b className="block text-[13px] font-semibold">{t}</b>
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
      toast.success(decision === "REJECTED" ? "Qaror saqlandi — xodimga xabar yuborildi" : F ? "Buyruq saqlandi — xodim tanishishi kerak" : "Hisob-kitob tasdiqlandi");
      onDone();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Qaror saqlanmadi"),
  });

  const submit = (decision: "APPROVED" | "REJECTED") => {
    const e: Record<string, string> = {};
    if (!reason.trim()) e.dr = decision === "REJECTED" ? "Rad etish sababi majburiy" : "Qaror asosi majburiy";
    if (decision === "APPROVED") {
      if (!KPI) {
        if (!v) e.aa = "Summani kiriting";
        else if (a.type === "OVERTIME_PAY" && v < proposed) e.aa = "Overtime to‘lovi qonuniy minimal hisoblangan summadan kamaytirilmaydi";
        else if (ty.sign < 0 && v > proposed) e.aa = "Ushlanma dastlab taklif qilingan summadan oshirilmaydi";
      }
      if (F) {
        if (!a.employeeExplanation && !refused) e.rf = "Avval xodim tushuntirishi yoki bosh tortish dalolatnomasi kerak";
        if (refused && !refusalAct.trim()) e.ra = "Dalolatnoma raqami majburiy";
        if (!orderNumber.trim()) e.on = "Buyruq raqami majburiy";
        if (!orderDate) e.od = "Buyruq sanasi majburiy";
        if (Number(finePercent) < 0 || Number(finePercent) > 50) e.fp = "0–50% oralig‘ida";
        if (pct > 30 && !policyRef.trim()) e.pr = "30% dan yuqori jarima uchun ichki mehnat tartibi bandi kerak";
        if (!e.aa && v > limit) e.aa = `Jarima hisoblash bazasining ${pct}% limitidan oshdi`;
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
            {decide.isPending && decide.variables === "REJECTED" ? <span className="h-[15px] w-[15px] animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--danger)]" /> : <><X className="h-4 w-4" />Rad etish</>}
          </button>
          <button type="button" className={okBtn} disabled={decide.isPending} onClick={() => submit("APPROVED")}>
            {decide.isPending && decide.variables === "APPROVED" ? <Spin /> : <><Check className="h-4 w-4" />{F ? "Buyruqni tasdiqlash" : "Tasdiqlash"}</>}
          </button>
        </>
      ) : open ? (
        <div className="col-span-2"><Box icon={Lock}>Qarorni faqat direktor yoki administrator beradi</Box></div>
      ) : undefined}>
      <div className="flex items-center gap-3">
        <Avatar emp={emp ?? a.employee} size={44} />
        <div className="min-w-0 flex-1">
          <b className="block font-semibold">{a.employee?.fullName}</b>
          <small className="text-[12.5px] text-[var(--text-muted)]">{emp?.position?.name ?? "—"}{emp?.baseSalary ? ` · bazaviy oylik ${money(n(emp.baseSalary))}` : ""}</small>
        </div>
        <b className={cn("whitespace-nowrap text-lg font-bold tabular-nums", ty.sign > 0 ? "text-[var(--success-strong)]" : "text-[var(--danger-strong)]")}>{ty.sign > 0 ? "+" : "−"} {money(shown)}</b>
      </div>

      <Box>
        <b className="font-semibold">Sabab:</b> {a.reason}<br />
        <b className="font-semibold">Asos hujjati:</b> {a.policyReference || "—"}
        {F && base ? <><br /><b className="font-semibold">Hisoblash bazasi:</b> {money(base)}</> : null}
        {a.evidence && Object.keys(a.evidence).filter((k) => typeof a.evidence[k] === "string").length > 0 && (
          <><br /><b className="font-semibold">Dalil:</b> {Object.values(a.evidence).filter((x) => typeof x === "string").join(" · ")}</>
        )}
      </Box>

      {a.type === "OVERTIME_PAY" && (
        <Box tone="info" icon={Calculator}>Davomatdan avtomatik hisoblangan: har bir kunning birinchi 2 soati — <b>1,5×</b>, undan keyingisi — <b>2×</b> daqiqalik stavka. 12 soatlik smenada overtimega yo‘l qo‘yilmaydi.</Box>
      )}

      <div>
        <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-[.06em] text-[var(--text-muted)]">Jarayon</h4>
        <Steps a={a} />
      </div>

      {editable && (
        <>
          {KPI ? (
            <Box tone="info" icon={Lock}>Shartli KPI mezoni bajarilgan bo‘lsa hisoblangan summa o‘zgartirilmaydi — <b>{money(proposed)}</b>. Mezon xato bo‘lsa, dalil bilan rad eting.</Box>
          ) : (
            <Fld id="aa" label="Tasdiqlanadigan summa" error={errs.aa}
              hint={a.type === "OVERTIME_PAY" ? "Overtime qonuniy minimal hisoblangan summadan kamaytirilmaydi" : ty.sign < 0 ? "Ushlanma dastlab taklif qilingan summadan oshirilmaydi" : undefined}>
              <input id="aa" inputMode="numeric" value={amount} onChange={(e) => setAmount(fmtIn(num(e.target.value)))} className={inCls(errs.aa)} />
            </Fld>
          )}
          {F && (
            <>
              {!a.employeeExplanation && (
                <div>
                  <label className="flex cursor-pointer items-start gap-2 text-[13px]">
                    <input type="checkbox" checked={refused} onChange={(e) => setRefused(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--brand)]" />
                    Xodim tushuntirish berishdan bosh tortdi (dalolatnoma tuzilgan)
                  </label>
                  {errs.rf && <div className="mt-1 flex items-center gap-1.5 text-xs text-[var(--danger-strong)]"><AlertCircle className="h-[13px] w-[13px]" />{errs.rf}</div>}
                </div>
              )}
              {refused && (
                <Fld id="ra" label="Dalolatnoma raqami" req error={errs.ra}>
                  <input id="ra" value={refusalAct} onChange={(e) => setRefusalAct(e.target.value)} placeholder="Masalan: 7-D" className={inCls(errs.ra)} />
                </Fld>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Fld id="on" label="Buyruq raqami" req error={errs.on}><input id="on" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} placeholder="Masalan: 12-J" className={inCls(errs.on)} /></Fld>
                <Fld id="od" label="Buyruq sanasi" req error={errs.od}><input id="od" type="date" value={orderDate} onChange={(e) => setOrderDate(e.target.value)} className={inCls(errs.od)} /></Fld>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Fld id="fp" label="Jarima limiti, %" hint="Standart 30%, ko‘pi bilan 50%" error={errs.fp}><input id="fp" type="number" min={0} max={50} value={finePercent} onChange={(e) => setFinePercent(e.target.value)} className={inCls(errs.fp)} /></Fld>
                <Fld id="pr" label="Ichki mehnat tartibi bandi" hint="30% dan yuqori bo‘lsa majburiy" error={errs.pr}><input id="pr" value={policyRef} onChange={(e) => setPolicyRef(e.target.value)} className={inCls(errs.pr)} /></Fld>
              </div>
              {base > 0 && (
                <Meter value={v} max={base * 0.5} mark={pct * 2} over={v > limit}
                  left={`Jarima: ${money(v)} (${((v / base) * 100).toFixed(1).replace(".", ",")}%)`} right={`Limit ${pct}% = ${money(limit)}`} />
              )}
            </>
          )}
          <Fld id="dr" label="Qaror asosi" req hint="Rad etishda ham majburiy — xodimga yuboriladi" error={errs.dr}>
            <textarea id="dr" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Masalan: tushuntirish asossiz deb topildi" className={cn(inCls(errs.dr), "resize-none")} />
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
    onSuccess: () => { toast.success(F ? "Yozuv yaratildi — xodimdan tushuntirish so‘raldi" : "Yozuv yaratildi"); onDone(); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Saqlanmadi"),
  });

  const submit = () => {
    const e: Record<string, string> = {};
    if (!employeeId) e.ne = "Xodimni tanlang";
    if (!O && !num(amount)) e.na = "Summani kiriting";
    if (F && !num(base)) e.nc = "Hisoblash bazasini kiriting";
    if (!reason.trim()) e.nr = "Sababni yozing";
    if (T === "CONTRACTUAL_KPI_BONUS" && !policy.trim()) e.np = "KPI bonusi uchun amaldagi KPI nizomi yoki mezon versiyasi kerak";
    if (O && !policy.trim()) e.np = "Jalb qilish asosi/rozilik hujjati kerak";
    if (O && !timesheet.trim()) e.nv = "Vaqt hisobi dalili kerak";
    setErrs(e);
    if (!Object.keys(e).length) create.mutate();
  };

  const policyLabel = T === "CONTRACTUAL_KPI_BONUS" ? "KPI nizomi va mezon bandi" : O ? "Rozilik yoki buyruq hujjati" : F ? "Ichki mehnat tartibi bandi" : T === "ONE_TIME_AWARD" ? "Mukofot asosi" : "Huquqiy asos yoki hujjat";

  return (
    <Modal wide title="Yangi hisob-kitob yozuvi" sub={`${period} davri uchun`} onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Bekor qilish</Button><Button onClick={submit} loading={create.isPending}><Plus className="h-4 w-4" />Yaratish</Button></>}>
      <div className="flex flex-col gap-1.5">
        <span className="text-[12.5px] font-semibold">Hisob turi</span>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-2" role="radiogroup" aria-label="Hisob turi">
          {(Object.keys(TY) as TypeKey[]).map((k) => {
            const t = TY[k];
            const Icon = t.icon;
            return (
              <button key={k} type="button" role="radio" aria-checked={T === k} onClick={() => { setT(k); setErrs({}); }}
                className={cn("flex items-center gap-[9px] rounded-[14px] border px-3 py-2.5 text-left text-[12.5px] font-semibold transition-colors",
                  T === k ? "border-[var(--brand)] bg-[var(--brand-soft)]" : "border-[var(--border-hover)] bg-[var(--bg-card)] hover:bg-[var(--bg-soft)]")}>
                <i className={cn("grid h-7 w-7 flex-shrink-0 place-items-center rounded-[9px]", t.sign > 0 ? "bg-[var(--success-soft)] text-[var(--success-strong)]" : "bg-[var(--danger-soft)] text-[var(--danger-strong)]")}><Icon className="h-[15px] w-[15px]" aria-hidden /></i>
                {t.label}
              </button>
            );
          })}
        </div>
      </div>
      <Fld id="ne" label="Xodim" req error={errs.ne}>
        <select id="ne" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className={inCls(errs.ne)}>
          <option value="">Xodimni tanlang</option>
          {employees.map((e) => <option key={e.id} value={e.id}>{e.fullName}{e.position?.name ? ` — ${e.position.name}` : ""}</option>)}
        </select>
      </Fld>
      {O ? (
        <Box tone="info" icon={Calculator}>Summa <b>davomatdan avtomatik hisoblanadi</b>: oy grafigi normasidan daqiqalik stavka × har kunning birinchi 2 soati 1,5×, keyingisi 2×.</Box>
      ) : (
        <Fld id="na" label={F ? "Taklif qilinayotgan jarima" : "Summa"} req error={errs.na}>
          <input id="na" inputMode="numeric" value={amount} onChange={(e) => setAmount(fmtIn(num(e.target.value)))} placeholder="Masalan: 1 000 000" className={inCls(errs.na)} />
        </Fld>
      )}
      {F && (
        <Fld id="nc" label="Hisoblash bazasi" req hint="Jarima limiti shu summaning foizida tekshiriladi" error={errs.nc}>
          <input id="nc" inputMode="numeric" value={base} onChange={(e) => setBase(fmtIn(num(e.target.value)))} placeholder={emp?.baseSalary ? fmtIn(n(emp.baseSalary)) : "Odatda oylik ish haqi"} className={inCls(errs.nc)} />
        </Fld>
      )}
      <Fld id="nr" label={F ? "Qoidabuzarlik tavsifi" : "Sabab"} req error={errs.nr}>
        <textarea id="nr" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className={cn(inCls(errs.nr), "resize-none")} />
      </Fld>
      <Fld id="np" label={policyLabel} req={T === "CONTRACTUAL_KPI_BONUS" || O} error={errs.np}>
        <input id="np" value={policy} onChange={(e) => setPolicy(e.target.value)} className={inCls(errs.np)} />
      </Fld>
      {O && (
        <Fld id="nv" label="Vaqt hisobi dalili" req error={errs.nv}>
          <input id="nv" value={timesheet} onChange={(e) => setTimesheet(e.target.value)} placeholder="Masalan: tabel, terminal yozuvlari" className={inCls(errs.nv)} />
        </Fld>
      )}
      {F && <Box tone="warn" icon={MessageSquare}>Yaratilgach xodimdan <b>yozma tushuntirish so‘raladi</b>. Qaror tushuntirish (yoki bosh tortish dalolatnomasi) va buyruqdan keyin beriladi.</Box>}
    </Modal>
  );
}

// ─── Avans: qaror, to'lov, yangi so'rov ───────────────────────────────────────

function AdvanceActionModal({ kind, a, emp, taken, period, targetHospitalId, onClose, onDone }: {
  kind: "ok" | "rej" | "pay"; a: any; emp: any; taken: number; period: string; targetHospitalId?: string; onClose: () => void; onDone: () => void;
}) {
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
      toast.success(kind === "ok" ? `${groupThousands(v)} so‘m avans tasdiqlandi` : kind === "pay" ? "Avans to‘landi deb belgilandi" : "Avans so‘rovi rad etildi");
      onDone();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Saqlanmadi"),
  });
  const submit = () => {
    const e: Record<string, string> = {};
    if (kind === "ok") { if (!v) e.va = "Summani kiriting"; else if (sal && v > sal) e.va = "Tasdiqlangan avans bazaviy oylikdan yuqori bo‘lishi mumkin emas"; }
    if (kind === "pay") { if (!v) e.va = "Summani kiriting"; else if (v > appr) e.va = "To‘lov tasdiqlangan avansdan oshmasligi kerak"; if (!ref.trim()) e.vr = "To‘lov hujjati raqami majburiy"; }
    setErrs(e);
    if (!Object.keys(e).length) m.mutate();
  };

  return (
    <Modal title={kind === "pay" ? "Avans to‘lovini qayd etish" : kind === "ok" ? "Avansni tasdiqlash" : "Avans so‘rovini rad etish"} sub={`${a.employee?.fullName} · ${period}`} onClose={onClose}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Bekor qilish</Button>
        {kind === "rej"
          ? <button type="button" className={noBtn} disabled={m.isPending} onClick={submit}>{m.isPending ? "..." : "Rad etish"}</button>
          : <button type="button" className={okBtn} disabled={m.isPending} onClick={submit}>{m.isPending ? <Spin /> : kind === "pay" ? "To‘landi" : "Tasdiqlash"}</button>}
      </>}>
      <Box>
        <b className="font-semibold">So‘ralgan:</b> {money(req)}{appr ? <> · <b className="font-semibold">Tasdiqlangan:</b> {money(appr)}</> : null}<br />
        {sal ? <><b className="font-semibold">Bazaviy oylik:</b> {money(sal)} · </> : null}<b className="font-semibold">Bu oy boshqa avanslar:</b> {money(taken)}
        {a.note ? <><br /><b className="font-semibold">Izoh:</b> {a.note}</> : null}
      </Box>
      {kind === "ok" && (
        <>
          <Fld id="va" label="Tasdiqlanadigan summa" req hint={sal ? `Qolgan limit: ${money(rest)}` : undefined} error={errs.va}>
            <input id="va" inputMode="numeric" value={amount} onChange={(e) => setAmount(fmtIn(num(e.target.value)))} className={inCls(errs.va)} />
          </Fld>
          <Fld id="vn" label="Izoh"><input id="vn" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ixtiyoriy izoh" className="input-field" /></Fld>
          {sal > 0 && taken + v > sal && <Box tone="warn" icon={AlertTriangle}>Bu oy jami avans {money(taken + v)} bo‘ladi — bazaviy oylikdan {money(taken + v - sal)} ortiq</Box>}
        </>
      )}
      {kind === "pay" && (
        <>
          <Fld id="va" label="To‘langan summa" req hint="Tasdiqlangan avansdan oshmasligi kerak" error={errs.va}>
            <input id="va" inputMode="numeric" value={amount} onChange={(e) => setAmount(fmtIn(num(e.target.value)))} className={inCls(errs.va)} />
          </Fld>
          <Fld id="vr" label="To‘lov hujjati raqami" req error={errs.vr}>
            <input id="vr" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Masalan: PP-00912" className={inCls(errs.vr)} />
          </Fld>
        </>
      )}
      {kind === "rej" && (
        <Fld id="vn" label="Rad etish sababi"><textarea id="vn" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Xodimga yuboriladi" className="input-field resize-none" /></Fld>
      )}
    </Modal>
  );
}

function NewAdvanceModal({ employees, takenOf, month, year, period, targetHospitalId, onClose, onDone }: {
  employees: any[]; takenOf: (id: string) => number; month: number; year: number; period: string; targetHospitalId?: string; onClose: () => void; onDone: () => void;
}) {
  const [employeeId, setEmployeeId] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [errs, setErrs] = useState<Record<string, string>>({});
  const emp = employees.find((e) => e.id === employeeId);
  const sal = n(emp?.baseSalary), v = num(amount), t = employeeId ? takenOf(employeeId) : 0;
  const create = useMutation({
    mutationFn: () => compensationApi.createAdvance({ employeeId, month, year, amount: v, note: note.trim() || undefined }, { targetHospitalId }),
    onSuccess: () => { toast.success("Avans so‘rovi yaratildi"); onDone(); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Saqlanmadi"),
  });
  const submit = () => {
    const e: Record<string, string> = {};
    if (!employeeId) e.ne = "Xodimni tanlang";
    if (!v) e.na = "Summani kiriting";
    else if (sal && v > sal) e.na = "Avans bazaviy oylikdan yuqori bo‘lishi mumkin emas";
    else if (sal && t + v > sal) e.na = "Oy davomidagi avanslar jami bazaviy oylikdan oshmasligi kerak";
    setErrs(e);
    if (!Object.keys(e).length) create.mutate();
  };
  return (
    <Modal title="Avans kiritish" sub={`${period} davri uchun`} onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Bekor qilish</Button><Button onClick={submit} loading={create.isPending}>Saqlash</Button></>}>
      <Fld id="ne" label="Xodim" req error={errs.ne}>
        <select id="ne" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className={inCls(errs.ne)}>
          <option value="">Xodimni tanlang</option>
          {employees.map((e) => <option key={e.id} value={e.id}>{e.fullName}{e.position?.name ? ` — ${e.position.name}` : ""}</option>)}
        </select>
      </Fld>
      {emp && sal > 0 && <Meter value={t + v} max={sal} over={t + v > sal} left={`Bu oy: ${money(t)} + ${money(v)}`} right={`Limit ${money(sal)}`} />}
      <Fld id="na" label="Avans summasi" req error={errs.na}>
        <input id="na" inputMode="numeric" value={amount} onChange={(e) => setAmount(fmtIn(num(e.target.value)))} placeholder="Masalan: 1 000 000" className={inCls(errs.na)} />
      </Fld>
      <Fld id="nn" label="Izoh"><input id="nn" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ixtiyoriy izoh" className="input-field" /></Fld>
      <Box icon={Info}>Avans — jarima yoki qarz emas, oylik hisobiga oldindan to‘lov. Oylik hisoblanganda avtomatik ushlanadi.</Box>
    </Modal>
  );
}

// ─── SAHIFA ────────────────────────────────────────────────────────────────────

export default function CompensationPage() {
  const qc = useQueryClient();
  const { user, selectedHospital } = useAuthStore();
  const targetHospitalId = isSuperLike(user?.role) ? selectedHospital?.id : undefined;
  // Qaror va to'lov — backend: SUPER_ADMIN, ADMIN, DIRECTOR (ASSISTANT_ADMIN faqat ko'radi va yaratadi)
  const canDecide = user?.role !== "ASSISTANT_ADMIN";
  const [period, setPeriod] = useState(() => dayjs().startOf("month"));
  const month = period.month() + 1, year = period.year();
  const periodLabel = `${OY[period.month()]} ${year}`;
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
      { Icon: TrendingUp, l: "Qo‘shimcha to‘lovlar", v: `+ ${money(pos)}`, c: "text-[var(--success-strong)]", p: "tasdiqlangan KPI, overtime, mukofot" },
      { Icon: TrendingDown, l: "Ushlanmalar", v: `− ${money(neg)}`, c: "text-[var(--danger-strong)]", p: "jarima va qonuniy ushlanma" },
      { Icon: Hourglass, l: "Qaror kutilmoqda", v: String(pendAdj), c: "", p: "ta yozuv" },
      { Icon: MessageSquareDashed, l: "Tushuntirish kutilmoqda", v: String(ADJ.filter((a) => a.status === "PENDING_EXPLANATION").length), c: "", p: "xodimdan javob" },
    ];
  })() : (() => {
    const s = (k: string) => ADV.filter((a) => a.status === k);
    return [
      { Icon: Inbox, l: "Yangi so‘rovlar", v: String(reqAdv), c: "", p: "ta qaror kutmoqda" },
      { Icon: BadgeCheck, l: "Tasdiqlangan, to‘lanmagan", v: money(s("APPROVED").reduce((x, a) => x + n(a.approvedAmount), 0)), c: "", p: `${s("APPROVED").length} ta avans` },
      { Icon: Banknote, l: "To‘langan", v: `+ ${money(s("PAID").reduce((x, a) => x + n(a.paidAmount), 0))}`, c: "text-[var(--success-strong)]", p: "oylikdan ushlanadi" },
      { Icon: Users, l: "Avans olganlar", v: String(new Set(ADV.filter((a) => ["APPROVED", "PAID"].includes(a.status)).map((a) => a.employeeId)).size), c: "", p: "nafar xodim" },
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
      <Topbar title="KPI, jarima va avans" subtitle="Qonuniy asos va qaror auditi bilan hisob-kitob" />
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 p-4 lg:p-6">
        <section className="card flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-3">
          <div className="flex gap-1 rounded-[14px] bg-[var(--bg-soft)] p-1" role="tablist" aria-label="Bo'lim">
            {([["adj", "Hisob-kitob", Scale, pendAdj], ["adv", "Avanslar", HandCoins, reqAdv]] as const).map(([k, l, Icon, c]) => (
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
              <button type="button" aria-label="Oldingi oy" onClick={() => setPeriod((p) => p.subtract(1, "month"))} className="grid h-8 w-8 place-items-center rounded-[9px] text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"><ChevronLeft className="h-4 w-4" /></button>
              <b className="min-w-[118px] text-center text-[13.5px] font-semibold">{periodLabel}</b>
              <button type="button" aria-label="Keyingi oy" onClick={() => setPeriod((p) => p.add(1, "month"))} className="grid h-8 w-8 place-items-center rounded-[9px] text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"><ChevronRight className="h-4 w-4" /></button>
            </div>
            <Button onClick={() => setNewOpen(true)} disabled={empQ.isLoading || empQ.isError}><Plus className="h-4 w-4" />{tab === "adj" ? "Yangi yozuv" : "Avans kiritish"}</Button>
          </div>
        </section>

        {empQ.isError && (
          <StatePanel kind="error" title="Xodimlar ro‘yxatini yuklab bo‘lmadi" description="Yangi yozuv yaratish uchun ro‘yxatni qayta yuklang." actionLabel="Qayta urinish" onAction={() => void empQ.refetch()} actionLoading={empQ.isFetching} className="min-h-32" />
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
              <h2 className="text-[15px] font-semibold">{tab === "adj" ? "Hisob-kitob yozuvlari" : "Avans so‘rovlari"}</h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {tab === "adj" ? "Har bir to‘lov va ushlanma — asos hujjati, qaror va audit bilan" : "Avans — oylik hisobiga oldindan to‘lov. Oy davomidagi avanslar jami bazaviy oylikdan oshmaydi"}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {tab === "adj"
                ? ([["", "Hammasi"], ["pend", "Kutilmoqda"], ["pos", "To‘lovlar"], ["neg", "Ushlanmalar"]] as const).map(([k, l]) => <button key={k} type="button" onClick={() => setAf(k)} className={chip(af === k)}>{l}</button>)
                : ([["", "Hammasi"], ["REQUESTED", "So‘ralgan"], ["APPROVED", "Tasdiqlangan"], ["PAID", "To‘langan"]] as const).map(([k, l]) => <button key={k} type="button" onClick={() => setVf(k)} className={chip(vf === k)}>{l}</button>)}
            </div>
          </div>

          {activeQ.isError ? (
            <div className="p-4"><StatePanel kind="error" title="Ma'lumotlarni yuklab bo‘lmadi" actionLabel="Qayta urinish" onAction={() => void activeQ.refetch()} actionLoading={activeQ.isFetching} /></div>
          ) : activeQ.isLoading ? (
            <div className="flex flex-col gap-2 p-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-12 animate-pulse rounded-[12px] bg-[var(--bg-soft)]" />)}</div>
          ) : tab === "adj" ? (
            adjList.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead>
                    <tr className="bg-[var(--bg-soft)] text-[11.5px] font-semibold text-[var(--text-muted)]">
                      <th className="px-[18px] py-[11px]">Xodim</th><th className="px-[18px] py-[11px]">Turi</th>
                      <th className="hidden px-[18px] py-[11px] md:table-cell">Asos</th><th className="px-[18px] py-[11px]">Holat</th>
                      <th className="px-[18px] py-[11px] text-right">Summa</th>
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
                          <td className="px-[18px] py-3"><TypeBadge t={a.type} /></td>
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
            ) : <p className="px-5 py-11 text-center text-[13px] text-[var(--text-muted)]">Bu davr uchun yozuv yo‘q</p>
          ) : advList.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="bg-[var(--bg-soft)] text-[11.5px] font-semibold text-[var(--text-muted)]">
                    <th className="px-[18px] py-[11px]">Xodim</th><th className="px-[18px] py-[11px] text-right">Summa</th>
                    <th className="hidden px-[18px] py-[11px] md:table-cell">Oylik limiti</th><th className="px-[18px] py-[11px]">Holat</th><th className="px-[18px] py-[11px]" />
                  </tr>
                </thead>
                <tbody>
                  {advList.map((a, i) => {
                    const emp = empById.get(a.employeeId);
                    const sal = n(emp?.baseSalary), t = takenOf(a.employeeId), pct = sal ? Math.min(100, (t / sal) * 100) : 0;
                    const main = n(a.paidAmount ?? a.approvedAmount ?? a.requestedAmount), req = n(a.requestedAmount);
                    const byEmp = a.requestedBy?.employee?.id ? a.requestedBy.employee.id === a.employeeId : undefined;
                    return (
                      <tr key={a.id} className="oc-row border-t border-[var(--border)] hover:bg-[var(--bg-soft)]" style={{ animationDelay: `${i * 25}ms` }}>
                        <td className="px-[18px] py-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar emp={emp ?? a.employee} />
                            <div className="min-w-0"><b className="block whitespace-nowrap font-semibold">{a.employee?.fullName}</b>
                              <small className="whitespace-nowrap text-xs text-[var(--text-muted)]">{byEmp === undefined ? "" : byEmp ? "Xodim so‘ragan · " : "Rahbar kiritgan · "}{dd(a.createdAt)}</small></div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-3 text-right font-bold tabular-nums">
                          {money(main)}
                          {(main !== req || a.paymentReference) && <span className="block text-xs font-medium text-[var(--text-muted)]">{main !== req ? `so‘ralgan ${money(req)}` : ""}{a.paymentReference ? `${main !== req ? " · " : ""}${a.paymentReference}` : ""}</span>}
                          {a.note && <span className="ml-auto block max-w-[220px] truncate text-xs font-medium text-[var(--text-muted)]" title={a.note}><MessageSquare className="mr-1 inline h-3 w-3" />{a.note}</span>}
                        </td>
                        <td className="hidden px-[18px] py-3 md:table-cell">
                          {sal ? (
                            <div className="flex min-w-[150px] flex-col gap-[5px]">
                              <small className="whitespace-nowrap text-[11.5px] tabular-nums text-[var(--text-muted)]">{money(t)} / {money(sal)}</small>
                              <div className="h-1.5 rounded-full bg-[var(--bg-soft)]"><i className={cn("block h-full rounded-full transition-[width] duration-700", pct > 80 ? "bg-[var(--warning)]" : "bg-[var(--brand)]")} style={{ width: `${pct}%` }} /></div>
                            </div>
                          ) : <span className="text-[var(--text-muted)]">—</span>}
                        </td>
                        <td className="px-[18px] py-3"><StatusPill s={a.status} label={SV[a.status] ?? a.status} /></td>
                        <td className="px-[18px] py-3">
                          <div className="flex justify-end gap-1.5">
                            {canDecide && a.status === "REQUESTED" && (
                              <>
                                <button type="button" aria-label="Rad etish" title="Rad etish" onClick={() => setAdvAct({ kind: "rej", a })} className="grid h-8 w-8 place-items-center rounded-[10px] text-[var(--danger-strong)] hover:bg-[var(--danger-soft)]"><X className="h-[15px] w-[15px]" /></button>
                                <button type="button" onClick={() => setAdvAct({ kind: "ok", a })} className={cn(okBtn, "!min-h-8 !px-[11px] !text-[12.5px]")}><Check className="h-[15px] w-[15px]" />Tasdiqlash</button>
                              </>
                            )}
                            {canDecide && a.status === "APPROVED" && (
                              <button type="button" onClick={() => setAdvAct({ kind: "pay", a })} className="btn-secondary !min-h-8 !px-[11px] !text-[12.5px]"><Banknote className="h-[15px] w-[15px]" />To‘landi</button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <p className="px-5 py-11 text-center text-[13px] text-[var(--text-muted)]">Bu davr uchun avans so‘rovi yo‘q</p>}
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
