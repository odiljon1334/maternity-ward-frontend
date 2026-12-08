/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { t, useT } from "@/lib/i18n";
import { monthName, weekdayShort } from "@/lib/i18n/format";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import dayjs from "dayjs";
import isoWeek from "dayjs/plugin/isoWeek";
import { CalendarCheck, CalendarRange, Download, Info, Table2, Wallet } from "lucide-react";
import { Topbar } from "@/components/layout/Topbar";
import { departmentsApi, downloadBlob, employeesApi, payrollApi, reportsApi } from "@/lib/api";
import { cn, groupThousands, isSuperLike } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import { StatePanel } from "@/components/ui";
dayjs.extend(isoWeek);

type Key = "att" | "pay" | "week" | "t13";
const n = (v: any) => Number(v || 0);
const money = (v: number) => t("m.rp.1", { v1: groupThousands(Math.round(v)) });

const REP: Record<Key, { t: string; d: string; icon: React.ElementType; tone: string }> = {
  att: { get t() { return t("m.rp.2"); }, get d() { return t("m.rp.3"); }, icon: CalendarCheck, tone: "bg-[var(--brand-soft)] text-[var(--brand-strong)]" },
  pay: { get t() { return t("m.rp.4"); }, get d() { return t("m.rp.5"); }, icon: Wallet, tone: "bg-[var(--success-soft)] text-[var(--success-strong)]" },
  week: { get t() { return t("m.rp.6"); }, get d() { return t("m.rp.7"); }, icon: CalendarRange, tone: "bg-[var(--shift-night-soft)] text-[var(--shift-night-strong)]" },
  t13: { get t() { return t("m.rp.8"); }, get d() { return t("m.rp.9"); }, icon: Table2, tone: "bg-[var(--warning-soft)] text-[var(--warning-strong)]" },
};

const PAY_ST: Record<string, string> = { get DRAFT() { return t("m.rp.10"); }, get CALCULATED() { return t("m.rp.11"); }, get APPROVED() { return t("m.rp.12"); }, get PAID() { return t("m.rp.13"); } };

