"use client";
import { t, useT, type PlainKey } from "@/lib/i18n";

import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Hero'dagi "har bir nuqta — bitta xodim" ko'rinishi (dizayn: Boshqaruv Paneli v3).
 * Ko'p xodimli muassasalarda nuqtalar soni MAX_DOTS dan oshmasin deb
 * bitta nuqta bir necha xodimni ifodalaydi.
 */
const MAX_DOTS = 240;

type Kind = "p" | "l" | "a" | "u" | "";

const KIND: Record<Exclude<Kind, "">, { cls: string; title: PlainKey }> = {
  p: { cls: "bg-[var(--brand)]", title: "attendance.present" as PlainKey },
  l: { cls: "bg-[var(--warning)]", title: "attendance.late" as PlainKey },
  a: { cls: "bg-[var(--danger)]", title: "attendance.absent" as PlainKey },
  u: { cls: "bg-transparent shadow-[inset_0_0_0_1.5px_var(--brand)]", title: "m.ad.planned" as PlainKey },
};

// Barqaror aralashtirish: har render'da nuqtalar "sakramasin"
function seededOrder(n: number) {
  const a = Array.from({ length: n }, (_, i) => i);
  let s = 1234567;
  for (let i = n - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

interface Props {
  total: number;
  present: number; // kechikkanlar ham shu songa kiradi (backend todayPresent)
  late: number;
  absent: number;
  upcoming: number;
}

export function AttendanceDots({ total, present, late, absent, upcoming }: Props) {
  useT();
  const per = Math.max(1, Math.ceil(total / MAX_DOTS));
  const count = Math.ceil(total / per);
  const order = useMemo(() => seededOrder(count), [count]);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShown(true), 120);
    return () => clearTimeout(t);
  }, []);

  const onTime = Math.max(0, present - late);
  const b = [onTime, late, absent, upcoming].map((v) => Math.round(v / per));
  const kindOf = (k: number): Kind =>
    k < b[0] ? "p" : k < b[0] + b[1] ? "l" : k < b[0] + b[1] + b[2] ? "a" : k < b[0] + b[1] + b[2] + b[3] ? "u" : "";

  const legend = [
    { label: t("attendance.present"), value: onTime, cls: "bg-[var(--brand)]" },
    { label: t("attendance.late"), value: late, cls: "bg-[var(--warning)]" },
    { label: t("attendance.absent"), value: absent, cls: "bg-[var(--danger)]" },
    { label: t("m.ad.plannedShort"), value: upcoming, cls: "outline-dashed outline-[1.5px] outline-[var(--brand)]" },
  ];

  return (
    <div className="relative z-[1] flex min-w-0 flex-col gap-3">
      <div className="flex justify-between gap-3 text-[12.5px] font-medium text-[var(--text-muted)]">
        <span>{per === 1 ? t("m.ad.perOne") : t("m.ad.perMany", { n: per })}</span>
        <span className="tabular-nums">{total} nafar</span>
      </div>
      <div className="grid grid-cols-[repeat(24,minmax(0,1fr))] gap-[5px]" role="img" aria-label={`Keldi ${onTime}, kechikdi ${late}, kelmadi ${absent}, rejada ${upcoming}, jami ${total}`}>
        {order.map((k, i) => {
          const kind = kindOf(k);
          return (
            <i
              key={i}
              title={t(kind ? KIND[kind].title : "m.ad.off")}
              style={{ transitionDelay: shown ? `${(i % 24) * 28 + Math.floor(i / 24) * 45}ms` : undefined }}
              className={cn(
                "aspect-square rounded-full transition-[transform,background-color] duration-500 ease-[cubic-bezier(.3,1.6,.5,1)] hover:scale-[1.45] motion-reduce:transition-none",
                shown ? "scale-100" : "scale-0",
                kind ? KIND[kind].cls : "bg-[var(--bg-soft)]",
              )}
            />
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-3.5 gap-y-1.5 text-xs text-[var(--text-muted)]">
        {legend.map((l) => (
          <span key={l.label} className="flex items-center gap-1.5">
            <i className={cn("h-2.5 w-2.5 rounded-[3px]", l.cls)} />
            {l.label} <b className="font-semibold tabular-nums text-[var(--text-primary)]">{l.value}</b>
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <i className="h-2.5 w-2.5 rounded-[3px] bg-[var(--bg-soft)] outline outline-1 outline-[var(--border)]" />
          {t("m.ad.offShort")}
        </span>
      </div>
    </div>
  );
}
