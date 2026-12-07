"use client";
import { useEffect, useState } from "react";

// Topbar soati (dizayn .clock): HH:MM:SS, mobilda yashirin
export function Clock() {
  const [t, setT] = useState("");
  useEffect(() => {
    const tick = () => setT(new Date().toTimeString().slice(0, 8));
    tick();
    const i = setInterval(tick, 1000);
    return () => clearInterval(i);
  }, []);
  return <span className="hidden rounded-[12px] bg-[var(--bg-soft)] px-3 py-[9px] text-[13px] font-semibold tabular-nums text-[var(--text-muted)] md:inline">{t}</span>;
}
