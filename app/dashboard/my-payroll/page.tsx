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

const OYN = ["", "Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentyabr", "Oktyabr", "Noyabr", "Dekabr"];
const PS: Record<string, [string, LucideIcon, string]> = {
  DRAFT: ["Qoralama", Clock3, "bg-[var(--warning-soft)] text-[var(--warning-strong)]"],
  APPROVED: ["Tasdiqlangan", CheckCircle, "bg-[var(--success-soft)] text-[var(--success-strong)]"],
  PAID: ["To‘langan", BadgeCheck, "bg-[oklch(94%_.03_250)] text-[oklch(46%_.11_255)] dark:bg-[oklch(32%_.05_255)] dark:text-[oklch(86%_.06_255)]"],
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
    const f = (t: number) => { const k = Math.min(1, (t - t0) / 900); setV(value * (1 - Math.pow(1 - k, 3))); if (k < 1) raf = requestAnimationFrame(f); };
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
  const [open, setOpen] = useState<"b" | "d" | null>(null);
  const [w, setW] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setW(false); const t = setTimeout(() => setW(true), 80); return () => clearTimeout(t); }, [r.id]);
  const B = bon(r), D = ded(r), base = n(r.baseSalary), net = n(r.netSalary), tot = Math.max(1, base + B), dlt = prev ? net - n(prev.netSalary) : 0;
  const BI = ([["Ortiqcha ish", r.overtimeBonus], ["KPI bonus (shartnoma)", r.contractualKpiBonus], ["Bir martalik mukofot", r.oneTimeAward], ["Qo‘shimcha bonus", r.manualBonus]] as [string, any][]).filter((x) => n(x[1]));
  const DI = ([["Yo‘qlik uchun", r.absenceDeduction], ["Erta ketish", r.earlyLeaveDeduction], ["Intizomiy jarima", r.disciplinaryFine], ["Boshqa qonuniy ushlanma", r.otherLawfulDeduction], ["Avans", r.advanceApplied ?? r.advancePaid], ["Qo‘shimcha ushlanma", r.manualDeduction]] as [string, any][]).filter((x) => n(x[1]));
  const draft = r.status === "DRAFT", st = PS[r.status] ?? [r.status, Clock3, ""], SI = st[1];
  const pdf = async () => {
    setBusy(true);
    try { const res = await payrollApi.downloadMyPayslip({ month: r.month, year: r.year }); downloadBlob(res.data, `maosh_varaqasi_${r.month}_${r.year}.pdf`); toast.success("PDF yuklab olindi"); }
    catch { toast.error("PDF yaratishda xatolik"); } finally { setBusy(false); }
  };
  const line = "grid w-full grid-cols-[10px_1fr_auto_18px] items-center gap-2.5 border-t border-[var(--border)] py-[11px] text-left text-sm first:border-t-0";
  return (
    <div key={r.id} className="emp-ddin flex flex-col gap-3.5">
      <div className="flex items-center justify-between"><b className="text-[15px] font-semibold">{OYN[r.month]} {r.year}</b><span className={cn("inline-flex items-center gap-[5px] rounded-full px-[9px] py-1 text-[11.5px] font-semibold", st[2])}><SI className="h-[13px] w-[13px]" />{st[0]}</span></div>
      <div>
        <small className="block text-[12.5px] text-[var(--text-muted)]">{draft ? "Taxminiy sof maosh" : "Sof maosh"}</small>
        <b className="block text-[34px] font-semibold leading-[1.15] tracking-[-.03em] tabular-nums"><CountUp value={net} /><em className="ml-1 text-base font-medium not-italic text-[var(--text-muted)]">so‘m</em></b>
        {prev && (
          <span className={cn("mt-1 inline-flex items-center gap-1 text-[12.5px] font-semibold", dlt >= 0 ? "text-[var(--success-strong)]" : "text-[var(--danger-strong)]")}>
            {dlt >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}{dlt >= 0 ? "+" : "−"}{sum(Math.abs(dlt))} so‘m {OYN[prev.month].toLowerCase()}ga nisbatan
          </span>
        )}
      </div>
      {draft && <div className="flex gap-2.5 rounded-[14px] bg-[var(--warning-soft)] px-[13px] py-[11px] text-[12.5px] leading-snug text-[var(--warning-strong)]"><Info className="mt-px h-[17px] w-[17px] flex-none" />Oy hali yakunlanmagan. Davomat va bonuslar o‘zgarsa, summa ham o‘zgaradi. Rahbar tasdiqlagach yakuniy bo‘ladi.</div>}
      <div aria-hidden className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-[var(--bg-soft)]">
        {([[Math.max(0, base - D), "bg-[var(--brand)]"], [B, "bg-[var(--success)]"], [D, "bg-[repeating-linear-gradient(-45deg,oklch(62%_.14_25)_0_4px,oklch(70%_.12_25)_4px_8px)]"]] as const).map(([v, c], i) =>
          <i key={i} className={cn("block h-full transition-[width] duration-1000 ease-[cubic-bezier(.2,.8,.2,1)]", c)} style={{ width: w ? `${(v / tot) * 100}%` : 0 }} />)}
      </div>
      <div className="flex flex-col">
        <div className={line}><i className="h-2.5 w-2.5 rounded-[3px] bg-[var(--brand)]" /><span>Asosiy maosh</span><b className="font-semibold tabular-nums">{sum(base)}</b><span /></div>
        <button type="button" className={line} aria-expanded={open === "b"} disabled={!BI.length} onClick={() => setOpen(open === "b" ? null : "b")}>
          <i className="h-2.5 w-2.5 rounded-[3px] bg-[var(--success)]" /><span>Jami bonuslar</span><b className={cn("font-semibold tabular-nums", B && "text-[var(--success-strong)]")}>{B ? `+${sum(B)}` : "0"}</b>
          {BI.length ? <ChevronDown className={cn("h-4 w-4 text-[var(--text-muted)] transition-transform", open === "b" && "rotate-180")} /> : <span />}
        </button>
        <Sub on={open === "b"} items={BI} pos />
        <button type="button" className={line} aria-expanded={open === "d"} disabled={!DI.length} onClick={() => setOpen(open === "d" ? null : "d")}>
          <i className="h-2.5 w-2.5 rounded-[3px] bg-[oklch(62%_.14_25)]" /><span>Jami kesimlar</span><b className={cn("font-semibold tabular-nums", D && "text-[var(--danger-strong)]")}>{D ? `−${sum(D)}` : "0"}</b>
          {DI.length ? <ChevronDown className={cn("h-4 w-4 text-[var(--text-muted)] transition-transform", open === "d" && "rotate-180")} /> : <span />}
        </button>
        <Sub on={open === "d"} items={DI} pos={false} />
        <div className={cn(line, "text-[15px]")}><span /><b className="font-semibold">{draft ? "Taxminiy sof maosh" : "Sof maosh"}</b><b className="text-[17px] font-semibold tabular-nums">{sum(net)}</b><span /></div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {([["Ish kunlari", `${n(r.totalWorkDays)} kun`, false], ["Ish soati", `${Math.round(n(r.totalNetWorkMin) / 60)} s`, false], ["Yo‘qlik", `${n(r.totalAbsences)} kun`, n(r.totalAbsences) > 0]] as const).map(([l, v, bad]) => (
          <div key={l} className="rounded-[14px] bg-[var(--bg-soft)] px-3 py-2.5"><small className="block text-[11.5px] text-[var(--text-muted)]">{l}</small><b className={cn("text-[17px] font-semibold tabular-nums", bad && "text-[var(--danger-strong)]")}>{v}</b></div>
        ))}
      </div>
      <button type="button" onClick={pdf} disabled={draft || busy} title={draft ? "Qoralama uchun varaqa yo‘q" : undefined}
        className="flex h-[46px] w-full items-center justify-center gap-2 rounded-[14px] border border-[var(--border)] bg-[var(--bg-card)] text-sm font-semibold disabled:opacity-50">
        {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--text-primary)]" /> : <FileDown className="h-[17px] w-[17px]" />}
        {busy ? "Tayyorlanmoqda..." : "Maosh varaqasi (PDF)"}
      </button>
    </div>
  );
}

