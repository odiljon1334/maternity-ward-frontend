/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { toast } from "sonner";
import { BadgeCheck, CheckCircle, ChevronDown, Clock3, FileDown, Info, TrendingDown, TrendingUp, Wallet, type LucideIcon } from "lucide-react";
import { downloadBlob, payrollApi } from "@/lib/api";
import { cn, groupThousands } from "@/lib/utils";
import { EmployeeScreen } from "@/components/employee/EmployeeScreen";
import { ECard } from "@/components/employee/ui";
import { t, tn, useT, type PlainKey } from "@/lib/i18n";
import { monthIn, monthName, monthYear } from "@/lib/i18n/format";

const PS: Record<string, [PlainKey, LucideIcon, string]> = {
  DRAFT: ["pay.statusDraft", Clock3, "bg-[var(--warning-soft)] text-[var(--warning-strong)]"],
  APPROVED: ["pay.statusApproved", CheckCircle, "bg-[var(--success-soft)] text-[var(--success-strong)]"],
  PAID: ["pay.statusPaid", BadgeCheck, "bg-[oklch(94%_.03_250)] text-[oklch(46%_.11_255)] dark:bg-[oklch(32%_.05_255)] dark:text-[oklch(86%_.06_255)]"],
};
const n = (v: any) => Number(v ?? 0);
const sum = (v: number) => groupThousands(Math.round(v));
const ded = (r: any) => n(r.absenceDeduction) + n(r.earlyLeaveDeduction) + n(r.disciplinaryFine) + n(r.otherLawfulDeduction) + n(r.advanceApplied ?? r.advancePaid) + n(r.manualDeduction);
const bon = (r: any) => n(r.overtimeBonus) + n(r.contractualKpiBonus) + n(r.oneTimeAward) + n(r.manualBonus);

