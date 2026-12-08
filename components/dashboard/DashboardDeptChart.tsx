/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { t, useT } from "@/lib/i18n";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LabelList } from "recharts";
import { ChartLegend, ChartTooltip } from "./DashboardCharts";

// Dizayn: gorizontal ustma-ust chiziqlar (Keldi → Kechikdi → Kelmadi)
const ORDER = [
  { key: "present", name: "attendance.present", color: "var(--brand)" },
  { key: "late", name: "attendance.late", color: "var(--warning)" },
  { key: "absent", name: "attendance.absent", color: "var(--danger)" },
] as const;

const ROW_H = 34;

interface Props {
  departments: any[];
}

export default function DashboardDeptChart({ departments }: Props) {
  useT();
  const deptData = departments.map((d: any) => {
    const present = d.present ?? 0, late = d.late ?? 0, absent = d.absent ?? 0;
    return { name: d.department?.name ?? d.name ?? "—", present, late, absent, total: present + late + absent };
  });

  return (
    <section className="card flex min-w-0 flex-col gap-3.5 px-[22px] py-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">{t("m.ch.byDept")}</h3>
          <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">{t("m.ch.byDeptSub")}</p>
        </div>
        <ChartLegend items={ORDER} />
      </div>
      <ResponsiveContainer width="100%" height={deptData.length * ROW_H + 8}>
        <BarChart data={deptData} layout="vertical" barSize={14} margin={{ top: 0, right: 44, left: 0, bottom: 0 }}>
          <XAxis type="number" hide />
          <YAxis
            type="category" dataKey="name" width={150} tickLine={false} axisLine={false}
            tick={{ fill: "var(--text-primary)", fontSize: 12.5 }}
            tickFormatter={(v: string) => (v.length > 20 ? v.slice(0, 20) + "…" : v)}
          />
          <Tooltip cursor={{ fill: "var(--bg-soft)" }} content={<ChartTooltip suffix={t("m.ch.pcs")} />} />
          {ORDER.map((s, i) => (
            <Bar key={s.key} dataKey={s.key} name={t(s.name)} stackId="d" fill={s.color} stroke="var(--bg-card)" strokeWidth={2} radius={i === ORDER.length - 1 ? [0, 4, 4, 0] : 0}>
              {i === ORDER.length - 1 && <LabelList dataKey="total" position="right" fill="var(--text-muted)" fontSize={11} />}
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </section>
  );
}
