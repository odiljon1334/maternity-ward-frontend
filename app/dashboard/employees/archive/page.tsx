/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Archive, ArchiveX, ArrowLeft, Info, Search, X } from "lucide-react";
import { ArchivedBioModal } from "@/components/employees/ArchivedBioModal";
import { ArchiveAvatar, REASONS, REASON_COLOR, ReasonPill, calcDuration, fmtDate, reasonLabel, reasonOf, type Reason } from "@/components/employees/archive-meta";
import { Topbar } from "@/components/layout/Topbar";
import { employeesApi } from "@/lib/api";
import { rich, t, useT } from "@/lib/i18n";
import { cn, formatMoney, isSuperLike } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";

const LIMIT = 20;
// Ishlagan davri chizig'i: 2015-yildan bugungacha bo'lgan o'q
const AXIS_FROM = new Date(2015, 0, 1).getTime();

function Row({ emp, onOpen }: { emp: any; onOpen: () => void }) {
  const reason = reasonOf(emp.fireReason);
  const now = Date.now(), span = now - AXIS_FROM;
  const h = emp.hiredAt ? new Date(emp.hiredAt).getTime() : AXIS_FROM;
  const f = emp.firedAt ? new Date(emp.firedAt).getTime() : now;
  const left = Math.max(0, ((h - AXIS_FROM) / span) * 100);
  const width = Math.max(1.5, ((f - Math.max(h, AXIS_FROM)) / span) * 100);
  const last = emp.payrolls?.[0]?.netSalary ?? emp.baseSalary;
  return (
    <tr
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); } }}
      aria-label={t("m.arx.openAria", { name: emp.fullName })}
      className="table-row-hover cursor-pointer border-t border-[var(--border)] outline-none focus-visible:bg-[var(--bg-soft)]"
    >
      <td className="px-[18px] py-3">
        <div className="flex items-center gap-[11px]">
          <ArchiveAvatar emp={emp} />
          <div className="min-w-0">
            <b className="block whitespace-nowrap font-semibold">{emp.fullName}</b>
            <small className="text-xs tabular-nums text-[var(--text-muted)]">{emp.phone || "—"}</small>
          </div>
        </div>
      </td>
      <td className="hidden px-[18px] py-3 md:table-cell">
        <div className="whitespace-nowrap font-semibold">{emp.department?.name ?? "—"}</div>
        <small className="text-xs text-[var(--text-muted)]">{emp.position?.name || t("m.arc.1")}</small>
      </td>
      <td className="px-[18px] py-3">
        <div className="flex min-w-[170px] flex-col gap-1.5">
          <span className="whitespace-nowrap text-[12.5px] tabular-nums">
            {fmtDate(emp.hiredAt)}<em className="mx-1 not-italic text-[var(--text-muted)]">→</em>{fmtDate(emp.firedAt)}
          </span>
          <div className="relative h-1 rounded-full bg-[var(--bg-soft)]" title={t("m.arx.tlTitle")}>
            <i className="absolute inset-y-0 rounded-full opacity-75" style={{ left: `${left}%`, width: `${Math.min(width, 100 - left)}%`, background: REASON_COLOR[reason] }} />
          </div>
        </div>
      </td>
      <td className="whitespace-nowrap px-[18px] py-3 font-semibold">{calcDuration(emp.hiredAt, emp.firedAt)}</td>
      <td className="px-[18px] py-3"><ReasonPill reason={emp.fireReason} /></td>
      <td className="whitespace-nowrap px-[18px] py-3 text-right font-semibold tabular-nums">{formatMoney(last)}</td>
    </tr>
  );
}

