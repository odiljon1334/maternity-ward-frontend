/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { t, useT } from "@/lib/i18n";

import Link from "next/link";
import { cn, formatMinutes, getAvatarColor, getInitials } from "@/lib/utils";
import { photoThumbUrl } from "@/lib/api";
import { AlertTriangle, ArrowRight } from "lucide-react";

/**
 * "Ko'p kechikkanlar" ro'yxati.
 *
 * Ilgari davomat trendi yonidagi tor (1/3) ustunda edi va faqat 5 ta xodim
 * sig'ardi. Endi sahifa pastida to'liq kenglikda — ko'proq xodim va
 * qo'shimcha ustunlar bilan.
 */
export default function TopLateCard({ topLate }: { topLate?: any[] }) {
  useT();
  const list = topLate ?? [];
  const maxMin = Math.max(1, ...list.map((e: any) => e.totalLateMin ?? 0));

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-[22px] py-[18px]">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-[11px] bg-[var(--warning-soft)] text-[var(--warning-strong)]">
            <AlertTriangle className="h-[18px] w-[18px]" aria-hidden />
          </span>
          <div>
            <h3 className="text-base font-semibold">
              Ko&apos;p kechikkanlar
            </h3>
            <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">
              Shu oy bo&apos;yicha eng ko&apos;p kechikkan xodimlar
            </p>
          </div>
        </div>
        <Link
          href="/dashboard/attendance"
          className="flex items-center gap-1 text-[13px] font-semibold text-[var(--brand-strong)] hover:text-[var(--text-primary)]"
        >
          <span>{t("m.tl.toAtt")}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {list.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 gap-2 text-center">
          <p className="text-sm font-medium">
            {t("m.tl.none")}
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            {t("m.tl.noneSub")}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="bg-[var(--bg-soft)] text-[11.5px] font-semibold text-[var(--text-muted)]">
                <th className="px-5 py-[11px] w-12">#</th>
                <th className="px-5 py-[11px]">{t("m.th.employee")}</th>
                <th className="px-5 py-[11px]">{t("m.th.dept")}</th>
                <th className="px-5 py-[11px]">{t("m.tl.times")}</th>
                <th className="px-5 py-[11px] text-right">{t("m.tl.total")}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((emp: any, i: number) => {
                const thumb = photoThumbUrl(emp.photoUrl);
                return (
                  <tr
                    key={emp.employeeId ?? i}
                    className="border-t border-[var(--border)] transition-colors hover:bg-[var(--bg-soft)]"
                  >
                    <td className="px-5 py-3 font-bold text-[var(--text-muted)]">
                      {i + 1}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 flex-shrink-0 overflow-hidden rounded-full">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={emp.name}
                              className="w-full h-full object-cover"
                              loading="lazy"
                              decoding="async"
                            />
                          ) : (
                            <div
                              className={cn(
                                "w-full h-full flex items-center justify-center text-xs font-semibold text-white",
                                getAvatarColor(emp.name || "")
                              )}
                            >
                              {getInitials(emp.name || "?")}
                            </div>
                          )}
                        </div>
                        <p className="font-semibold">
                          {emp.name}
                        </p>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-[var(--text-muted)]">
                      {emp.department || "—"}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3">
                      {emp.lateCount} marta
                    </td>
                    <td className="whitespace-nowrap px-5 py-3">
                      <div className="flex items-center justify-end gap-2.5">
                        <span className="h-1.5 w-[90px] overflow-hidden rounded-full bg-[var(--bg-soft)]" aria-hidden>
                          <i className="block h-full rounded-full bg-[var(--warning)]" style={{ width: `${((emp.totalLateMin ?? 0) / maxMin) * 100}%` }} />
                        </span>
                        <span className="rounded-full bg-[var(--warning-soft)] px-[9px] py-[3px] text-[11.5px] font-semibold tabular-nums text-[var(--warning-strong)]">
                          {formatMinutes(emp.totalLateMin)}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
