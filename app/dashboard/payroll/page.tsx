/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @next/next/no-img-element */
"use client";
import { t, useT } from "@/lib/i18n";
import { monthName, monthYear } from "@/lib/i18n/format";

import { useEffect, useMemo, useState, useDeferredValue } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { toast } from "sonner";
import {
  AlertTriangle, Banknote, Calculator, Check, CheckCircle2, DollarSign, Download, FileSpreadsheet, FileText,
  Info, Search, TrendingDown, TrendingUp, Users, Wallet, X,
} from "lucide-react";
import dayjs from "dayjs";
import { departmentsApi, downloadBlob, payrollApi, photoThumbUrl } from "@/lib/api";
import { Topbar } from "@/components/layout/Topbar";
import { Button, StatePanel, useConfirmation } from "@/components/ui";
import { cn, getAvatarColor, getInitials, groupThousands, isSuperLike } from "@/lib/utils";
import { matchesSearch } from "@/lib/search";
import { useAuthStore } from "@/stores/auth";

// ─── Dizayn (StaffPlusPRO Maosh) ──────────────────────────────────────────────

const STATUS: Record<string, { label: string; cls: string }> = {
  DRAFT:    { get label() { return t("m.py.1"); }, cls: "bg-[var(--bg-soft)] text-[var(--text-muted)]" },
  APPROVED: { get label() { return t("m.py.2"); }, cls: "bg-[var(--brand-soft)] text-[var(--brand-strong)]" },
  PAID:     { get label() { return t("m.py.3"); }, cls: "bg-[var(--success-soft)] text-[var(--success-strong)]" },
};
const n = (v: any) => Number(v || 0);
const nm = (v: number) => groupThousands(Math.round(v));
const money = (v: number) => t("m.py.4", { v1: nm(v) });
const short = (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(2)} mlrd` : v >= 1e6 ? `${(v / 1e6).toFixed(1)} mln` : `${Math.round(v / 1e3)} ming`);

/** Kesim (avanssiz): yo'qlik, erta ketish, haqsiz ta'til, intizomiy va boshqa qonuniy ushlanmalar */
const dedOf = (r: any) => n(r.absenceDeduction) + n(r.earlyLeaveDeduction) + n(r.unpaidLeaveDeduction) + n(r.disciplinaryFine) + n(r.otherLawfulDeduction) + n(r.manualDeduction);
const bonOf = (r: any) => n(r.overtimeBonus) + n(r.contractualKpiBonus) + n(r.oneTimeAward) + n(r.manualBonus);
const advOf = (r: any) => n(r.advanceApplied || r.advancePaid);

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

function Modal({ title, sub, children, footer, onClose }: { title: string; sub?: string; children: React.ReactNode; footer: React.ReactNode; onClose: () => void }) {
  useT();
  return (
    <DialogPrimitive.Root open onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ui-dialog-backdrop" />
        <DialogPrimitive.Content className="ui-dialog-panel !max-w-[480px] !p-0">
          <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
            <div className="min-w-0">
              <DialogPrimitive.Title className="text-[17px] font-semibold">{title}</DialogPrimitive.Title>
              {sub && <DialogPrimitive.Description className="text-[12.5px] text-[var(--text-muted)]">{sub}</DialogPrimitive.Description>}
            </div>
            <DialogPrimitive.Close aria-label={t("m.py.5")} className="grid h-9 w-9 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]"><X className="h-4 w-4" /></DialogPrimitive.Close>
          </div>
          <div className="max-h-[65vh] overflow-y-auto px-5 py-4">{children}</div>
          <div className="flex justify-end gap-2 border-t border-[var(--border)] px-5 py-3.5">{footer}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** Maosh varaqasi — hisob-kitob tafsiloti + PDF */
function SlipModal({ r, period, onClose, onPdf, pdfLoading }: { r: any; period: string; onClose: () => void; onPdf: () => void; pdfLoading: boolean }) {
  useT();
  const row = (l: string, v: number, sign?: "neg" | "pos") =>
    v ? (
      <div className="flex justify-between border-t border-[var(--border)] py-[9px] text-[13.5px]">
        <span className="text-[var(--text-muted)]">{l}</span>
        <b className={cn("font-semibold tabular-nums", sign === "neg" && "text-[var(--danger-strong)]", sign === "pos" && "text-[var(--success-strong)]")}>{sign === "neg" ? "−" : sign === "pos" ? "+" : ""}{money(v)}</b>
      </div>
    ) : null;
  const law = n(r.disciplinaryFine) + n(r.otherLawfulDeduction);
  return (
    <Modal title={t("m.py.6")} sub={`${r.employee?.fullName} · ${period}`} onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>{t("m.py.5")}</Button><Button onClick={onPdf} loading={pdfLoading}><Download className="h-4 w-4" />{t("m.py.7")}</Button></>}>
      <div className="mb-3 flex items-center gap-3 rounded-[16px] bg-[var(--bg-soft)] p-3">
        <Avatar emp={r.employee} size={44} />
        <div className="min-w-0">
          <b className="block font-semibold">{r.employee?.fullName}</b>
          <span className="text-[12.5px] text-[var(--text-muted)]">{r.employee?.department?.name || "—"} · {r.employee?.position?.name || "—"}{r.employee?.employeeNo ? t("m.py.8", { employeeNo: r.employee.employeeNo }) : ""}</span>
        </div>
      </div>
      <div className="flex flex-col">
        <div className="flex justify-between py-[9px] text-[13.5px]"><span className="text-[var(--text-muted)]">{t("m.py.9")}</span><b className="font-semibold tabular-nums">{money(n(r.baseSalary))}</b></div>
        <div className="flex justify-between border-t border-[var(--border)] py-[9px] text-[13.5px]"><span className="text-[var(--text-muted)]">{t("m.py.10")}</span><b className="font-semibold">{t("m.lf13.1", { v1: r.totalWorkDays ?? 0 })}</b></div>
        {row(t("m.py.11", { v1: r.totalAbsences ?? 0 }), n(r.absenceDeduction), "neg")}
        {row(t("m.py.12", { v1: r.totalEarlyMin ?? 0 }), n(r.earlyLeaveDeduction), "neg")}
        {row(t("m.py.13", { v1: r.unpaidLeaveDays ?? 0 }), n(r.unpaidLeaveDeduction), "neg")}
        {row(t("m.py.14"), n(r.overtimeBonus), "pos")}
        {row(t("m.py.15"), n(r.contractualKpiBonus), "pos")}
        {row(t("m.py.16"), n(r.oneTimeAward), "pos")}
        {row(t("m.py.17"), n(r.manualBonus), "pos")}
        {n(r.grossSalary) > 0 && (
          <div className="flex justify-between border-t border-dashed border-[var(--border-hover)] py-[9px] text-[13.5px]">
            <span className="font-semibold">{t("m.py.18")}</span><b className="font-semibold tabular-nums">{money(n(r.grossSalary))}</b>
          </div>
        )}
        {row(t("m.py.19"), law, "neg")}
        {row(t("m.py.20"), n(r.manualDeduction), "neg")}
        {row(t("m.py.21"), advOf(r), "neg")}
        {n(r.deferredDeduction) + n(r.deferredAdvance) > 0 && (
          <div className="flex justify-between border-t border-[var(--border)] py-[9px] text-[13px]">
            <span className="text-[var(--text-muted)]">{t("m.py.22")}</span>
            <b className="font-medium tabular-nums text-[var(--text-muted)]">{money(n(r.deferredDeduction) + n(r.deferredAdvance))}</b>
          </div>
        )}
        {n(r.totalLateMin) > 0 && (
          <div className="flex justify-between border-t border-[var(--border)] py-[9px] text-[13px]">
            <span className="text-[var(--text-muted)]">{t("m.py.23", { totalLateMin: r.totalLateMin })}</span><b className="font-medium text-[var(--text-muted)]">0</b>
          </div>
        )}
        <div className="flex items-baseline justify-between border-t-2 border-[var(--text-primary)] pt-2.5 text-base">
          <span className="font-semibold">{t("m.py.24")}</span>
          <b className="text-[22px] font-semibold tabular-nums text-[var(--success-strong)]">{money(n(r.netSalary))}</b>
        </div>
      </div>
    </Modal>
  );
}

export default function PayrollPage() {
  useT();
  const qc = useQueryClient();
  const { confirm } = useConfirmation();
  const { user, selectedHospital } = useAuthStore();
  const targetHospitalId = isSuperLike(user?.role) ? (selectedHospital?.id || undefined) : undefined;
  const params = targetHospitalId ? { targetHospitalId } : undefined;

  const [month, setMonth] = useState(dayjs().month() + 1);
  const [year, setYear] = useState(dayjs().year());
  const [deptFilter, setDeptFilter] = useState("");
  const [query, setQuery] = useState("");
  const q = useDeferredValue(query);
  const [status, setStatus] = useState("");
  const [showCalc, setShowCalc] = useState(false);
  const [slip, setSlip] = useState<any | null>(null);
  const [pdfLoading, setPdfLoading] = useState<string | null>(null);
  const period = monthYear(month, year);
  // Oxirgi hisoblashda maosh hisoblanmagan xodimlar
  const [skipped, setSkipped] = useState<{ period: string; list: any[] } | null>(null);

  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["payroll", month, year, deptFilter, targetHospitalId],
    queryFn: () => payrollApi.list({ month, year, departmentId: deptFilter || undefined, targetHospitalId }),
    staleTime: 5 * 60_000,
  });
  const { data: departments = [] } = useQuery({
    queryKey: ["departments", targetHospitalId],
    queryFn: () => departmentsApi.list(params),
    staleTime: 10 * 60_000,
  });
  const records: any[] = useMemo(() => (Array.isArray(data) ? data : data?.data ?? []), [data]);
  useEffect(() => { setStatus(""); }, [month, year]);

  const generateMutation = useMutation({
    mutationFn: () => payrollApi.generate({ month, year, departmentId: deptFilter || undefined }, params),
    onSuccess: (res: any) => {
      qc.invalidateQueries({ queryKey: ["payroll"] });
      const list = (res?.results ?? []).filter((r: any) => r.status === "error");
      setSkipped({ period, list });
      if (list.length) toast.warning(t("m.py.skip.toast", { n: list.length }));
      else toast.success(t("m.py.25"));
      setShowCalc(false);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || t("m.py.26")),
  });
  const approveMutation = useMutation({
    mutationFn: (id: string) => payrollApi.approve(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["payroll"] }); toast.success(t("m.py.27")); },
    onError: (e: any) => toast.error(e?.response?.data?.message || t("m.py.28")),
  });
  // Barchasini tasdiqlash: har biri alohida; davomati tekshirilmaganlarni backend rad etadi
  const bulkMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const res = await Promise.allSettled(ids.map((id) => payrollApi.approve(id)));
      return { ok: res.filter((r) => r.status === "fulfilled").length, fail: res.filter((r) => r.status === "rejected").length };
    },
    onSuccess: ({ ok, fail }) => {
      qc.invalidateQueries({ queryKey: ["payroll"] });
      toast.success(t("m.py.x.approved", { ok }) + (fail ? t("m.py.x.skipped", { fail }) : ""));
    },
  });
  // To'langan deb belgilash: faqat tasdiqlanganlar, qaytarib bo'lmaydi
  const payMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const res = await Promise.allSettled(ids.map((id) => payrollApi.markPaid(id)));
      return { ok: res.filter((r) => r.status === "fulfilled").length, fail: res.filter((r) => r.status === "rejected").length };
    },
    onSuccess: ({ ok, fail }) => {
      qc.invalidateQueries({ queryKey: ["payroll"] });
      if (ok) toast.success(t("m.py.pay.ok", { ok }));
      if (fail) toast.error(t("m.py.pay.fail", { fail }));
    },
  });
  const pay = async (rows: any[]) => {
    const ok = await confirm({
      title: t("m.py.pay.q"),
      description: t("m.py.pay.body", { who: rows.length === 1 ? rows[0].employee?.fullName ?? "" : t("m.py.pay.n", { n: rows.length }), sum: money(rows.reduce((a, r) => a + n(r.netSalary), 0)) }),
      confirmLabel: t("m.py.pay.btn"), cancelLabel: t("m.py.67"), tone: "primary",
    });
    if (ok) payMutation.mutate(rows.map((r) => r.id));
  };

  const handleExcel = async () => {
    try {
      const res = await payrollApi.exportExcel({ month, year, departmentId: deptFilter || undefined, targetHospitalId });
      downloadBlob(res.data, `maosh-${year}-${month}.xlsx`);
    } catch { toast.error(t("m.py.29")); }
  };
  const handlePdf = async (r: any) => {
    setPdfLoading(r.employee.id);
    try {
      const res = await payrollApi.downloadPayslip(r.employee.id, { month, year });
      downloadBlob(res.data, t("m.py.30", { v1: r.employee.fullName.replace(/\s+/g, "_"), month, year }));
      toast.success(t("m.py.31"));
    } catch { toast.error(t("m.py.32")); }
    finally { setPdfLoading(null); }
  };

  const sum = (f: (r: any) => number) => records.reduce((a, r) => a + f(r), 0);
  const kpi = [
    { l: t("m.py.33"), v: String(records.length), Icon: Users, tone: "bg-[var(--brand-soft)] text-[var(--brand-strong)]" },
    { l: t("m.py.34"), v: t("m.py.4", { v1: short(sum((r) => n(r.netSalary))) }), Icon: DollarSign, tone: "bg-[var(--success-soft)] text-[var(--success-strong)]" },
    { l: t("m.py.35"), v: `−${short(sum(dedOf))}`, Icon: TrendingDown, tone: "bg-[var(--danger-soft)] text-[var(--danger-strong)]" },
    { l: t("m.py.36"), v: `+${short(sum(bonOf))}`, Icon: TrendingUp, tone: "bg-[var(--accent-soft)] text-[var(--accent-strong)]" },
  ];

  // Bo'limlar kesimida fond (sof, qo'shimcha, kesim ulushi)
  const byDept = useMemo(() => {
    const m: Record<string, { net: number; ded: number; bon: number }> = {};
    for (const r of records) {
      const k = r.employee?.department?.name || t("m.py.37");
      const o = (m[k] ??= { net: 0, ded: 0, bon: 0 });
      o.net += n(r.netSalary); o.ded += dedOf(r); o.bon += bonOf(r);
    }
    const e = Object.entries(m).sort((a, b) => b[1].net - a[1].net);
    return { e, max: Math.max(1, ...e.map(([, o]) => o.net + o.ded + o.bon)) };
  }, [records]);

  const count = (s: string) => records.filter((r) => !s || r.status === s).length;
  const drafts = records.filter((r) => r.status === "DRAFT");
  const approved = records.filter((r) => r.status === "APPROVED");
  const list = records.filter((r) => (!status || r.status === status) && (!q.trim() || matchesSearch(q, [r.employee?.fullName])));
  const years = [dayjs().year(), dayjs().year() - 1, dayjs().year() - 2];

  return (
    <div className="min-h-screen">
      <Topbar title={t("m.py.38")} subtitle={monthYear(month, year)} />
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 p-4 lg:p-6">
        <section className="card flex flex-wrap items-center gap-2.5 p-3.5">
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))} aria-label={t("m.py.39")} className="input-field !w-auto min-w-[130px]">
            {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{monthName(i + 1)}</option>)}
          </select>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label={t("m.py.40")} className="input-field !w-[100px]">
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} aria-label={t("m.py.41")} className="input-field !w-auto min-w-[160px]">
            <option value="">{t("m.py.42")}</option>
            {(departments as any[]).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <div className="relative min-w-[180px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("m.py.43")} aria-label={t("m.py.44")} className="input-field !pl-10" />
          </div>
          <span className="hidden h-7 w-px bg-[var(--border)] lg:block" aria-hidden />
          <Button variant="secondary" size="sm" onClick={handleExcel}><FileSpreadsheet className="h-4 w-4 text-[var(--success-strong)]" />Excel</Button>
          <Button size="sm" onClick={() => setShowCalc(true)}><Calculator className="h-4 w-4" />{t("m.py.45")}</Button>
        </section>

        {skipped?.period === period && skipped.list.length > 0 && (
          <section role="alert" className="rounded-[14px] bg-[var(--warning-soft)] px-4 py-3 text-[13px] text-[var(--warning-strong)]">
            <b className="flex items-center gap-2 font-semibold"><AlertTriangle className="h-4 w-4 flex-shrink-0" aria-hidden />{t("m.py.skip.title", { n: skipped.list.length })}</b>
            <p className="mt-1">{t("m.py.skip.how")}</p>
            <ul className="mt-2 flex max-h-60 flex-col gap-1.5 overflow-y-auto">
              {skipped.list.map((r) => (
                <li key={r.employeeId} className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">{r.fullName ?? r.employeeId}</span>
                  {r.incompleteDates?.length
                    ? r.incompleteDates.map((d: string) => (
                        <Link key={d} href={`/dashboard/attendance?date=${d}&q=${encodeURIComponent(r.fullName)}`} className="rounded-[9px] bg-[var(--bg-card)] px-2.5 py-1 text-[12.5px] font-semibold tabular-nums text-[var(--text-primary)] hover:opacity-90">{dayjs(d).format("DD.MM")}</Link>
                      ))
                    : <span>{r.error}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {kpi.map(({ l, v, Icon, tone }) => (
            <div key={l} className="card flex items-center gap-2.5 p-3.5">
              <span className={cn("grid h-9 w-9 flex-shrink-0 place-items-center rounded-[11px]", tone)}><Icon className="h-[18px] w-[18px]" aria-hidden /></span>
              <div className="min-w-0">
                <span className="block truncate text-[12.5px] text-[var(--text-muted)]">{l}</span>
                <b className={cn("block truncate text-xl font-semibold leading-tight tabular-nums", isLoading && "animate-pulse opacity-50")}>{isLoading ? "—" : v}</b>
              </div>
            </div>
          ))}
        </section>

        <section className="card flex flex-col gap-3.5 px-[22px] py-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold">{t("m.py.46")}</h3>
              <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">{t("m.py.47")}</p>
            </div>
            <div className="flex gap-3.5 text-xs text-[var(--text-muted)]">
              <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px] bg-[var(--brand)]" />{t("m.py.48")}</span>
              <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px] bg-[var(--danger)]" />{t("m.py.49")}</span>
              <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px] bg-[var(--success)]" />{t("m.py.50")}</span>
            </div>
          </div>
          {byDept.e.length ? (
            <div className="flex flex-col gap-2.5">
              {byDept.e.map(([d, o]) => (
                <div key={d} className="grid grid-cols-[90px_minmax(0,1fr)] items-center gap-3 text-[12.5px] sm:grid-cols-[130px_minmax(0,1fr)_120px]"
                  title={t("m.py.51", { d, v1: money(o.net), v2: money(o.ded), v3: money(o.bon) })}>
                  <span className="truncate font-semibold">{d}</span>
                  <div className="flex h-3.5 overflow-hidden rounded-[7px] bg-[var(--bg-soft)]">
                    <i className="block h-full bg-[var(--brand)] transition-[width] duration-1000" style={{ width: `${(Math.max(0, o.net - o.bon) / byDept.max) * 100}%` }} />
                    <i className="block h-full bg-[var(--success)] transition-[width] duration-1000" style={{ width: `${(o.bon / byDept.max) * 100}%` }} />
                    <i className="block h-full bg-[var(--danger)] transition-[width] duration-1000" style={{ width: `${(o.ded / byDept.max) * 100}%` }} />
                  </div>
                  <span className="hidden text-right font-semibold tabular-nums sm:block">{short(o.net)}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 py-10 text-center text-[var(--text-muted)]">
              <Calculator className="h-8 w-8 opacity-60" aria-hidden />{t("m.py.52")}</div>
          )}
        </section>

        <section className="card flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-3">
          <div className="flex gap-1 overflow-x-auto rounded-[12px] bg-[var(--bg-soft)] p-1" role="tablist" aria-label={t("m.py.53")}>
            {([["", t("m.py.54")], ["DRAFT", t("m.py.1")], ["APPROVED", t("m.py.2")], ["PAID", t("m.py.3")]] as const).map(([v, l]) => (
              <button key={v} type="button" role="tab" aria-selected={status === v} onClick={() => setStatus(v)}
                className={cn("flex flex-shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[9px] px-3 py-[7px] text-[12.5px] font-semibold transition-colors",
                  status === v ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-card" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]")}>
                {l}<em className="rounded-full bg-[var(--bg-soft)] px-1.5 text-[11px] not-italic tabular-nums text-[var(--text-muted)]">{count(v)}</em>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {drafts.length > 0 && (
              <Button size="sm" variant="secondary" loading={bulkMutation.isPending} onClick={() => bulkMutation.mutate(drafts.map((r) => r.id))}>
                <Check className="h-4 w-4" />{t("m.py.55", { length: drafts.length })}</Button>
            )}
            {approved.length > 0 && (
              <Button size="sm" variant="secondary" loading={payMutation.isPending} onClick={() => void pay(approved)}>
                <Banknote className="h-4 w-4" />{t("m.py.pay.all", { n: approved.length })}</Button>
            )}
          </div>
        </section>

        {isError ? (
          <StatePanel kind="error" title={t("m.py.56")} description={t("m.py.57")} actionLabel={t("m.py.58")} onAction={() => void refetch()} actionLoading={isFetching} />
        ) : (
          <section className="card overflow-hidden">
            <div className="max-h-[calc(100vh-200px)] overflow-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-[var(--bg-soft)] text-[11.5px] font-semibold text-[var(--text-muted)]">
                    <th className="px-3.5 py-[11px]">{t("m.py.59")}</th>
                    <th className="px-3.5 py-[11px]">{t("m.py.10")}</th>
                    <th className="px-3.5 py-[11px] text-right">{t("m.py.60")}</th>
                    <th className="px-3.5 py-[11px] text-right">{t("m.py.49")}</th>
                    <th className="px-3.5 py-[11px] text-right">{t("m.py.50")}</th>
                    <th className="px-3.5 py-[11px] text-right">{t("m.py.21")}</th>
                    <th className="px-3.5 py-[11px] text-right">{t("m.py.61")}</th>
                    <th className="px-3.5 py-[11px]">{t("m.py.53")}</th>
                    <th className="px-3.5 py-[11px]" />
                  </tr>
                </thead>
                <tbody>
                  {isLoading && [...Array(6)].map((_, i) => (
                    <tr key={i} className="border-t border-[var(--border)]">{[...Array(9)].map((__, j) => <td key={j} className="px-3.5 py-3.5"><div className="h-4 animate-pulse rounded bg-[var(--bg-soft)]" /></td>)}</tr>
                  ))}
                  {!isLoading && list.map((r, i) => {
                    const ded = dedOf(r), bon = bonOf(r), adv = advOf(r);
                    const st = STATUS[r.status] ?? STATUS.DRAFT;
                    return (
                      <tr key={r.id} className="oc-row border-t border-[var(--border)] hover:bg-[var(--bg-soft)]" style={{ animationDelay: `${Math.min(i, 14) * 22}ms` }}>
                        <td className="px-3.5 py-3">
                          <Link href={`/dashboard/employees/${r.employee?.id}`} className="flex items-center gap-2.5 font-semibold hover:text-[var(--brand-strong)]">
                            <Avatar emp={r.employee} />
                            <div className="min-w-0">{r.employee?.fullName}<div className="text-[12.5px] font-normal text-[var(--text-muted)]">{r.employee?.department?.name || "—"}</div></div>
                          </Link>
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3">
                          <b className="font-semibold">{r.totalWorkDays ?? 0}</b>{" "}
                          <span className="text-[12.5px] text-[var(--text-muted)]">{t("m.py.x.days")}{r.totalAbsences ? t("m.py.62", { totalAbsences: r.totalAbsences }) : ""}{r.unpaidLeaveDays ? t("m.py.63", { unpaidLeaveDays: r.unpaidLeaveDays }) : ""}</span>
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3 text-right font-semibold tabular-nums">{nm(n(r.baseSalary))}</td>
                        <td className={cn("whitespace-nowrap px-3.5 py-3 text-right tabular-nums", ded ? "font-semibold text-[var(--danger-strong)]" : "text-[var(--text-muted)]")}>{ded ? `−${nm(ded)}` : "—"}</td>
                        <td className={cn("whitespace-nowrap px-3.5 py-3 text-right tabular-nums", bon ? "font-semibold text-[var(--success-strong)]" : "text-[var(--text-muted)]")}>{bon ? `+${nm(bon)}` : "—"}</td>
                        <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums text-[var(--text-muted)]">{adv ? `−${nm(adv)}` : "—"}</td>
                        <td className="whitespace-nowrap px-3.5 py-3 text-right text-[14.5px] font-semibold tabular-nums">{nm(n(r.netSalary))}</td>
                        <td className="px-3.5 py-3"><span className={cn("whitespace-nowrap rounded-full px-[9px] py-[3px] text-[11.5px] font-semibold", st.cls)}>{st.label}</span></td>
                        <td className="w-px px-3.5 py-3">
                          <div className="flex justify-end gap-0.5">
                            {r.status === "DRAFT" && (
                              <button type="button" title={t("m.py.64")} aria-label={t("m.py.64")} disabled={approveMutation.isPending} onClick={() => approveMutation.mutate(r.id)}
                                className="grid h-[34px] w-[34px] place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--success-strong)] disabled:opacity-40">
                                <CheckCircle2 className="h-4 w-4" />
                              </button>
                            )}
                            {r.status === "APPROVED" && (
                              <button type="button" title={t("m.py.pay.btn")} aria-label={t("m.py.pay.btn")} disabled={payMutation.isPending} onClick={() => void pay([r])}
                                className="grid h-[34px] w-[34px] place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--success-strong)] disabled:opacity-40">
                                <Banknote className="h-4 w-4" />
                              </button>
                            )}
                            <button type="button" title={t("m.py.6")} aria-label={t("m.py.6")} onClick={() => setSlip(r)}
                              className="grid h-[34px] w-[34px] place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]">
                              <FileText className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {!isLoading && list.length === 0 && (
                    <tr><td colSpan={9}>
                      <div className="flex flex-col items-center gap-2 px-5 py-14 text-center text-[var(--text-muted)]">
                        <Wallet className="h-8 w-8 opacity-60" aria-hidden />{t("m.py.65")}</div>
                    </td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>

      {showCalc && (
        <Modal title={t("m.py.66")} sub={`${period}${deptFilter ? ` · ${(departments as any[]).find((d) => d.id === deptFilter)?.name ?? ""}` : ""}`} onClose={() => setShowCalc(false)}
          footer={<><Button variant="secondary" onClick={() => setShowCalc(false)} disabled={generateMutation.isPending}>{t("m.py.67")}</Button><Button onClick={() => generateMutation.mutate()} loading={generateMutation.isPending} loadingLabel={t("m.q10.1")}><Calculator className="h-4 w-4" />{t("m.py.45")}</Button></>}>
          <div className="flex flex-col gap-3.5">
            {records.length ? (
              <div className="flex gap-2.5 rounded-[14px] bg-[var(--warning-soft)] px-3.5 py-3 text-[12.5px] text-[var(--warning-strong)]">
                <AlertTriangle className="mt-px h-4 w-4 flex-shrink-0" aria-hidden />
                <span><b>{t("m.py.69")}</b><br />{t("m.py.68")}</span>
              </div>
            ) : (
              <div className="flex gap-2.5 rounded-[14px] bg-[var(--brand-soft)] px-3.5 py-3 text-[12.5px] text-[var(--brand-strong)]">
                <Info className="mt-px h-4 w-4 flex-shrink-0" aria-hidden />
                <span><b>{t("m.py.71")}</b><br />{t("m.py.70")}</span>
              </div>
            )}
            {records.length > 0 && (
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-[.05em] text-[var(--text-muted)]">{t("m.py.72")}</span>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {[
                    [t("m.py.73"), t("m.u.pcs", { n: records.length }), ""],
                    [t("m.py.74"), money(sum((r) => n(r.netSalary))), "text-[var(--success-strong)]"],
                    [t("m.py.75"), `−${money(sum(dedOf))}`, "text-[var(--danger-strong)]"],
                    [t("m.py.50"), `+${money(sum(bonOf))}`, "text-[var(--accent-strong)]"],
                  ].map(([l, v, c]) => (
                    <div key={l} className="rounded-[12px] bg-[var(--bg-soft)] px-3 py-2.5">
                      <span className="block text-[11px] text-[var(--text-muted)]">{l}</span>
                      <b className={cn("font-semibold tabular-nums", c)}>{v}</b>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}

      {slip && <SlipModal r={slip} period={period} onClose={() => setSlip(null)} onPdf={() => handlePdf(slip)} pdfLoading={pdfLoading === slip.employee?.id} />}
    </div>
  );
}