export default function MyPayrollPage() {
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
    <EmployeeScreen title="Maoshim" subtitle="Daromadlaringiz nazorati"
      action={<select value={year} onChange={(e) => { setYear(+e.target.value); setSel(null); }} aria-label="Yil" className="input-field !h-10 !w-auto !rounded-[13px] text-[13px] font-semibold">{[CY - 1, CY].map((y) => <option key={y}>{y}</option>)}</select>}>
      <ECard id="pay-hero" delay={40} className="flex flex-col gap-3.5">
        {isLoading ? <><div className="h-7 w-2/5 animate-pulse rounded-lg bg-[var(--bg-soft)]" /><div className="h-11 w-3/4 animate-pulse rounded-lg bg-[var(--bg-soft)]" /><div className="h-44 animate-pulse rounded-[14px] bg-[var(--bg-soft)]" /></>
          : cur ? <Hero r={cur} prev={R[R.indexOf(cur) - 1]} />
          : <div className="flex flex-col items-center gap-2 p-6 text-center text-[var(--text-muted)]"><span className="grid h-[42px] w-[42px] place-items-center rounded-[14px] bg-[var(--bg-soft)]"><Wallet className="h-5 w-5" /></span><b className="text-[var(--text-primary)]">Hisoblangan maosh topilmadi</b><span className="text-[13px]">Oy yakunida hisob-kitob shu yerda chiqadi.</span></div>}
      </ECard>

      <ECard delay={80} className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between"><b className="text-[15px] font-semibold">Oylik hisob-kitoblar tarixi</b>{avg > 0 && <span className="text-[12.5px] text-[var(--text-muted)]">O‘rtacha: {sum(avg)} so‘m</span>}</div>
        {R.length ? (
          <>
            <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Oylar bo‘yicha sof maosh" className="block h-[92px] w-full">
              {Array.from({ length: 12 }, (_, k) => {
                const r = R.find((x) => x.month === k + 1), h = r ? (n(r.netSalary) / mx) * (H - 18) : 0, on = r && r.id === cur?.id, dr = r?.status === "DRAFT";
                return (
                  <g key={k} onClick={() => r && pick(r.id)} className={r ? "cursor-pointer" : ""}>
                    {r ? <rect className="emp-grow" style={{ animationDelay: `${k * 35}ms`, fill: on ? (dr ? "var(--warning)" : "var(--brand)") : dr ? "var(--warning-soft)" : "var(--brand-soft)", stroke: dr ? "var(--warning)" : undefined, strokeDasharray: dr ? "3 2" : undefined }} x={k * bw + bw * 0.18} y={H - 14 - h} width={bw * 0.64} height={h} rx={4} />
                      : <rect x={k * bw + bw * 0.18} y={H - 16} width={bw * 0.64} height={2} rx={1} style={{ fill: "var(--border)" }} />}
                    <text x={k * bw + bw / 2} y={H - 2} textAnchor="middle" style={{ font: "600 10px var(--font-sans, sans-serif)", fill: "var(--text-muted)" }}>{OYN[k + 1][0]}</text>
                  </g>
                );
              })}
            </svg>
            <div className="flex flex-col">
              {R.slice().reverse().map((r) => {
                const st = PS[r.status] ?? [r.status, Clock3, ""], b = bon(r);
                return (
                  <button key={r.id} type="button" onClick={() => pick(r.id)}
                    className={cn("grid w-full grid-cols-[1fr_auto_auto] items-center gap-2.5 border-t border-[var(--border)] px-1 py-3 text-left first:border-t-0", r.id === cur?.id && "rounded-[12px] border-transparent bg-[var(--bg-soft)]")}>
                    <div><b className="block font-semibold">{OYN[r.month]}</b><small className="text-xs text-[var(--text-muted)]">{n(r.totalWorkDays)} ish kuni{b ? ` · +${sum(b)} bonus` : ""}</small></div>
                    <span className={cn("rounded-full px-[9px] py-1 text-[11.5px] font-semibold", st[2])}>{st[0]}</span>
                    <span className="text-right font-semibold tabular-nums">{sum(n(r.netSalary))}</span>
                  </button>
                );
              })}
            </div>
          </>
        ) : !isLoading && <p className="p-3 text-center text-[13px] text-[var(--text-muted)]">Bu yil uchun yozuv yo‘q</p>}
      </ECard>
    </EmployeeScreen>
  );
}