function CountUp({ value }: { value: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setV(value); return; }
    let raf = 0; const t0 = performance.now();
    const f = (ts: number) => { const k = Math.min(1, (ts - t0) / 900); setV(value * (1 - Math.pow(1 - k, 3))); if (k < 1) raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{sum(v)}</>;
}

const Sub = ({ on, items, pos }: { on: boolean; items: [string, any][]; pos: boolean }) => (
  <div className={cn("grid transition-[grid-template-rows] duration-300", on ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
    <div className="overflow-hidden">{items.map(([l, v]) => <div key={l} className="flex justify-between py-1.5 pl-5 text-[13px] text-[var(--text-muted)]">{l}<b className={cn("font-medium tabular-nums", pos ? "text-[var(--success-strong)]" : "text-[var(--danger-strong)]")}>{pos ? "+" : "−"}{sum(n(v))}</b></div>)}</div>
  </div>
);

function Hero({ r, prev }: { r: any; prev?: any }) {
  useT();
  const [open, setOpen] = useState<"b" | "d" | null>(null);
  const [w, setW] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setW(false); const tm = setTimeout(() => setW(true), 80); return () => clearTimeout(tm); }, [r.id]);
  const B = bon(r), D = ded(r), base = n(r.baseSalary), net = n(r.netSalary), tot = Math.max(1, base + B), dlt = prev ? net - n(prev.netSalary) : 0;
  const BI = ([[t("pay.lineOvertime"), r.overtimeBonus], [t("pay.lineKpi"), r.contractualKpiBonus], [t("pay.lineAward"), r.oneTimeAward], [t("w.pay.manualBonus"), r.manualBonus]] as [string, any][]).filter((x) => n(x[1]));
  const DI = ([[t("pay.lineAbsences"), r.absenceDeduction], [t("pay.lineEarly"), r.earlyLeaveDeduction], [t("pay.lineFine"), r.disciplinaryFine], [t("pay.lineDeduction"), r.otherLawfulDeduction], [t("pay.lineAdvance"), r.advanceApplied ?? r.advancePaid], [t("w.pay.manualDed"), r.manualDeduction]] as [string, any][]).filter((x) => n(x[1]));
  const draft = r.status === "DRAFT", st = PS[r.status], SI = st?.[1] ?? Clock3;
  const pdf = async () => {
    setBusy(true);
    try { const res = await payrollApi.downloadMyPayslip({ month: r.month, year: r.year }); downloadBlob(res.data, `maosh_varaqasi_${r.month}_${r.year}.pdf`); toast.success(t("w.pay.pdfOk")); }
    catch { toast.error(t("pay.payslipDownloadFailed")); } finally { setBusy(false); }
  };
  const line = "grid w-full grid-cols-[10px_1fr_auto_18px] items-center gap-2.5 border-t border-[var(--border)] py-[11px] text-left text-sm first:border-t-0";
  return (
    <div key={r.id} className="emp-ddin flex flex-col gap-3.5">
      <div className="flex items-center justify-between"><b className="text-[15px] font-semibold">{monthYear(r.month, r.year)}</b><span className={cn("inline-flex items-center gap-[5px] rounded-full px-[9px] py-1 text-[11.5px] font-semibold", st?.[2])}><SI className="h-[13px] w-[13px]" />{st ? t(st[0]) : r.status}</span></div>
      <div>
        <small className="block text-[12.5px] text-[var(--text-muted)]">{t(draft ? "w.pay.estNet" : "w.pay.net")}</small>
        <b className="block text-[34px] font-semibold leading-[1.15] tracking-[-.03em] tabular-nums"><CountUp value={net} /><em className="ml-1 text-base font-medium not-italic text-[var(--text-muted)]">{t("unit.som")}</em></b>
        {prev && (
          <span className={cn("mt-1 inline-flex items-center gap-1 text-[12.5px] font-semibold", dlt >= 0 ? "text-[var(--success-strong)]" : "text-[var(--danger-strong)]")}>
            {dlt >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}{dlt >= 0 ? "+" : "−"}{t("w.pay.vsPrev", { sum: sum(Math.abs(dlt)), month: monthIn(prev.month) })}
          </span>
        )}
      </div>
      {draft && <div className="flex gap-2.5 rounded-[14px] bg-[var(--warning-soft)] px-[13px] py-[11px] text-[12.5px] leading-snug text-[var(--warning-strong)]"><Info className="mt-px h-[17px] w-[17px] flex-none" />{t("w.pay.draftInfo")}</div>}
      <div aria-hidden className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-[var(--bg-soft)]">
        {([[Math.max(0, base - D), "bg-[var(--brand)]"], [B, "bg-[var(--success)]"], [D, "bg-[repeating-linear-gradient(-45deg,oklch(62%_.14_25)_0_4px,oklch(70%_.12_25)_4px_8px)]"]] as const).map(([v, c], i) =>
          <i key={i} className={cn("block h-full transition-[width] duration-1000 ease-[cubic-bezier(.2,.8,.2,1)]", c)} style={{ width: w ? `${(v / tot) * 100}%` : 0 }} />)}
      </div>
      <div className="flex flex-col">
        <div className={line}><i className="h-2.5 w-2.5 rounded-[3px] bg-[var(--brand)]" /><span>{t("pay.base")}</span><b className="font-semibold tabular-nums">{sum(base)}</b><span /></div>
        <button type="button" className={line} aria-expanded={open === "b"} disabled={!BI.length} onClick={() => setOpen(open === "b" ? null : "b")}>
          <i className="h-2.5 w-2.5 rounded-[3px] bg-[var(--success)]" /><span>{t("w.pay.bonuses")}</span><b className={cn("font-semibold tabular-nums", B && "text-[var(--success-strong)]")}>{B ? `+${sum(B)}` : "0"}</b>
          {BI.length ? <ChevronDown className={cn("h-4 w-4 text-[var(--text-muted)] transition-transform", open === "b" && "rotate-180")} /> : <span />}
        </button>
        <Sub on={open === "b"} items={BI} pos />
        <button type="button" className={line} aria-expanded={open === "d"} disabled={!DI.length} onClick={() => setOpen(open === "d" ? null : "d")}>
          <i className="h-2.5 w-2.5 rounded-[3px] bg-[oklch(62%_.14_25)]" /><span>{t("w.pay.deductions")}</span><b className={cn("font-semibold tabular-nums", D && "text-[var(--danger-strong)]")}>{D ? `−${sum(D)}` : "0"}</b>
          {DI.length ? <ChevronDown className={cn("h-4 w-4 text-[var(--text-muted)] transition-transform", open === "d" && "rotate-180")} /> : <span />}
        </button>
        <Sub on={open === "d"} items={DI} pos={false} />
        <div className={cn(line, "text-[15px]")}><span /><b className="font-semibold">{t(draft ? "w.pay.estNet" : "w.pay.net")}</b><b className="text-[17px] font-semibold tabular-nums">{sum(net)}</b><span /></div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {([[t("pay.workDays"), tn("unit.days", n(r.totalWorkDays)), false], [t("w.pay.hours"), t("w.pay.hoursVal", { n: Math.round(n(r.totalNetWorkMin) / 60) }), false], [t("pay.absences"), tn("unit.days", n(r.totalAbsences)), n(r.totalAbsences) > 0]] as const).map(([l, v, bad]) => (
          <div key={l} className="rounded-[14px] bg-[var(--bg-soft)] px-3 py-2.5"><small className="block text-[11.5px] text-[var(--text-muted)]">{l}</small><b className={cn("text-[17px] font-semibold tabular-nums", bad && "text-[var(--danger-strong)]")}>{v}</b></div>
        ))}
      </div>
      <button type="button" onClick={pdf} disabled={draft || busy} title={draft ? t("w.pay.noDraftPdf") : undefined}
        className="flex h-[46px] w-full items-center justify-center gap-2 rounded-[14px] border border-[var(--border)] bg-[var(--bg-card)] text-sm font-semibold disabled:opacity-50">
        {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--text-primary)]" /> : <FileDown className="h-[17px] w-[17px]" />}
        {t(busy ? "common.preparing" : "w.pay.pdfBtn")}
      </button>
    </div>
  );
}