export default function ReportsPage() {
  useT();
  const { user, selectedHospital } = useAuthStore();
  const targetHospitalId = isSuperLike(user?.role) ? selectedHospital?.id || undefined : undefined;
  const [month, setMonth] = useState(dayjs().month() + 1);
  const [year, setYear] = useState(dayjs().year());
  const [dept, setDept] = useState("");
  const [weekStart, setWeekStart] = useState(dayjs().startOf("isoWeek").format("YYYY-MM-DD"));
  const [sel, setSel] = useState<Key>("att");
  const [busy, setBusy] = useState<Key | null>(null);

  const depQ = useQuery({ queryKey: ["departments", targetHospitalId], queryFn: () => departmentsApi.list(targetHospitalId ? { targetHospitalId } : undefined) });
  const departments: any[] = (depQ.data as any[]) ?? [];
  const empQ = useQuery({
    queryKey: ["reports-employees", targetHospitalId, dept],
    queryFn: () => employeesApi.list({ limit: 500, departmentId: dept || undefined, targetHospitalId }),
  });
  const employees: any[] = useMemo(() => {
    const r: any = empQ.data;
    return r?.data ?? r?.employees ?? (Array.isArray(r) ? r : []);
  }, [empQ.data]);
  const payQ = useQuery({
    queryKey: ["payroll", { month, year, departmentId: dept, targetHospitalId }],
    queryFn: () => payrollApi.list({ month, year, departmentId: dept || undefined, targetHospitalId }),
    enabled: sel === "pay",
  });

  const deptName = departments.find((d) => d.id === dept)?.name;
  const period = sel === "week" ? t("m.rp.14", { v1: dayjs(weekStart).format("DD.MM.YYYY"), v2: dayjs(weekStart).add(6, "day").format("DD.MM.YYYY") }) : `${monthName((month - 1) + 1)} ${year}`;

  // Oldindan ko'rish: ustunlar backend (reports.service.ts) bilan bir xil; xodim ustunlari real.
  // shortcut: kunlik qiymatlar faqat Excel faylda — backendda JSON preview endpoint qo'shilsa shu yerga ulash.
  const preview = useMemo(() => {
    if (sel === "pay") {
      const rows: any[] = Array.isArray(payQ.data) ? payQ.data : [];
      const H = [t("m.rp.15"), t("m.rp.16"), t("m.rp.17"), t("m.rp.18"), t("m.rp.19"), t("m.rp.20"), t("m.rp.21"), t("m.rp.22"), t("m.rp.23"), t("m.rp.24"), t("m.rp.25")];
      return {
        H, count: rows.length, empty: t("m.rp.26"),
        B: rows.slice(0, 12).map((r) => {
          const ded = n(r.absenceDeduction) + n(r.earlyLeaveDeduction) + n(r.unpaidLeaveDeduction) + n(r.disciplinaryFine) + n(r.otherLawfulDeduction) + n(r.manualDeduction);
          const bon = n(r.overtimeBonus) + n(r.contractualKpiBonus) + n(r.oneTimeAward) + n(r.manualBonus);
          const adv = n(r.advanceApplied || r.advancePaid);
          return [r.employee?.fullName, r.employee?.position?.name ?? "—", n(r.totalWorkDays), n(r.totalAbsences), n(r.totalLateMin), money(n(r.baseSalary)),
            ded ? `−${money(ded)}` : "—", bon ? `+${money(bon)}` : "—", adv ? `−${money(adv)}` : "—", money(n(r.netSalary)), PAY_ST[r.status] ?? r.status];
        }),
      };
    }
    const days = dayjs(`${year}-${String(month).padStart(2, "0")}-01`).daysInMonth();
    const dayCols = Array.from({ length: days }, (_, i) => String(i + 1));
    const weekCols = Array.from({ length: 7 }, (_, i) => { const d = dayjs(weekStart).add(i, "day"); return `${weekdayShort(d.day())} ${d.format("DD.MM")}`; });
    const H = sel === "att" ? ["№", "F.I.O", t("m.rp.27"), t("m.rp.16"), t("m.rp.17"), t("m.rp.28"), t("m.rp.29"), t("m.rp.30"), ...dayCols]
      : sel === "week" ? ["№", "F.I.O", t("m.rp.27"), t("m.rp.16"), ...weekCols, t("m.rp.28"), t("m.rp.29"), t("m.rp.30")]
      : ["№", "F.I.O", t("m.rp.27"), t("m.rp.16"), ...dayCols, t("m.rp.31"), t("m.rp.32"), "Б", t("m.rp.33"), t("m.rp.34"), t("m.rp.35")];
    return {
      H, count: employees.length, empty: t("m.rp.36"),
      B: employees.slice(0, 12).map((e, i) => [i + 1, e.fullName, e.department?.name ?? "—", e.position?.name ?? "—", ...Array(H.length - 4).fill(null)]),
    };
  }, [sel, payQ.data, employees, month, year, weekStart]);

  const download = async (k: Key) => {
    setSel(k);
    setBusy(k);
    const p = { month, year, departmentId: dept || undefined, targetHospitalId };
    const suffix = deptName ? `-${deptName}` : "";
    const [fn, file] = k === "att" ? [() => reportsApi.attendanceExcel(p), `davomat-${year}-${month}${suffix}.xlsx`] as const
      : k === "pay" ? [() => reportsApi.payrollExcel(p), `maosh-${year}-${month}${suffix}.xlsx`] as const
      : k === "week" ? [() => reportsApi.weeklyExcel({ weekStart, departmentId: p.departmentId, targetHospitalId }), `haftalik-davomat-${weekStart}${suffix}.xlsx`] as const
      : [() => reportsApi.t13Excel(p), `T-13-tabel-${year}-${month}${suffix}.xlsx`] as const;
    try {
      const res = await fn();
      downloadBlob(res.data, file);
      toast.success(t("m.rp.37", { v1: REP[k].t }));
    } catch (e: any) {
      toast.error(e?.response?.data?.message || t("m.rp.38"));
    } finally {
      setBusy(null);
    }
  };

  const legend = sel === "t13" ? (
    <><b>{t("m.rp.40")}</b> {t("m.rp.39")} <b className="text-[var(--warning-strong)]">{t("m.rp.41")}</b></>
  ) : sel === "att" ? (
    <><b>{t("m.rp.43")}</b> {t("m.rp.42")}</>
  ) : null;
  const pq = sel === "pay" ? payQ : empQ;

  return (
    <div className="min-h-screen">
      <Topbar title={t("m.rp.44")} subtitle={t("m.rp.45")} />
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 p-4 lg:p-6">
        <section className="card oc-row">
          <h3 className="px-[18px] pt-4 text-[15px] font-semibold">{t("m.rp.46")}</h3>
          <div className="grid grid-cols-1 gap-3 p-[18px] pt-3 sm:grid-cols-2 xl:grid-cols-4">
            <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">{t("m.rp.47")}<select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="input-field font-normal">
                {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{monthName(i + 1)}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">{t("m.rp.48")}<select value={year} onChange={(e) => setYear(Number(e.target.value))} className="input-field font-normal">
                {[0, 1, 2].map((i) => dayjs().year() - i).map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">{t("m.rp.49")}<input type="date" value={weekStart} onChange={(e) => { if (e.target.value) { setWeekStart(e.target.value); setSel("week"); } }} className="input-field font-normal" />
            </label>
            <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">{t("m.rp.27")}<select disabled={depQ.isError} value={dept} onChange={(e) => setDept(e.target.value)} className="input-field font-normal">
                <option value="">{t("m.rp.50")}</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </label>
          </div>
          {depQ.isError && (
            <div className="px-[18px] pb-4">
              <StatePanel kind="error" title={t("m.rp.51")} actionLabel={t("m.rp.52")} onAction={() => void depQ.refetch()} actionLoading={depQ.isFetching} className="min-h-24" />
            </div>
          )}
        </section>

        <section className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {(Object.keys(REP) as Key[]).map((k, i) => {
            const r = REP[k];
            const Icon = r.icon;
            const on = sel === k;
            return (
              <article key={k} role="button" tabIndex={0} aria-pressed={on} onClick={() => setSel(k)}
                onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setSel(k); } }}
                className={cn("card oc-row flex cursor-pointer flex-col gap-4 p-[18px] transition-[border-color,box-shadow] focus-visible:outline-none",
                  on ? "!border-[var(--brand)] shadow-[0_0_0_3px_var(--brand-soft)]" : "hover:!border-[var(--border-hover)]")}
                style={{ animationDelay: `${60 + i * 40}ms` }}>
                <div className="flex items-start gap-3.5">
                  <span className={cn("grid h-10 w-10 flex-shrink-0 place-items-center rounded-[12px]", r.tone)}><Icon className="h-5 w-5" aria-hidden /></span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold">{r.t}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">{r.d}</p>
                  </div>
                </div>
                <button type="button" disabled={busy !== null} onClick={(e) => { e.stopPropagation(); void download(k); }}
                  className={cn("relative mt-auto w-full overflow-hidden", on ? "btn-primary" : "btn-secondary")}>
                  <Download className="h-4 w-4" aria-hidden />{busy === k ? "Yuklanmoqda..." : t("m.rp.53")}
                  {busy === k && <span className="absolute bottom-0 left-0 h-[3px] w-full animate-pulse bg-current opacity-40" aria-hidden />}
                </button>
              </article>
            );
          })}
        </section>

        <section className="card oc-row flex flex-col gap-3 p-[18px]" style={{ animationDelay: "200ms" }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-[15px] font-semibold">{t("m.rp.54", { v1: REP[sel].t })}</h3>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">{period} · {deptName ?? t("m.rp.50")}</p>
            </div>
            <span className="rounded-full bg-[var(--bg-soft)] px-[9px] py-[3px] text-[11.5px] font-semibold text-[var(--text-secondary)]">{t("m.lf12.1", { count: preview.count })}</span>
          </div>
          {pq.isError ? (
            <StatePanel kind="error" title={t("m.rp.55")} actionLabel={t("m.rp.52")} onAction={() => void pq.refetch()} />
          ) : pq.isLoading ? (
            <div className="flex flex-col gap-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-9 animate-pulse rounded-[10px] bg-[var(--bg-soft)]" />)}</div>
          ) : preview.B.length ? (
            <div className="max-h-[420px] overflow-auto rounded-[12px] border border-[var(--border)]">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 z-[1]">
                  <tr className="bg-[var(--bg-soft)] text-[11px] font-semibold text-[var(--text-muted)]">
                    {preview.H.map((h, i) => <th key={i} className="whitespace-nowrap border-b border-[var(--border)] px-2.5 py-2">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {preview.B.map((r, i) => (
                    <tr key={i} className="border-t border-[var(--border)] first:border-t-0">
                      {r.map((v: any, j: number) => (
                        <td key={j} className={cn("whitespace-nowrap px-2.5 py-2 tabular-nums", v == null && "text-center text-[var(--border-strong)]")}>{v ?? "·"}</td>
                      ))}
                    </tr>
                  ))}
                  {preview.count > 12 && (
                    <tr className="border-t border-[var(--border)]"><td colSpan={preview.H.length} className="px-2.5 py-2 text-center text-[var(--text-muted)]">{t("m.rp.56", { v1: preview.count - 12 })}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : <p className="py-8 text-center text-[13px] text-[var(--text-muted)]">{preview.empty}</p>}
          {sel !== "pay" && preview.B.length > 0 && <p className="text-xs text-[var(--text-muted)]">{t("m.rp.57")}</p>}
          {legend && <p className="text-xs leading-relaxed text-[var(--text-muted)]">{legend}</p>}
        </section>

        <section className="card oc-row flex items-start gap-3.5 p-[18px]" style={{ animationDelay: "240ms" }}>
          <span className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-[12px] bg-[var(--brand-soft)] text-[var(--brand-strong)]"><Info className="h-5 w-5" aria-hidden /></span>
          <div>
            <b className="text-sm font-semibold">{t("m.rp.58")}</b>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">{t("m.rp.59")}</p>
          </div>
        </section>
      </div>
    </div>
  );
}