export default function ArchivePage() {
  useT();
  const { user, selectedHospital } = useAuthStore();
  const targetHospitalId = isSuperLike(user?.role) ? selectedHospital?.id || undefined : undefined;

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [rf, setRf] = useState<Reason | "">("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [drawn, setDrawn] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();
  const sentinelRef = useRef<HTMLDivElement>(null);

  const onSearch = (v: string) => {
    setSearchInput(v);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setSearch(v.trim()), 350);
  };
  useEffect(() => () => clearTimeout(debounceRef.current), []);

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = useInfiniteQuery({
    queryKey: ["employees-archive", search, targetHospitalId],
    queryFn: ({ pageParam = 1 }) =>
      employeesApi.archive({ search: search || undefined, page: pageParam as number, limit: LIMIT, ...(targetHospitalId ? { targetHospitalId } : {}) }),
    getNextPageParam: (last: any) => (last?.meta && last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined),
    initialPageParam: 1,
  });

  const loaded: any[] = useMemo(() => data?.pages.flatMap((p: any) => p?.data ?? []) ?? [], [data]);
  const total: number = data?.pages[0]?.meta?.total ?? 0;
  // shortcut: server sabab bo'yicha hisob bermaydi — faqat yuklangan yozuvlar bo'yicha; aniq son uchun backendga groupBy kerak
  const counts = useMemo(() => {
    const c = Object.fromEntries(REASONS.map((r) => [r, 0])) as Record<Reason, number>;
    loaded.forEach((e) => { c[reasonOf(e.fireReason)] += 1; });
    return c;
  }, [loaded]);
  const rows = rf ? loaded.filter((e) => reasonOf(e.fireReason) === rf) : loaded;

  useEffect(() => { const id = requestAnimationFrame(() => setDrawn(loaded.length > 0)); return () => cancelAnimationFrame(id); }, [loaded.length]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting && hasNextPage && !isFetchingNextPage) fetchNextPage(); }, { rootMargin: "120px" });
    io.observe(el);
    return () => io.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  const n = loaded.length || 1;
  const present = REASONS.filter((r) => counts[r]);

  return (
    <div className="min-h-screen">
      <Topbar title={t("m.arc.2")} subtitle={t("m.arx.sub")} />
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 p-4 lg:p-6">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
          <section className="card flex items-center gap-4 px-[22px] py-5">
            <span className="grid h-[52px] w-[52px] flex-shrink-0 place-items-center rounded-2xl bg-[var(--bg-soft)] text-[var(--text-muted)]">
              <Archive className="h-6 w-6" aria-hidden />
            </span>
            <div>
              <b className="block text-[30px] font-bold leading-[1.1] tabular-nums">{isLoading ? "—" : total}</b>
              <p className="mt-[3px] text-[12.5px] leading-[1.45] text-[var(--text-muted)]">{t("m.arx.totLabel")}<br />{t("m.arx.totNote")}</p>
            </div>
          </section>

          <section className="card px-[22px] py-[18px]">
            <h3 className="flex items-baseline justify-between gap-2.5 text-[13px] font-semibold">
              {t("m.arx.reasons")}
              <small className="text-[11.5px] font-medium text-[var(--text-muted)]">
                {loaded.length ? (loaded.length < total ? t("m.arx.rsLoaded", { n: loaded.length }) : t("m.arx.rsAll", { n: loaded.length })) : ""}
              </small>
            </h3>
            <div className="my-3 flex h-2.5 overflow-hidden rounded-full bg-[var(--bg-soft)]">
              {present.map((r, i) => (
                <i
                  key={r}
                  title={`${reasonLabel(r)}: ${counts[r]}`}
                  className={cn("block h-full transition-[width] duration-700 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none", i > 0 && "border-l-2 border-[var(--bg-card)]")}
                  style={{ width: drawn ? `${(counts[r] / n) * 100}%` : 0, background: REASON_COLOR[r] }}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("m.arx.byReason")}>
              {REASONS.map((r) => {
                const on = rf === r;
                return (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setRf(on ? "" : r)}
                    className={cn(
                      "flex h-[30px] items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition-colors",
                      on ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-card)]" : "border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-soft)]",
                    )}
                  >
                    <i className="h-2 w-2 rounded-full" style={{ background: REASON_COLOR[r] }} />
                    {reasonLabel(r)}
                    <em className={cn("not-italic tabular-nums", on ? "opacity-70" : "text-[var(--text-muted)]")}>{counts[r]}</em>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <section className="card flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-3">
          <Link href="/dashboard/employees" className="inline-flex h-9 items-center gap-2 rounded-[10px] px-3 text-[13px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-soft)]">
            <ArrowLeft className="h-4 w-4" aria-hidden />{t("m.arx.back")}
          </Link>
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden />
            <input
              value={searchInput}
              onChange={(e) => onSearch(e.target.value)}
              placeholder={t("m.arc.3")}
              aria-label={t("m.arx.searchAria")}
              autoComplete="off"
              className="h-9 w-full rounded-[10px] border border-[var(--border)] bg-[var(--bg-card)] pl-9 pr-8 text-[13px] outline-none focus:border-[var(--brand)]"
            />
            {searchInput && (
              <button type="button" onClick={() => onSearch("")} aria-label={t("m.em.75")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-[13.5px]">
              <thead>
                <tr className="text-left text-[11.5px] font-semibold text-[var(--text-muted)]">
                  <th className="px-[18px] py-[11px] font-semibold">{t("m.em.81")}</th>
                  <th className="hidden px-[18px] py-[11px] font-semibold md:table-cell">{t("m.arx.thDepPos")}</th>
                  <th className="px-[18px] py-[11px] font-semibold">{t("m.arx.thPeriod")}</th>
                  <th className="px-[18px] py-[11px] font-semibold">{t("m.arx.thDur")}</th>
                  <th className="px-[18px] py-[11px] font-semibold">{t("m.arx.thReason")}</th>
                  <th className="px-[18px] py-[11px] text-right font-semibold">{t("m.arx.thLast")}</th>
                </tr>
              </thead>
              <tbody>
                {isLoading
                  ? Array.from({ length: 5 }, (_, i) => (
                      <tr key={i} className="border-t border-[var(--border)]">
                        {Array.from({ length: 6 }, (_, j) => <td key={j} className="px-[18px] py-4"><i className="block h-3 animate-pulse rounded-md bg-[var(--bg-soft)]" /></td>)}
                      </tr>
                    ))
                  : rows.map((e) => <Row key={e.id} emp={e} onOpen={() => setOpenId(e.id)} />)}
              </tbody>
            </table>
          </div>

          {!isLoading && rows.length === 0 && (
            <div className="flex flex-col items-center px-5 py-12 text-center text-[var(--text-muted)]">
              <ArchiveX className="h-[34px] w-[34px] opacity-50" aria-hidden />
              <p className="mt-2.5 text-[13px]">{search ? t("m.arc.4") : rf ? t("m.arx.emptyFilter") : t("m.arc.5")}</p>
            </div>
          )}

          {(loaded.length > 0 || isFetchingNextPage) && (
            <div className="flex justify-center border-t border-[var(--border)] p-3.5 text-xs text-[var(--text-muted)]">
              {isFetchingNextPage ? (
                <span className="flex items-center gap-2"><span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--brand)]" />{t("m.arx.loading")}</span>
              ) : loaded.length < total ? (
                <span>{t("m.arx.shown", { a: loaded.length, b: total })}</span>
              ) : (
                <span>{t("m.arx.allShown", { n: total })}</span>
              )}
            </div>
          )}
          <div ref={sentinelRef} aria-hidden />

          <div className="flex items-start gap-2.5 border-t border-[var(--border)] px-4 py-3 text-[12.5px] leading-relaxed text-[var(--text-muted)]">
            <Info className="mt-px h-4 w-4 flex-shrink-0 text-[var(--brand-strong)]" aria-hidden />
            <p>{rich(t("m.arx.tip"), (x, i) => <b key={i} className="font-semibold text-[var(--text-primary)]">{x}</b>)}</p>
          </div>
        </section>
      </div>

      {openId && <ArchivedBioModal empId={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}
