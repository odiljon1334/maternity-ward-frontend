/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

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

const OY = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"];
const HF = ["Ya", "Du", "Se", "Ch", "Pa", "Ju", "Sh"];
type Key = "att" | "pay" | "week" | "t13";
const n = (v: any) => Number(v || 0);
const money = (v: number) => `${groupThousands(Math.round(v))} so‘m`;

const REP: Record<Key, { t: string; d: string; icon: React.ElementType; tone: string }> = {
  att: { t: "Oylik davomat hisoboti", d: "Tanlangan oy uchun barcha xodimlar davomati: keldi, kechikdi, kelmadi, erta ketdi", icon: CalendarCheck, tone: "bg-[var(--brand-soft)] text-[var(--brand-strong)]" },
  pay: { t: "Oylik maosh hisoboti", d: "Rejadagi, kelgan, kelmagan, kech qolgan va erta ketgan kunlar, ish soati hamda to‘liq oylik hisob-kitob", icon: Wallet, tone: "bg-[var(--success-soft)] text-[var(--success-strong)]" },
  week: { t: "Haftalik davomat hisoboti", d: "Tanlangan hafta uchun davomat xulosasi va kechikish statistikasi", icon: CalendarRange, tone: "bg-[var(--shift-night-soft)] text-[var(--shift-night-strong)]" },
  t13: { t: "T-13 tabel (1C:ZUP uchun)", d: "Standart T-13 shaklidagi (Я/Н/В/ОТ/Б kodlari bilan) tabel — buxgalteriya 1C:ZUP’ga qo‘lda qayta kiritmasdan foydalanishi mumkin", icon: Table2, tone: "bg-[var(--warning-soft)] text-[var(--warning-strong)]" },
};

const PAY_ST: Record<string, string> = { DRAFT: "Qoralama", CALCULATED: "Hisoblangan", APPROVED: "Tasdiqlangan", PAID: "To‘langan" };

