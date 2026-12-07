"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { groupThousands } from "@/lib/utils";

const OY = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"];
const mshort = (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(2).replace(".", ",")} mlrd` : v >= 1e6 ? `${(v / 1e6).toFixed(1).replace(".", ",")} mln` : v >= 1e3 ? `${Math.round(v / 1e3)} ming` : String(Math.round(v)));
const perLabel = (p: string) => OY[+p.slice(5) - 1].slice(0, 3) + (p.slice(5) === "01" ? ` ${p.slice(2, 4)}` : "");
const perFull = (p: string) => `${OY[+p.slice(5) - 1]} ${p.slice(0, 4)}`;

// MRR: ustun — tan olingan daromad, chiziq — yig'ilgan to'lovlar (dizayn spp-panel.js mrrChart)
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

export function MrrChart({ trend, height = 250 }: { trend: { period: string; amount: number; collected: number }[]; height?: number }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const [tip, setTip] = useState<{ x: number; y: number; i: number } | null>(null);
  const H = height, pl = 54, pr = 10, pt = 16, pb = 28;
  const raw = Math.max(1, ...trend.flatMap((t) => [t.amount, t.collected]));
  const unit = raw > 1e9 ? 5e8 : raw > 2e8 ? 1e8 : raw > 2e7 ? 1e7 : 1e6;
  const mx = Math.ceil(raw / unit) * unit;
  const step = (W - pl - pr) / Math.max(1, trend.length), bw = Math.min(40, step * 0.55);
  const y = (v: number) => pt + (1 - v / mx) * (H - pt - pb);
  const cx = (i: number) => pl + step * i + step / 2;
  const line = trend.map((t, i) => `${i ? "L" : "M"}${cx(i)},${y(t.collected)}`).join("");
  return (
    <div ref={ref} className="relative" style={{ height: H }} role="img" aria-label="Oylik daromad dinamikasi">
      {W > 0 && trend.length > 0 && (
        <svg width={W} height={H} className="overflow-visible" onMouseLeave={() => setTip(null)}>
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <g key={t}><line x1={pl} x2={W - pr} y1={y(t * mx)} y2={y(t * mx)} stroke="var(--border)" />
              <text x={pl - 8} y={y(t * mx) + 4} textAnchor="end" className="fill-[var(--text-muted)] text-[11px] tabular-nums">{t ? mshort(t * mx) : "0"}</text></g>
          ))}
          {trend.map((t, i) => (
            <g key={t.period}>
              <rect x={cx(i) - bw / 2} y={y(t.amount)} width={bw} height={H - pb - y(t.amount)} rx={4}
                fill={i === trend.length - 1 || tip?.i === i ? "var(--brand)" : "var(--brand-soft)"} className="ct-grow transition-[fill]" style={{ animationDelay: `${i * 45}ms` }} />
              {(trend.length - 1 - i) % (trend.length > 12 ? 2 : 1) === 0 && <text x={cx(i)} y={H - 8} textAnchor="middle" className="fill-[var(--text-muted)] text-[11px]">{perLabel(t.period)}</text>}
            </g>
          ))}
          <path d={line} pathLength={1} fill="none" stroke="var(--text-primary)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="spark-line" />
          {trend.map((t, i) => <circle key={i} cx={cx(i)} cy={y(t.collected)} r={3.5} fill="var(--bg-card)" stroke="var(--text-primary)" strokeWidth={2} className="spark-dot" />)}
          {trend.map((t, i) => (
            <rect key={`h${i}`} x={cx(i) - step / 2} y={0} width={step} height={H} fill="transparent"
              onMouseMove={(e) => { const r = ref.current!.getBoundingClientRect(); setTip({ x: e.clientX - r.left, y: e.clientY - r.top, i }); }} />
          ))}
        </svg>
      )}
      {tip && (
        <div className="pointer-events-none absolute z-10 rounded-[12px] border border-[var(--border)] bg-[var(--bg-card)] px-3 py-2 text-xs leading-relaxed shadow-lg"
          style={{ left: Math.min(tip.x + 12, W - 200), top: Math.max(0, tip.y - 70) }}>
          <b>{perFull(trend[tip.i].period)}</b><br />Tan olingan: <b>{groupThousands(trend[tip.i].amount)} so‘m</b><br />Yig‘ilgan: {groupThousands(trend[tip.i].collected)} so‘m<br /><span className="text-[var(--text-muted)]">{trend[tip.i].collected >= trend[tip.i].amount ? "Oldindan to‘lov: +" : "Kam yig‘ilgan: −"}{groupThousands(Math.abs(trend[tip.i].collected - trend[tip.i].amount))} so‘m</span>
        </div>
      )}
    </div>
  );
}

