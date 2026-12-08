/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @next/next/no-img-element */
"use client";
import { t, tn, useT, type PlainKey } from "@/lib/i18n";
import { monthYear } from "@/lib/i18n/format";

import { useEffect, useMemo, useRef, useState, useDeferredValue } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { toast } from "sonner";
import {
  AlertTriangle, Baby, CalendarCheck, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight,
  FileText, Home, Hourglass, Inbox, Info, MessageSquare, Palmtree, RotateCcw, Search, Thermometer, X,
} from "lucide-react";
import { leaveApi, photoThumbUrl } from "@/lib/api";
import { useAuthStore } from "@/stores/auth";
import { cn, getAvatarColor, getInitials, isSuperLike } from "@/lib/utils";
import { matchesSearch } from "@/lib/search";
import { Topbar } from "@/components/layout/Topbar";
import { Button, ConfirmDialog, StatePanel } from "@/components/ui";
import dayjs from "dayjs";

// ─── Dizayn konstantalari (StaffPlusPRO Tatil sorovlari) ───────────────────────


const LEAVE_TYPES: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  VACATION:  { get label() { return t("leave.vacation"); },  icon: Palmtree,    color: "oklch(62% .08 200)" },
  SICK:      { get label() { return t("leave.sick"); },       icon: Thermometer, color: "oklch(62% .12 350)" },
  PERSONAL:  { get label() { return t("leave.personal"); },  icon: Home,        color: "oklch(62% .08 260)" },
  MATERNITY: { get label() { return t("leave.maternity"); }, icon: Baby,       color: "oklch(60% .12 320)" },
  UNPAID:    { get label() { return t("leave.unpaid"); },  icon: FileText,    color: "oklch(64% .1 70)" },
};
const typeOf = (k: string) => LEAVE_TYPES[k] ?? { label: k, icon: FileText, color: "var(--text-muted)" };

const STATUS: Record<string, { label: string; cls: string }> = {
  PENDING:   { get label() { return t("status.pending"); },    cls: "bg-[var(--warning-soft)] text-[var(--warning-strong)]" },
  APPROVED:  { get label() { return t("status.approved"); },   cls: "bg-[var(--success-soft)] text-[var(--success-strong)]" },
  COMPLETED: { get label() { return t("m.lv.completed"); },   cls: "bg-[var(--brand-soft)] text-[var(--brand-strong)]" },
  REJECTED:  { get label() { return t("status.rejected"); },    cls: "bg-[var(--danger-soft)] text-[var(--danger-strong)]" },
  CANCELLED: { get label() { return t("status.cancelled"); }, cls: "bg-[var(--bg-soft)] text-[var(--text-muted)]" },
};

const TABS = [
  ["PENDING", "m.lv.tabPending"], ["ALL", "m.all"], ["APPROVED", "w.lv.tabApproved"],
  ["COMPLETED", "m.lv.completed"], ["REJECTED", "w.lv.tabRejected"], ["CANCELLED", "w.lv.tabCancelled"],
] as const;

const day0 = (v: string | Date) => dayjs(v).startOf("day");
const fmtD = (v: string | Date) => dayjs(v).format("DD.MM.YYYY");
const daysOf = (l: any) => l.daysCount ?? day0(l.endDate).diff(day0(l.startDate), "day") + 1;

function Avatar({ emp, size = 34 }: { emp: any; size?: number }) {
  const name = emp?.fullName ?? "?";
  const src = emp?.photoUrl ? photoThumbUrl(emp.photoUrl) : undefined;
  return src ? (
    <img src={src} alt={name} className="flex-shrink-0 rounded-full object-cover" style={{ width: size, height: size }} loading="lazy" />
  ) : (
    <span className={cn("grid flex-shrink-0 place-items-center rounded-full font-semibold text-white", getAvatarColor(name))} style={{ width: size, height: size, fontSize: size * 0.34 }}>
      {getInitials(name)}
    </span>
  );
}

// ─── Ta'til kalendari: kim qachon yo'q + bo'lim yuklamasi ─────────────────────

