/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { t, useT } from "@/lib/i18n";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LabelList } from "recharts";
import { ChartLegend, ChartTooltip } from "./DashboardCharts";

// Dizayn: gorizontal ustma-ust chiziqlar (Keldi → Kechikdi → Kelmadi)
const ORDER = [
  { key: "present", name: "attendance.present", color: "var(--brand)" },
  { key: "late", name: "attendance.late", color: "var(--warning)" },
  { key: "absent", name: "attendance.absent", color: "var(--danger)" },
] as const;

const ROW_H = 34;
const VISIBLE = 10;

interface Props {
  departments: any[];
}

export default function DashboardDeptChart({ departments }: Props) {
  useT();
  const deptData = departments.map((d: any) => {
    const present = d.present ?? 0, late = d.late ?? 0, absent = d.absent ?? 0;
    return { name: d.department?.name ?? d.name ?? "—", present, late, absent, total: present + late + absent };
  });
  const [open, setOpen] = useState(false);
  // Yopilganda qatorlar animatsiya tugagach qisqartiriladi — aks holda parda bo'sh joyni yig'adi
  const [full, setFull] = useState(false);
  const extra = deptData.length - VISIBLE;
  const rows = full ? deptData : deptData.slice(0, VISIBLE);
  const h = (n: number) => n * ROW_H + 8;

  return (
    <section className="card flex min-w-0 flex-col gap-3.5 px-[22px] py-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">{t("m.ch.byDept")}</h3>
          <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">{t("m.ch.byDeptSub")}</p>
        </div>
        <ChartLegend items={ORDER} />
      </div>
      <div className="overflow-hidden transition-[height] duration-500 ease-out motion-reduce:transition-none"
        style={{ height: h(open ? deptData.length : Math.min(VISIBLE, deptData.length)) }}
        onTransitionEnd={() => { if (!open) setFull(false); }}>
      <ResponsiveContainer width="100%" height={h(rows.length)}>
        <BarChart data={rows} layout="vertical" barSize={14} margin={{ top: 0, right: 44, left: 0, bottom: 0 }}>
          <XAxis type="number" hide />
          <YAxis
            type="category" dataKey="name" width={150} tickLine={false} axisLine={false}
            tick={{ fill: "var(--text-primary)", fontSize: 12.5 }}
            tickFormatter={(v: string) => (v.length > 20 ? v.slice(0, 20) + "…" : v)}
          />
          <Tooltip cursor={{ fill: "var(--bg-soft)" }} content={<ChartTooltip suffix={t("m.ch.pcs")} />} />
          {ORDER.map((s, i) => (
            <Bar key={s.key} dataKey={s.key} name={t(s.name)} stackId="d" fill={s.color} stroke="var(--bg-card)" strokeWidth={2} radius={i === ORDER.length - 1 ? [0, 4, 4, 0] : 0}>
              {/* Jami — qatorning oxirgi nolmas segmenti yonida (0 bo'lgan bar chizilmaydi, label ham yo'qolardi) */}
              <LabelList position="right" fill="var(--text-muted)" fontSize={11}
                dataKey={(r: any) => ([...ORDER].reverse().find((o) => r[o.key] > 0)?.key === s.key ? r.total : null)} />
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
      </div>
      {extra > 0 && (
        <button type="button" aria-expanded={open} aria-label={open ? t("m.ch.deptLess") : t("m.ch.deptMore", { n: extra })} title={open ? t("m.ch.deptLess") : t("m.ch.deptMore", { n: extra })}
          onClick={() => { if (!open) setFull(true); setOpen(!open); }}
          className="mx-auto grid h-8 w-8 place-items-center rounded-full border border-[var(--border)] text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]">
          <ChevronDown className={cn("h-4 w-4 transition-transform duration-300", open && "rotate-180")} />
        </button>
      )}
    </section>
  );
}
