/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { Briefcase, Building2, Cake, Palmtree, Phone } from "lucide-react";
import { ArchiveAvatar, ReasonPill, calcDuration, fmtDate } from "@/components/employees/archive-meta";
import { Dialog } from "@/components/ui/Dialog";
import { employeesApi } from "@/lib/api";
import { t, useT, type PlainKey } from "@/lib/i18n";
import { monthName, monthYear } from "@/lib/i18n/format";
import { cn, formatMoney } from "@/lib/utils";

interface ArchivedBioModalProps {
  empId: string;
  onClose: () => void;
}

const ATT: [PlainKey, "present" | "late" | "absent" | "earlyLeave", string][] = [
  ["attendance.present", "present", "var(--success)"],
  ["attendance.late", "late", "var(--warning)"],
  ["attendance.absent", "absent", "var(--danger)"],
  ["attendance.earlyLeave", "earlyLeave", "oklch(62% .1 230)"],
];
const LEAVE_TYPE: Record<string, PlainKey> = { VACATION: "leave.vacation", SICK: "leave.sick", PERSONAL: "leave.personal", MATERNITY: "leave.maternity", UNPAID: "leave.unpaid" };
const LEAVE_ST: Record<string, [PlainKey, string]> = {
  APPROVED: ["m.arx.lvApproved", "bg-[var(--success-soft)] text-[var(--success-strong)]"],
  COMPLETED: ["m.arx.lvCompleted", "bg-[var(--brand-soft)] text-[var(--brand-strong)]"],
  REJECTED: ["m.arx.lvRejected", "bg-[var(--danger-soft)] text-[var(--danger-strong)]"],
  PENDING: ["m.arx.lvPending", "bg-[var(--warning-soft)] text-[var(--warning-strong)]"],
  CANCELLED: ["m.arx.lvCancelled", "bg-[var(--bg-soft)] text-[var(--text-muted)]"],
};

function Sec({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section>
      <h4 className="mb-2.5 flex justify-between text-xs font-bold uppercase tracking-[.06em] text-[var(--text-muted)]">
        {title}{sub ? <small className="font-medium normal-case tracking-normal">{sub}</small> : null}
      </h4>
      {children}
    </section>
  );
}