function LeaveGantt({ leaves, onOpen }: { leaves: any[]; onOpen: (l: any) => void }) {
  useT();
  const [cursor, setCursor] = useState(() => dayjs().startOf("month"));
  const n = cursor.daysInMonth();
  const m0 = cursor, m1 = cursor.endOf("month");
  const today = dayjs().startOf("day");

  const rows = useMemo(() => leaves
    .filter((l) => ["APPROVED", "PENDING", "COMPLETED"].includes(l.status) && !day0(l.startDate).isAfter(m1) && !day0(l.endDate).isBefore(m0))
    .sort((a, b) => (a.employee?.department?.name ?? "").localeCompare(b.employee?.department?.name ?? "") || dayjs(a.startDate).diff(dayjs(b.startDate))),
  [leaves, m0, m1]);

  // Har kun: bitta bo'limdan eng ko'pi bilan nechta xodim (tasdiqlangan) yo'q
  const load = useMemo(() => Array.from({ length: n }, (_, i) => {
    const d = cursor.date(i + 1);
    const by: Record<string, number> = {};
    for (const l of leaves) {
      if (!["APPROVED", "COMPLETED"].includes(l.status)) continue;
      if (day0(l.startDate).isAfter(d) || day0(l.endDate).isBefore(d)) continue;
      const k = l.employee?.department?.id ?? "-";
      by[k] = (by[k] ?? 0) + 1;
    }
    return Math.max(0, ...Object.values(by));
  }), [leaves, cursor, n]);

  return (
    <section className="card flex min-w-0 flex-col gap-3.5 px-[22px] py-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">{t("m.lv.calendar")}</h3>
          <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">{t("m.lv.calendarSub")}</p>
        </div>
        <div className="flex items-center gap-0.5 rounded-[12px] bg-[var(--bg-soft)] p-[3px]">
          <button type="button" aria-label={t("common.prevMonth")} onClick={() => setCursor((c) => c.subtract(1, "month"))} className="grid h-[34px] w-[34px] place-items-center rounded-[9px] hover:bg-[var(--bg-card)]"><ChevronLeft className="h-4 w-4" /></button>
          <span className="min-w-[128px] text-center text-[13.5px] font-semibold">{monthYear(cursor.month() + 1, cursor.year())}</span>
          <button type="button" aria-label={t("common.nextMonth")} onClick={() => setCursor((c) => c.add(1, "month"))} className="grid h-[34px] w-[34px] place-items-center rounded-[9px] hover:bg-[var(--bg-card)]"><ChevronRight className="h-4 w-4" /></button>
        </div>
      </div>

      <div className="overflow-x-auto">
        {rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center text-[var(--text-muted)]">
            <CalendarCheck className="h-8 w-8 opacity-60" aria-hidden />
            Bu oyda ta&apos;til yo‘q
          </div>
        ) : (
          <div className="grid min-w-[760px] gap-[2px] text-[11px]" style={{ gridTemplateColumns: `180px repeat(${n}, minmax(20px, 1fr))` }}>
            <div />
            {Array.from({ length: n }, (_, i) => {
              const d = cursor.date(i + 1);
              const we = d.day() === 0 || d.day() === 6;
              return (
                <div key={i} className={cn("py-1 text-center font-semibold", d.isSame(today, "day") ? "rounded-[6px] bg-[var(--brand)] text-white" : we ? "text-[var(--danger-strong)]" : "text-[var(--text-muted)]")}>{i + 1}</div>
              );
            })}
            {rows.map((l, idx) => {
              const a = day0(l.startDate).isBefore(m0) ? 1 : day0(l.startDate).date();
              const b = day0(l.endDate).isAfter(m1) ? n : day0(l.endDate).date();
              const lt = typeOf(l.type);
              const pend = l.status === "PENDING";
              return [
                <div key={`n${l.id}`} className="col-start-1 flex items-center gap-2 overflow-hidden whitespace-nowrap pr-2 text-[12.5px] font-semibold">
                  <Avatar emp={l.employee} size={26} />
                  <span className="truncate">{l.employee?.fullName}</span>
                </div>,
                <button
                  key={`b${l.id}`}
                  type="button"
                  onClick={() => onOpen(l)}
                  title={t("m.lv.ganttTip", { name: l.employee?.fullName ?? "", type: lt.label, days: tn("unit.days", daysOf(l)), from: fmtD(l.startDate), to: fmtD(l.endDate) })}
                  className="lv-grow flex h-[26px] items-center overflow-hidden whitespace-nowrap rounded-[8px] px-2 text-[11px] font-semibold text-white"
                  style={{
                    gridColumn: `${a + 1} / ${b + 2}`,
                    background: lt.color,
                    animationDelay: `${idx * 60}ms`,
                    opacity: pend ? 0.75 : 1,
                    backgroundImage: pend ? "repeating-linear-gradient(45deg, rgba(255,255,255,.2) 0 4px, transparent 4px 8px)" : undefined,
                  }}
                >
                  {lt.label}{pend ? t("m.lv.pendingSuffix") : ""}
                </button>,
              ];
            })}
            <div className="col-start-1 pt-1 text-[12px] font-medium text-[var(--text-muted)]">{t("m.lv.load")}</div>
            {load.map((v, i) => (
              <div
                key={`o${i}`}
                title={t("m.lv.loadTip", { d: i + 1, n: v })}
                className="h-1.5 self-center rounded-[3px]"
                style={{ background: v >= 2 ? "var(--danger)" : v ? "var(--success)" : "var(--bg-soft)" }}
              />
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
        {Object.values(LEAVE_TYPES).map((lt) => (
          <span key={lt.label} className="flex items-center gap-[5px]"><i className="inline-block h-[11px] w-[11px] rounded-[3px]" style={{ background: lt.color }} />{lt.label}</span>
        ))}
        <span className="flex items-center gap-[5px]"><i className="inline-block h-[11px] w-[11px] rounded-[3px] bg-[repeating-linear-gradient(45deg,var(--text-muted)_0_2px,transparent_2px_4px)]" />{t("status.pending")}</span>
      </div>
    </section>
  );
}

// ─── Ko'rib chiqish oynasi ─────────────────────────────────────────────────────

function ReviewModal({ leave, all, onClose }: { leave: any; all: any[]; onClose: () => void }) {
  useT();
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const lt = typeOf(leave.type);
  const pend = leave.status === "PENDING";

  const mutation = useMutation({
    mutationFn: (decision: "APPROVED" | "REJECTED") => leaveApi.review(leave.id, { decision, reviewNote: note.trim() || undefined }),
    onSuccess: (_d, decision) => {
      qc.invalidateQueries({ queryKey: ["leaves"] });
      toast.success(t(decision === "APPROVED" ? "m.lv.approvedToast" : "m.lv.rejectedToast"));
      onClose();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? t("m.err")),
  });

  // Shu bo'limdan shu davrda tasdiqlangan boshqa ta'tillar
  const clash = pend
    ? all.filter((l) => l.id !== leave.id && l.status === "APPROVED" && l.employee?.department?.id && l.employee?.department?.id === leave.employee?.department?.id
      && !day0(l.startDate).isAfter(day0(leave.endDate)) && !day0(l.endDate).isBefore(day0(leave.startDate)))
    : [];

  return (
    <DialogPrimitive.Root open onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ui-dialog-backdrop" />
        <DialogPrimitive.Content className="ui-dialog-panel !max-w-[520px] !p-0">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar emp={leave.employee} size={44} />
              <div className="min-w-0">
                <DialogPrimitive.Title className="truncate text-[17px] font-semibold">{leave.employee?.fullName}</DialogPrimitive.Title>
                <DialogPrimitive.Description className="truncate text-[12.5px] text-[var(--text-muted)]">
                  {leave.employee?.department?.name || t("m.lv.noDept")} · {leave.employee?.position?.name || t("m.lv.noPos")}
                </DialogPrimitive.Description>
              </div>
            </div>
            <DialogPrimitive.Close aria-label={t("common.close")} className="grid h-9 w-9 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]"><X className="h-4 w-4" /></DialogPrimitive.Close>
          </div>

          <div className="flex flex-col gap-3.5 px-5 py-4">
            <div className="grid grid-cols-2 gap-2">
              {[
                [t("m.lv.type"), <b key="t" className="font-semibold" style={{ color: lt.color }}>{lt.label}</b>],
                [t("m.lv.duration"), <b key="d" className="font-semibold">{tn("unit.days", daysOf(leave))}</b>],
                [t("m.lv.start"), <b key="s" className="font-semibold">{fmtD(leave.startDate)}</b>],
                [t("m.lv.end"), <b key="e" className="font-semibold">{fmtD(leave.endDate)}</b>],
              ].map(([l, v]) => (
                <div key={l as string} className="rounded-[12px] bg-[var(--bg-soft)] px-3 py-2.5">
                  <span className="block text-[11px] text-[var(--text-muted)]">{l}</span>{v}
                </div>
              ))}
              <div className="col-span-2 rounded-[12px] bg-[var(--bg-soft)] px-3 py-2.5">
                <span className="block text-[11px] text-[var(--text-muted)]">{t("m.lv.empNote")}</span>
                <b className="font-medium">{leave.reason || "—"}</b>
              </div>
            </div>

            {clash.length > 0 && (
              <div className="flex gap-2.5 rounded-[14px] bg-[var(--warning-soft)] px-3.5 py-3 text-[12.5px] text-[var(--warning-strong)]">
                <AlertTriangle className="mt-px h-4 w-4 flex-shrink-0" aria-hidden />
                <span>{t("m.lv.clash", { dept: leave.employee?.department?.name ?? "", names: clash.map((l) => l.employee?.fullName).join(", ") })}</span>
              </div>
            )}

            {pend && (
              <label className="flex flex-col gap-1.5">
                <span className="text-[12.5px] font-semibold">{t("m.lv.noteLabel")} <span className="font-normal text-[var(--text-muted)]">{t("m.lv.noteHint")}</span></span>
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder={t("m.lv.notePh")} className="input-field resize-none" />
              </label>
            )}

            {pend ? (
              <p className="flex items-start gap-1.5 text-[12.5px] leading-relaxed text-[var(--text-muted)]">
                <Info className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" aria-hidden />
                <span>{t("m.lv.approveInfo", { days: tn("unit.days", daysOf(leave)), type: lt.label })}</span>
              </p>
            ) : leave.reviewNote ? (
              <p className="flex items-start gap-1.5 text-[12.5px] leading-relaxed text-[var(--text-muted)]">
                <MessageSquare className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" aria-hidden />
                <span>{t("m.lv.reviewNote", { note: leave.reviewNote })}</span>
              </p>
            ) : null}
          </div>

          {pend && (
            <div className="flex justify-end gap-2 border-t border-[var(--border)] px-5 py-3.5">
              <Button variant="warning" onClick={() => mutation.mutate("REJECTED")} disabled={mutation.isPending}>
                <X className="h-4 w-4" /> {t("m.lv.reject")}
              </Button>
              <Button onClick={() => mutation.mutate("APPROVED")} loading={mutation.isPending && mutation.variables === "APPROVED"} disabled={mutation.isPending}>
                <CheckCircle2 className="h-4 w-4" /> {t("m.lv.approve")}
              </Button>
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

// ─── SAHIFA ────────────────────────────────────────────────────────────────────

export default function LeavesPage() {
  useT();
  const searchParams = useSearchParams();
  const highlightId = searchParams.get("highlight");
  const { user, selectedHospital } = useAuthStore();
  const qc = useQueryClient();
  const targetHospitalId = isSuperLike(user?.role) ? selectedHospital?.id : undefined;

  const [tab, setTab] = useState<string>("PENDING");
  const [query, setQuery] = useState("");
  const q = useDeferredValue(query);
  const [review, setReview] = useState<any | null>(null);
  const [revoke, setRevoke] = useState<any | null>(null);

  // KPI, kalendar va tab sonlari uchun barcha so'rovlar bir marta olinadi
  // shortcut: oxirgi 500 ta so'rov — ko'proq bo'lsa, backend sahifalash/statistika endpointi kerak
  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["leaves", "ALL", targetHospitalId],
    queryFn: () => leaveApi.list({ status: "ALL", limit: 500, targetHospitalId }),
  });
  const all: any[] = useMemo(() => data?.records ?? [], [data]);

  const revokeMutation = useMutation({
    mutationFn: (id: string) => leaveApi.revoke(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["leaves"] });
      setRevoke(null);
      toast.success(t("m.lv.revoked"));
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? t("m.lv.revokeFail")),
  });

  // Bildirishnomadan kelinsa (?highlight=id) — o'sha so'rov ko'rinadigan tab
  useEffect(() => {
    if (!highlightId || !all.length) return;
    const l = all.find((x) => x.id === highlightId);
    if (l) setTab(l.status);
  }, [highlightId, all]);

  const today = dayjs().startOf("day");
  const count = (s: string) => (s === "ALL" ? all.length : all.filter((l) => l.status === s).length);
  const kpi = [
    { l: t("status.pending"), v: count("PENDING"), Icon: Hourglass, tone: "bg-[var(--warning-soft)] text-[var(--warning-strong)]" },
    { l: t("m.lv.onLeaveNow"), v: all.filter((l) => l.status === "APPROVED" && !day0(l.startDate).isAfter(today) && !day0(l.endDate).isBefore(today)).length, Icon: Palmtree, tone: "bg-[var(--brand-soft)] text-[var(--brand-strong)]" },
    { l: t("m.lv.approved"), v: count("APPROVED"), Icon: CheckCircle2, tone: "bg-[var(--success-soft)] text-[var(--success-strong)]" },
    { l: t("m.lv.monthDays"), v: all.filter((l) => ["APPROVED", "COMPLETED"].includes(l.status) && day0(l.startDate).month() === today.month() && day0(l.startDate).year() === today.year()).reduce((a, l) => a + daysOf(l), 0), Icon: CalendarDays, tone: "bg-[var(--bg-soft)] text-[var(--text-muted)]" },
  ];

  const list = useMemo(() => all
    .filter((l) => (tab === "ALL" || l.status === tab) && (!q.trim() || matchesSearch(q, [l.employee?.fullName, l.employee?.department?.name])))
    .sort((a, b) => dayjs(a.startDate).diff(dayjs(b.startDate))), [all, tab, q]);

  return (
    <div className="min-h-screen">
      <Topbar
        title={t("m.nav.leaves")}
        subtitle={count("PENDING") > 0 ? t("m.lv.subPending", { n: count("PENDING") }) : t("m.lv.sub")}
      />
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 p-4 lg:p-6">
        {isError ? (
          <StatePanel kind="error" title={t("m.lv.loadFail")} description={t("m.retrySub")} actionLabel={t("common.retry")} onAction={() => void refetch()} actionLoading={isFetching} />
        ) : (
          <>
            <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              {kpi.map(({ l, v, Icon, tone }) => (
                <div key={l} className="card flex items-center gap-2.5 p-3.5">
                  <span className={cn("grid h-9 w-9 flex-shrink-0 place-items-center rounded-[11px]", tone)}><Icon className="h-[18px] w-[18px]" aria-hidden /></span>
                  <div className="min-w-0">
                    <span className="block truncate text-[12.5px] text-[var(--text-muted)]">{l}</span>
                    <b className={cn("text-xl font-semibold leading-tight tabular-nums", isLoading && "animate-pulse opacity-50")}>{isLoading ? "—" : v}</b>
                  </div>
                </div>
              ))}
            </section>

            <LeaveGantt leaves={all} onOpen={setReview} />

            <section className="card flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-3">
              <div className="flex gap-1 overflow-x-auto rounded-[12px] bg-[var(--bg-soft)] p-1" role="tablist" aria-label={t("m.att.status")}>
                {TABS.map(([v, l]) => (
                  <button
                    key={v}
                    type="button"
                    role="tab"
                    aria-selected={tab === v}
                    onClick={() => setTab(v)}
                    className={cn("flex flex-shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[9px] px-3 py-[7px] text-[12.5px] font-semibold transition-colors",
                      tab === v ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-card" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]")}
                  >
                    {t(l)}
                    <em className="rounded-full bg-[var(--bg-soft)] px-1.5 text-[11px] not-italic tabular-nums text-[var(--text-muted)]">{count(v)}</em>
                  </button>
                ))}
              </div>
              <div className="relative min-w-[220px] flex-1 sm:flex-none">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("m.lv.searchPh")} aria-label={t("m.lv.searchA11y")} className="input-field !pl-10 sm:!w-64" />
              </div>
            </section>

            <section className="card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead>
                    <tr className="bg-[var(--bg-soft)] text-[11.5px] font-semibold text-[var(--text-muted)]">
                      <th className="px-[22px] py-[11px]">{t("m.th.employee")}</th>
                      <th className="px-[22px] py-[11px]">{t("m.lv.type")}</th>
                      <th className="px-[22px] py-[11px]">{t("m.lv.term")}</th>
                      <th className="px-[22px] py-[11px]">{t("m.att.status")}</th>
                      <th className="px-[22px] py-[11px] text-right">{t("m.lv.action")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isLoading && [...Array(5)].map((_, i) => (
                      <tr key={i} className="border-t border-[var(--border)]">
                        {[...Array(5)].map((__, j) => <td key={j} className="px-[22px] py-3.5"><div className="h-4 animate-pulse rounded bg-[var(--bg-soft)]" /></td>)}
                      </tr>
                    ))}
                    {!isLoading && list.map((l) => (
                      <LeaveRow key={l.id} leave={l} highlighted={l.id === highlightId} onReview={setReview} onRevoke={setRevoke} />
                    ))}
                    {!isLoading && list.length === 0 && (
                      <tr><td colSpan={5}>
                        <div className="flex flex-col items-center gap-2 px-5 py-14 text-center text-[var(--text-muted)]">
                          <Inbox className="h-8 w-8 opacity-60" aria-hidden />
                          {t("m.lv.empty")}
                        </div>
                      </td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>

      {review && <ReviewModal leave={review} all={all} onClose={() => setReview(null)} />}
      <ConfirmDialog
        open={!!revoke}
        onClose={() => setRevoke(null)}
        onConfirm={() => revoke && revokeMutation.mutate(revoke.id)}
        title={t("m.lv.revokeQ")}
        description={revoke ? t("m.lv.revokeBody", { name: revoke.employee?.fullName ?? "", type: typeOf(revoke.type).label, from: fmtD(revoke.startDate), to: fmtD(revoke.endDate) }) : ""}
        confirmLabel={t("m.lv.revoke")}
        tone="warning"
        loading={revokeMutation.isPending}
      />
    </div>
  );
}

function LeaveRow({ leave, highlighted, onReview, onRevoke }: { leave: any; highlighted: boolean; onReview: (l: any) => void; onRevoke: (l: any) => void }) {
  useT();
  const lt = typeOf(leave.type);
  const st = STATUS[leave.status] ?? STATUS.PENDING;
  const ref = useRef<HTMLTableRowElement>(null);
  const [glow, setGlow] = useState(highlighted);
  useEffect(() => {
    if (!highlighted || !ref.current) return;
    ref.current.scrollIntoView({ behavior: "smooth", block: "center" });
    setGlow(true);
    const tm = setTimeout(() => setGlow(false), 3000);
    return () => clearTimeout(tm);
  }, [highlighted]);
  const ago = dayjs().startOf("day").diff(day0(leave.createdAt), "day");
  const TIcon = lt.icon;

  return (
    <tr ref={ref} className={cn("border-t border-[var(--border)] transition-colors duration-500 hover:bg-[var(--bg-soft)]", glow && "bg-[var(--brand-soft)]")}>
      <td className="px-[22px] py-3">
        <div className="flex items-center gap-2.5">
          <Avatar emp={leave.employee} />
          <div className="min-w-0">
            {leave.employee?.id ? (
              <Link href={`/dashboard/employees/${leave.employee.id}`} className="font-semibold hover:text-[var(--brand-strong)]">{leave.employee?.fullName}</Link>
            ) : <span className="font-semibold">{leave.employee?.fullName}</span>}
            <div className="text-[12.5px] text-[var(--text-muted)]">{leave.employee?.department?.name || t("m.lv.noDeptShort")}</div>
          </div>
        </div>
      </td>
      <td className="px-[22px] py-3">
        <span className="inline-flex items-center gap-[5px] rounded-[9px] px-[9px] py-1 text-xs font-semibold" style={{ background: `color-mix(in srgb, ${lt.color} 15%, transparent)`, color: lt.color }}>
          <TIcon className="h-[13px] w-[13px]" aria-hidden />{lt.label}
        </span>
      </td>
      <td className="whitespace-nowrap px-[22px] py-3">
        <b className="font-semibold tabular-nums">{fmtD(leave.startDate)} — {fmtD(leave.endDate)}</b>
        <div className="text-[12.5px] text-[var(--text-muted)]">{tn("unit.days", daysOf(leave))} · {ago <= 0 ? t("m.lv.sentToday") : t("m.lv.sentAgo", { n: ago })}</div>
      </td>
      <td className="px-[22px] py-3">
        <span className={cn("whitespace-nowrap rounded-full px-[9px] py-[3px] text-[11.5px] font-semibold", st.cls)}>{st.label}</span>
      </td>
      <td className="px-[22px] py-3 text-right">
        {leave.status === "PENDING" ? (
          <Button size="sm" onClick={() => onReview(leave)}>{t("m.lv.review")}</Button>
        ) : leave.status === "APPROVED" ? (
          <span className="inline-flex gap-1.5">
            <Button size="sm" variant="ghost" onClick={() => onReview(leave)}>{t("m.details")}</Button>
            <Button size="sm" variant="secondary" onClick={() => onRevoke(leave)}><RotateCcw className="h-3.5 w-3.5" />{t("m.lv.revoke")}</Button>
          </span>
        ) : (
          <Button size="sm" variant="ghost" onClick={() => onReview(leave)}>{t("m.details")}</Button>
        )}
      </td>
    </tr>
  );
}
