/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { t, useT, type PlainKey } from "@/lib/i18n";
import { dayMonth } from "@/lib/i18n/format";
import dayjs from "dayjs";
import RealtimeAttendanceFeed from "./RealtimeAttendanceFeed";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";


// Dizayn ranglari: Keldi — brand, Kelmadi — danger, Kechikdi — warning
export const SERIES = [
  { key: "present", name: "attendance.present", color: "var(--brand)" },
  { key: "absent", name: "attendance.absent", color: "var(--danger)" },
  { key: "late", name: "attendance.late", color: "var(--warning)" },
] as const satisfies readonly { key: string; name: PlainKey; color: string }[];

export function ChartTooltip({ active, payload, label, suffix = "", labelFmt }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-[10px] bg-[var(--text-primary)] px-[11px] py-2 text-xs leading-relaxed text-[var(--bg-card)] shadow-dialog">
      <b className="font-semibold">{labelFmt ? labelFmt(label) : label}</b>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center gap-1.5">
          <i className="inline-block h-2 w-2 rounded-sm" style={{ background: p.color }} />
          {p.name}: {p.value}{suffix}
        </div>
      ))}
    </div>
  );
}

export function ChartLegend({ items }: { items: readonly { name: PlainKey; color: string }[] }) {
  return (
    <div className="flex flex-wrap gap-3.5 text-xs text-[var(--text-muted)]">
      {items.map((i) => (
        <span key={i.name} className="flex items-center gap-1.5">
          <i className="h-2.5 w-2.5 rounded-[3px]" style={{ background: i.color }} />{t(i.name)}
        </span>
      ))}
    </div>
  );
}

interface Props {
  trend?: any[];
  /** Real-time tasma uchun boshlang'ich hodisalar (bugungi davomat) */
  initialEvents?: any[];
  /** Tanlangan kasalxona — boshqa shifoxona hodisalarini filtrlash uchun */
  hospitalId?: string;
}

export default function DashboardCharts({ trend, initialEvents, hospitalId }: Props) {
  useT();
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
      <div className="card flex min-w-0 flex-col gap-3.5 px-[22px] py-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold">{t("m.ch.trend")}</h3>
            <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">{t("m.ch.trendSub")}</p>
          </div>
          <ChartLegend items={SERIES} />
        </div>
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart data={trend || []} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
            <defs>
              {SERIES.slice(0, 2).map((s) => (
                <linearGradient key={s.key} id={`tg-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor={s.color} stopOpacity={0.2} />
                  <stop offset="1" stopColor={s.color} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 4" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="date" tick={{ fill: "var(--text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} tickMargin={8} tickFormatter={(v) => dayjs(v).format("DD/MM")} />
            <YAxis tick={{ fill: "var(--text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip
              cursor={{ stroke: "var(--text-muted)", strokeWidth: 1.5 }}
              content={<ChartTooltip labelFmt={(v: string) => (dayjs(v).isValid() ? dayMonth(dayjs(v)) : v)} />}
            />
            <Area type="monotone" dataKey="present" name={t("attendance.present")} stroke="var(--brand)" fill="url(#tg-present)" strokeWidth={2.4} />
            <Area type="monotone" dataKey="absent" name={t("attendance.absent")} stroke="var(--danger)" fill="url(#tg-absent)" strokeWidth={2.4} />
            <Area type="monotone" dataKey="late" name={t("attendance.late")} stroke="var(--warning)" fill="none" strokeWidth={2} strokeDasharray="5 4" />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <RealtimeAttendanceFeed initialEvents={initialEvents} hospitalId={hospitalId} />
    </div>
  );
}