export default function ReportsPage() {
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
  const period = sel === "week" ? `Hafta: ${dayjs(weekStart).format("DD.MM.YYYY")} – ${dayjs(weekStart).add(6, "day").format("DD.MM.YYYY")}` : `${OY[month - 1]} ${year}`;

  // Oldindan ko'rish: ustunlar backend (reports.service.ts) bilan bir xil; xodim ustunlari real.
  // shortcut: kunlik qiymatlar faqat Excel faylda — backendda JSON preview endpoint qo'shilsa shu yerga ulash.
  const preview = useMemo(() => {
    if (sel === "pay") {
      const rows: any[] = Array.isArray(payQ.data) ? payQ.data : [];
      const H = ["Xodim", "Lavozim", "Ish kunlari", "Kelmagan", "Kech (daq)", "Bazaviy maosh", "Kesimlar", "Qo‘shimcha", "Avans", "Sof maosh", "Holat"];
      return {
        H, count: rows.length, empty: "Bu oy uchun maosh hali hisoblanmagan — fayl joriy davomatdan hisob bilan chiqadi",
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
    const weekCols = Array.from({ length: 7 }, (_, i) => { const d = dayjs(weekStart).add(i, "day"); return `${HF[d.day()]} ${d.format("DD.MM")}`; });
    const H = sel === "att" ? ["№", "F.I.O", "Bo‘lim", "Lavozim", "Ish kunlari", "Keldi", "Kelmadi", "Kechikdi", ...dayCols]
      : sel === "week" ? ["№", "F.I.O", "Bo‘lim", "Lavozim", ...weekCols, "Keldi", "Kelmadi", "Kechikdi"]
      : ["№", "F.I.O", "Bo‘lim", "Lavozim", ...dayCols, "Я (smena)", "ОТ", "Б", "НН", "Soat", "Н (tungi)"];
    return {
      H, count: employees.length, empty: "Tanlangan bo‘limda xodim yo‘q",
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
      toast.success(`${REP[k].t} yuklab olindi`);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Export xatoligi");
    } finally {
      setBusy(null);
    }
  };

  const legend = sel === "t13" ? (
    <><b>Kodlar:</b> Я — ish · Н — tungi soatlar · НН — sababsiz kelmaslik · В — dam/bayram · ОТ — ta’til · Б — kasallik · Р — tug‘ruq ta’tili · ПК — malaka oshirish · <b className="text-[var(--warning-strong)]">? — kirish qaydi yo‘q, Davomatda tekshiring</b></>
  ) : sel === "att" ? (
    <><b>Belgilar:</b> ✓ keldi · K kechikdi · – kelmadi · ? kirish qaydi yo‘q · Б kasallik · ОТ ta’til · bo‘sh — dam olish</>
  ) : null;
  const pq = sel === "pay" ? payQ : empQ;

  return (
    <div className="min-h-screen">
      <Topbar title="Hisobotlar" subtitle="Excel formatida yuklab olish" />
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 p-4 lg:p-6">
        <section className="card oc-row">
          <h3 className="px-[18px] pt-4 text-[15px] font-semibold">Filtr parametrlari</h3>
          <div className="grid grid-cols-1 gap-3 p-[18px] pt-3 sm:grid-cols-2 xl:grid-cols-4">
            <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">Oy
              <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="input-field font-normal">
                {OY.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">Yil
              <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="input-field font-normal">
                {[0, 1, 2].map((i) => dayjs().year() - i).map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">Hafta boshlanishi
              <input type="date" value={weekStart} onChange={(e) => { if (e.target.value) { setWeekStart(e.target.value); setSel("week"); } }} className="input-field font-normal" />
            </label>
            <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">Bo‘lim
              <select disabled={depQ.isError} value={dept} onChange={(e) => setDept(e.target.value)} className="input-field font-normal">
                <option value="">Barcha bo‘limlar</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </label>
          </div>
          {depQ.isError && (
            <div className="px-[18px] pb-4">
              <StatePanel kind="error" title="Bo‘limlarni yuklab bo‘lmadi" actionLabel="Qayta urinish" onAction={() => void depQ.refetch()} actionLoading={depQ.isFetching} className="min-h-24" />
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
                  <Download className="h-4 w-4" aria-hidden />{busy === k ? "Yuklanmoqda..." : "Yuklab olish"}
                  {busy === k && <span className="absolute bottom-0 left-0 h-[3px] w-full animate-pulse bg-current opacity-40" aria-hidden />}
                </button>
              </article>
            );
          })}
        </section>

        <section className="card oc-row flex flex-col gap-3 p-[18px]" style={{ animationDelay: "200ms" }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-[15px] font-semibold">Oldindan ko‘rish · {REP[sel].t}</h3>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">{period} · {deptName ?? "Barcha bo‘limlar"}</p>
            </div>
            <span className="rounded-full bg-[var(--bg-soft)] px-[9px] py-[3px] text-[11.5px] font-semibold text-[var(--text-secondary)]">{preview.count} qator</span>
          </div>
          {pq.isError ? (
            <StatePanel kind="error" title="Ma'lumotlarni yuklab bo‘lmadi" actionLabel="Qayta urinish" onAction={() => void pq.refetch()} />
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
                    <tr className="border-t border-[var(--border)]"><td colSpan={preview.H.length} className="px-2.5 py-2 text-center text-[var(--text-muted)]">… yana {preview.count - 12} qator</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : <p className="py-8 text-center text-[13px] text-[var(--text-muted)]">{preview.empty}</p>}
          {sel !== "pay" && preview.B.length > 0 && <p className="text-xs text-[var(--text-muted)]">Ustunlar faylga mos; «·» kataklar qiymati Excel faylda davomatdan hisoblanadi.</p>}
          {legend && <p className="text-xs leading-relaxed text-[var(--text-muted)]">{legend}</p>}
        </section>

        <section className="card oc-row flex items-start gap-3.5 p-[18px]" style={{ animationDelay: "240ms" }}>
          <span className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-[12px] bg-[var(--brand-soft)] text-[var(--brand-strong)]"><Info className="h-5 w-5" aria-hidden /></span>
          <div>
            <b className="text-sm font-semibold">Hisobotlar haqida</b>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
              Hisobotlar tanlangan oy, yil va bo‘lim bo‘yicha Excel (.xlsx) formatida tayyorlanadi. Haftalik hisobot «Hafta boshlanishi» sanasidan 7 kunni oladi.
              Maosh hisobotida tasdiqlangan yozuvlar o‘zgarmas holatda, qoralamalar joriy hisob bilan chiqadi. T-13 tabelda kirish qaydi yo‘q kunlar «?» bilan belgilanadi — 1C’ga yuborishdan oldin Davomatda tekshiring.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