export default function MyPayrollPage() {
  useT();
  const CY = dayjs().year();
  const [year, setYear] = useState(CY);
  const [sel, setSel] = useState<string | null>(null);
  const { data = [], isLoading } = useQuery({ queryKey: ["my-payroll", year], queryFn: () => payrollApi.myList({ year }), staleTime: 120_000 });
  const R = useMemo(() => [...(data as any[])].sort((a, b) => a.month - b.month), [data]);
  const cur = R.find((r) => r.id === sel) ?? R[R.length - 1];
  const fin = R.filter((r) => r.status !== "DRAFT");
  const avg = fin.length ? fin.reduce((a, r) => a + n(r.netSalary), 0) / fin.length : 0;
  const mx = Math.max(1, ...R.map((r) => n(r.netSalary))) * 1.1;
  const W = 320, H = 92, bw = W / 12;
  const pick = (id: string) => { setSel(id); document.getElementById("pay-hero")?.scrollIntoView({ behavior: "smooth", block: "nearest" }); };

  return (
    <EmployeeScreen title={t("pay.title")} subtitle={t("w.pay.subtitle")} backHref="/dashboard/more"
      action={<select value={year} onChange={(e) => { setYear(+e.target.value); setSel(null); }} aria-label={t("w.year")} className="input-field !h-10 !w-auto !rounded-[13px] text-[13px] font-semibold">{[CY - 1, CY].map((y) => <option key={y}>{y}</option>)}</select>}>
      <ECard id="pay-hero" delay={40} className="flex flex-col gap-3.5">
        {isLoading ? <><div className="h-7 w-2/5 animate-pulse rounded-lg bg-[var(--bg-soft)]" /><div className="h-11 w-3/4 animate-pulse rounded-lg bg-[var(--bg-soft)]" /><div className="h-44 animate-pulse rounded-[14px] bg-[var(--bg-soft)]" /></>
          : cur ? <Hero r={cur} prev={R[R.indexOf(cur) - 1]} />
          : <div className="flex flex-col items-center gap-2 p-6 text-center text-[var(--text-muted)]"><span className="grid h-[42px] w-[42px] place-items-center rounded-[14px] bg-[var(--bg-soft)]"><Wallet className="h-5 w-5" /></span><b className="text-[var(--text-primary)]">{t("w.pay.empty")}</b><span className="text-[13px]">{t("pay.noDataSub")}</span></div>}
      </ECard>

      <ECard delay={80} className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between"><b className="text-[15px] font-semibold">{t("w.pay.history")}</b>{avg > 0 && <span className="text-[12.5px] text-[var(--text-muted)]">{t("w.pay.avg", { sum: sum(avg) })}</span>}</div>
        {R.length ? (
          <>
            <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t("w.pay.chart")} className="block h-[92px] w-full">
              {Array.from({ length: 12 }, (_, k) => {
                const r = R.find((x) => x.month === k + 1), h = r ? (n(r.netSalary) / mx) * (H - 18) : 0, on = r && r.id === cur?.id, dr = r?.status === "DRAFT";
                return (
                  <g key={k} onClick={() => r && pick(r.id)} className={r ? "cursor-pointer" : ""}>
                    {r ? <rect className="emp-grow" style={{ animationDelay: `${k * 35}ms`, fill: on ? (dr ? "var(--warning)" : "var(--brand)") : dr ? "var(--warning-soft)" : "var(--brand-soft)", stroke: dr ? "var(--warning)" : undefined, strokeDasharray: dr ? "3 2" : undefined }} x={k * bw + bw * 0.18} y={H - 14 - h} width={bw * 0.64} height={h} rx={4} />
                      : <rect x={k * bw + bw * 0.18} y={H - 16} width={bw * 0.64} height={2} rx={1} style={{ fill: "var(--border)" }} />}
                    <text x={k * bw + bw / 2} y={H - 2} textAnchor="middle" style={{ font: "600 10px var(--font-sans, sans-serif)", fill: "var(--text-muted)" }}>{monthName(k + 1)[0]}</text>
                  </g>
                );
              })}
            </svg>
            <div className="flex flex-col">
              {R.slice().reverse().map((r) => {
                const st = PS[r.status], b = bon(r);
                return (
                  <button key={r.id} type="button" onClick={() => pick(r.id)}
                    className={cn("grid w-full grid-cols-[1fr_auto_auto] items-center gap-2.5 border-t border-[var(--border)] px-1 py-3 text-left first:border-t-0", r.id === cur?.id && "rounded-[12px] border-transparent bg-[var(--bg-soft)]")}>
                    <div><b className="block font-semibold">{monthName(r.month)}</b><small className="text-xs text-[var(--text-muted)]">{tn("unit.workDays", n(r.totalWorkDays))}{b ? ` · ${t("w.pay.bonusSuffix", { sum: sum(b) })}` : ""}</small></div>
                    <span className={cn("rounded-full px-[9px] py-1 text-[11.5px] font-semibold", st?.[2])}>{st ? t(st[0]) : r.status}</span>
                    <span className="text-right font-semibold tabular-nums">{sum(n(r.netSalary))}</span>
                  </button>
                );
              })}
            </div>
          </>
        ) : !isLoading && <p className="p-3 text-center text-[13px] text-[var(--text-muted)]">{t("w.pay.noYear")}</p>}
      </ECard>
    </EmployeeScreen>
  );
}