export function ArchivedBioModal({ empId, onClose }: ArchivedBioModalProps) {
  useT();
  const { data: emp, isLoading, isError } = useQuery({
    queryKey: ["archived-employee", empId],
    queryFn: () => employeesApi.getArchived(empId),
    enabled: !!empId,
  });
  const [drawn, setDrawn] = useState(false);
  useEffect(() => { if (!emp) return; const id = requestAnimationFrame(() => requestAnimationFrame(() => setDrawn(true))); return () => cancelAnimationFrame(id); }, [emp]);

  const at = emp?.attendanceStats ?? { present: 0, late: 0, absent: 0, earlyLeave: 0 };
  const atN = (at.present ?? 0) + (at.late ?? 0) + (at.absent ?? 0) + (at.earlyLeave ?? 0);

  // So'nggi 12 oy — ketgan oydan orqaga; ishga kirishdan oldingi oylar bo'sh
  const fired = dayjs(emp?.firedAt ?? undefined);
  const hiredMonth = emp?.hiredAt ? dayjs(emp.hiredAt).startOf("month") : null;
  const months = Array.from({ length: 12 }, (_, k) => {
    const d = fired.startOf("month").subtract(11 - k, "month");
    const p = (emp?.payrolls ?? []).find((x: any) => x.month === d.month() + 1 && x.year === d.year());
    const inRange = !hiredMonth || !d.isBefore(hiredMonth);
    return { d, v: inRange && p ? Number(p.netSalary) : null, draft: p?.status === "DRAFT" };
  });
  const max = Math.max(1, ...months.map((m) => m.v ?? 0));
  const leaves = [...(emp?.leaveRequests ?? [])].sort((a: any, b: any) => +new Date(b.startDate) - +new Date(a.startDate)).slice(0, 5);

  return (
    <Dialog open onClose={onClose} title={t("m.bio.1")} description={t("m.arx.readOnly")} className="w-[min(100%,47.5rem)]">
      {isLoading ? (
        <div className="flex flex-col items-center gap-3 py-10 text-xs text-[var(--text-muted)]">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--brand)] border-t-transparent" />{t("m.bio.x.loading")}
        </div>
      ) : isError || !emp ? (
        <p className="py-8 text-center text-sm text-[var(--danger-strong)]">{t("m.arx.loadFail")}</p>
      ) : (
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-4">
            <ArchiveAvatar emp={emp} size={64} />
            <div className="min-w-0">
              <h2 className="text-[21px] font-semibold leading-tight">{emp.fullName}</h2>
              <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1.5"><Building2 className="h-[13px] w-[13px]" aria-hidden />{emp.department?.name || t("m.bio.4")}</span>
                <span className="inline-flex items-center gap-1.5"><Briefcase className="h-[13px] w-[13px]" aria-hidden />{emp.position?.name || t("m.bio.3")}</span>
                {emp.phone && <span className="inline-flex items-center gap-1.5"><Phone className="h-[13px] w-[13px]" aria-hidden />{emp.phone}</span>}
                {emp.birthDate && <span className="inline-flex items-center gap-1.5"><Cake className="h-[13px] w-[13px]" aria-hidden />{fmtDate(emp.birthDate)}</span>}
              </p>
              <div className="mt-2"><ReasonPill reason={emp.fireReason} long /></div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {[
              [t("m.bio.5"), calcDuration(emp.hiredAt, emp.firedAt), ""],
              [t("m.arx.hiredFired"), `${fmtDate(emp.hiredAt)} → ${fmtDate(emp.firedAt)}`, "text-[14.5px]"],
              [t("m.bio.6"), formatMoney(emp.baseSalary), ""],
            ].map(([l, v, c]) => (
              <div key={l} className="rounded-2xl border border-[var(--border)] px-3.5 py-3">
                <small className="block text-[11.5px] text-[var(--text-muted)]">{l}</small>
                <b className={cn("mt-1 block text-[17px] font-bold tabular-nums", c)}>{v}</b>
              </div>
            ))}
          </div>

          <Sec title={t("m.arx.fireNote")}>
            <div className={cn("rounded-[14px] bg-[var(--bg-soft)] px-3.5 py-3 text-[13px] leading-relaxed", !emp.fireNote && "italic text-[var(--text-muted)]")}>
              {emp.fireNote || t("m.bio.x.noNote")}
            </div>
          </Sec>

          <Sec title={t("m.bio.11")} sub={t("m.arx.records", { n: atN })}>
            <div className="flex h-2.5 overflow-hidden rounded-full bg-[var(--bg-soft)]">
              {ATT.map(([l, k, c], i) => (
                <i key={k} title={`${t(l)}: ${at[k] ?? 0}`}
                  className={cn("block h-full transition-[width] duration-700 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none", i > 0 && "border-l-2 border-[var(--bg-card)]")}
                  style={{ width: drawn && atN ? `${((at[k] ?? 0) / atN) * 100}%` : 0, background: c }} />
              ))}
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ATT.map(([l, k, c]) => (
                <div key={k} className="flex items-center gap-2 text-[12.5px]">
                  <i className="h-[9px] w-[9px] flex-shrink-0 rounded-[3px]" style={{ background: c }} />{t(l)}<b className="ml-auto tabular-nums">{at[k] ?? 0}</b>
                </div>
              ))}
            </div>
          </Sec>

          <Sec title={t("m.arx.payHist")} sub={t("m.arx.payHistSub")}>
            <div className="grid h-[92px] grid-cols-12 items-end gap-1">
              {months.map((m) => (
                <div key={m.d.format("YYYY-MM")} className="group flex h-full flex-col items-center justify-end gap-[5px]"
                  title={m.v != null ? `${monthYear(m.d.month() + 1, m.d.year())} · ${formatMoney(m.v)} · ${m.draft ? t("m.py.1") : t("m.ep.22")}` : undefined}>
                  <i className={cn("w-full max-w-[26px] rounded-t-md rounded-b-[3px] opacity-85 transition-[height] duration-700 ease-[cubic-bezier(.2,.8,.2,1)] group-hover:opacity-100 motion-reduce:transition-none",
                    m.draft ? "bg-[var(--bg-soft)] outline-dashed outline-[1.5px] -outline-offset-[1.5px] outline-[var(--border)]" : "bg-[var(--brand)]")}
                    style={{ height: drawn && m.v ? `${Math.max(6, (m.v / max) * 100)}%` : 0 }} />
                  <small className="text-[10px] text-[var(--text-muted)]">{monthName(m.d.month() + 1).slice(0, 3)}</small>
                </div>
              ))}
            </div>
          </Sec>

          <Sec title={t("m.arx.leaveHist")} sub={leaves.length ? t("m.arx.leaveLast", { n: leaves.length }) : undefined}>
            {leaves.length ? (
              <div className="flex flex-col gap-1.5">
                {leaves.map((l: any) => {
                  const st = LEAVE_ST[l.status] ?? LEAVE_ST.PENDING;
                  return (
                    <div key={l.id} className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] px-3 py-2 text-[13px]">
                      <Palmtree className="h-4 w-4 text-[var(--text-muted)]" aria-hidden />
                      {LEAVE_TYPE[l.type] ? t(LEAVE_TYPE[l.type]) : l.type}
                      <span className="ml-auto whitespace-nowrap text-xs tabular-nums text-[var(--text-muted)]">{fmtDate(l.startDate)} — {fmtDate(l.endDate)}</span>
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", st[1])}>{t(st[0])}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-[14px] bg-[var(--bg-soft)] px-3.5 py-3 text-[13px] italic text-[var(--text-muted)]">{t("m.arx.noLeaves")}</div>
            )}
          </Sec>
        </div>
      )}
    </Dialog>
  );
}
