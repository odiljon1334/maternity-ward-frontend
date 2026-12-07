import { useId } from "react";

/** KPI kartalardagi kichik 14 kunlik egri chiziq (kutubxonasiz SVG). */
export function Sparkline({ values, color }: { values: number[]; color: string }) {
  const id = useId().replace(/:/g, "");
  if (values.length < 2) return <div className="h-[38px]" aria-hidden />;
  const W = 100, H = 38;
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, H - 3 - ((v - min) / span) * (H - 6)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`).join("");
  const [lx, ly] = pts[pts.length - 1];
  return (
    // key: ma'lumot yangilanganda chizish animatsiyasi qayta boshlanadi
    <div key={values.join(",")} className="relative h-[38px] w-full" aria-hidden>
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-full w-full overflow-visible">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity={0.22} />
          <stop offset="1" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={`${line}L${W},${H}L0,${H}Z`} fill={`url(#${id})`} className="spark-area" />
      <path d={line} pathLength={1} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" vectorEffect="non-scaling-stroke" className="spark-line" />
    </svg>
    {/* Oxirgi nuqta HTML'da: preserveAspectRatio="none" doirani cho'zib yubormasin */}
    <span className="spark-dot absolute h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${lx}%`, top: `${(ly / H) * 100}%`, background: color }} />
    </div>
  );
}
