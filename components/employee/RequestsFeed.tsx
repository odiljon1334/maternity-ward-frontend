/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import Link from "next/link";
import dayjs from "dayjs";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeftRight, Clock3, MessageSquareQuote, Palmtree, Repeat, UserRoundCheck, X, type LucideIcon } from "lucide-react";
import { myRequestsApi } from "@/lib/api";
import { t, useT, type PlainKey } from "@/lib/i18n";
import { dayMonth } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import { useConfirmation } from "@/components/ui";
import { ECard } from "@/components/employee/ui";
import { useAuthStore } from "@/stores/auth";

// Mobil ilovadagi So'rovlar markazi (src/app/(app)/leaves.tsx) bilan bir xil mantiq:
// kechikish xabarlari + smena almashish (yoki POST_COVERAGE'da grafik o'zgarishlari)
const TONE = {
  amber: "bg-[var(--warning-soft)] text-[var(--warning-strong)]",
  teal: "bg-[var(--success-soft)] text-[var(--success-strong)]",
  rose: "bg-[var(--danger-soft)] text-[var(--danger-strong)]",
  indigo: "bg-[var(--accent-soft)] text-[var(--accent-strong)]",
  neutral: "bg-[var(--bg-soft)] text-[var(--text-muted)]",
} as const;
type Tone = keyof typeof TONE;
const REQ: Record<string, [PlainKey, Tone]> = {
  PENDING: ["status.pending", "amber"], APPROVED: ["status.approved", "teal"], COMPLETED: ["status.completed", "neutral"],
  REJECTED: ["status.rejected", "rose"], CANCELLED: ["status.cancelled", "neutral"],
};
const SWAP: Record<string, [PlainKey, Tone]> = {
  REQUESTED: ["status.waitingColleague", "amber"], ACCEPTED: ["status.waitingManager", "indigo"], DECLINED: ["status.colleagueDeclined", "rose"],
  APPROVED: ["status.approved", "teal"], REJECTED: ["status.rejected", "rose"], CANCELLED: ["status.cancelled", "neutral"],
};
const REASON: Record<string, [PlainKey, string]> = {
  TRAFFIC: ["reason.traffic", "🚦"], TRANSPORT: ["reason.transport", "🚕"], FAMILY: ["reason.family", "🏠"], HEALTH: ["reason.health", "🩺"], OTHER: ["reason.other", "📝"],
};
// workDate/requesterDate — @db.Date (UTC yarim tun): sana qismi o'zi kun
const dl = (s: string) => dayMonth(dayjs(String(s).slice(0, 10)));
const firstName = (full: string) => full.split(/\s+/)[1] ?? full;
const short = (full: string) => full.split(" ").slice(0, 2).join(" ");

type Item = { key: string; at: string; open: boolean; awaiting: boolean; card: CardProps };
type CardProps = {
  icon: LucideIcon; tone: Tone; title: string; sub: string; note?: string | null; reviewNote?: string | null;
  pill: [string, Tone]; onCancel?: () => void; onRespond?: (accept: boolean) => void; busy?: boolean;
};

function Card({ icon: I, tone, title, sub, note, reviewNote, pill, onCancel, onRespond, busy, awaiting }: CardProps & { awaiting: boolean }) {
  useT();
  return (
    <ECard className={cn("flex flex-col gap-2.5", awaiting && "border-[var(--warning)]")}>
      <div className="flex items-start gap-3">
        <span className={cn("grid h-[42px] w-[42px] flex-none place-items-center rounded-[14px]", TONE[tone])}><I className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <b className="block font-semibold leading-snug">{title}</b><small className="block text-[12.5px] text-[var(--text-muted)]">{sub}</small>
          <span className={cn("mt-1.5 inline-block rounded-full px-[9px] py-1 text-[11.5px] font-semibold", TONE[pill[1]])}>{pill[0]}</span>
        </div>
      </div>
      {note && <p className="text-[13px] leading-normal"><span className="text-[var(--text-muted)]">{t("w.lv.noteLabel")}</span> {note}</p>}
      {reviewNote && (
        <div className="flex gap-2.5 rounded-[14px] bg-[var(--bg-soft)] px-3 py-2.5 text-[13px] leading-snug">
          <MessageSquareQuote className="mt-0.5 h-4 w-4 flex-none text-[var(--text-muted)]" /><div><b className="block text-[11.5px] font-semibold text-[var(--text-muted)]">{t("w.lv.managerNote")}</b>{reviewNote}</div>
        </div>
      )}
      {onRespond && (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={busy} onClick={() => onRespond(true)} className="h-10 rounded-[12px] bg-[var(--success)] text-[13.5px] font-semibold text-white disabled:opacity-60">{t("requests.accept")}</button>
          <button type="button" disabled={busy} onClick={() => onRespond(false)} className="h-10 rounded-[12px] border border-[var(--border)] text-[13.5px] font-semibold disabled:opacity-60">{t("requests.decline")}</button>
        </div>
      )}
      {onCancel && (
        <div className="flex justify-end">
          <button type="button" disabled={busy} onClick={onCancel} className="flex items-center gap-[5px] rounded-[10px] px-2 py-1.5 text-[12.5px] font-semibold text-[var(--danger-strong)] hover:bg-[var(--danger-soft)]"><X className="h-3.5 w-3.5" />{t("common.cancel")}</button>
        </div>
      )}
    </ECard>
  );
}

function Tile({ icon: I, tone, title, sub, onClick, href }: { icon: LucideIcon; tone: Tone; title: string; sub: string; onClick?: () => void; href?: string }) {
  const body = (<><span className={cn("grid h-10 w-10 place-items-center rounded-[13px]", TONE[tone])}><I className="h-5 w-5" /></span>
    <span><b className="block text-[13.5px] font-semibold leading-tight">{title}</b><small className="block text-[11.5px] leading-tight text-[var(--text-muted)]">{sub}</small></span></>);
  const cls = "flex min-h-[112px] flex-col gap-2.5 rounded-[20px] border border-[var(--border)] bg-[var(--bg-card)] p-3 text-left transition-colors hover:bg-[var(--bg-soft)] active:scale-[.98]";
  return href ? <Link href={href} className={cls}>{body}</Link> : <button type="button" onClick={onClick} className={cls}>{body}</button>;
}

export function RequestsActions({ onLate, onLeave }: { onLate: () => void; onLeave: () => void }) {
  useT();
  return (
    <div className="oc-row grid grid-cols-3 gap-2" style={{ animationDelay: "40ms" }}>
      <Tile icon={Clock3} tone="amber" title={t("requests.newLate")} sub={t("requests.newLateSub")} onClick={onLate} />
      <Tile icon={Palmtree} tone="teal" title={t("requests.newLeave")} sub={t("requests.newLeaveSub")} onClick={onLeave} />
      <Tile icon={Repeat} tone="indigo" title={t("requests.newSwap")} sub={t("requests.newSwapSub")} href="/dashboard/my-swaps/new" />
    </div>
  );
}

/** Kechikish xabarlari va smena almashish so'rovlari — ta'til ro'yxatidan yuqorida */
export function RequestsFeed() {
  useT();
  const qc = useQueryClient();
  const { confirm } = useConfirmation();
  const me = useAuthStore((s) => s.user?.id);
  // Eski backend'da endpoint bo'lmasa — oddiy rejim (mobil ilovadagidek)
  const cfg = useQuery({ queryKey: ["my-requests", "config"], queryFn: () => myRequestsApi.planningConfig().catch((e: any) => { if (e?.response?.status === 404) return { postCoverageEnabled: false }; throw e; }) });
  const post = cfg.data?.postCoverageEnabled === true;
  const notices = useQuery({ queryKey: ["my-requests", "notices"], queryFn: myRequestsApi.notices });
  const swaps = useQuery({ queryKey: ["my-requests", "swaps"], queryFn: myRequestsApi.swaps, enabled: cfg.isSuccess && !post, retry: false });
  const changes = useQuery({ queryKey: ["my-requests", "changes"], queryFn: myRequestsApi.planningChanges, enabled: cfg.isSuccess && post });

  const done = () => qc.invalidateQueries({ queryKey: ["my-requests"] });
  const fail = (e: any) => toast.error(e?.response?.data?.message ?? t("common.failed"));
  const act = useMutation({ mutationFn: (fn: () => Promise<unknown>) => fn(), onSettled: done, onError: fail });
  const cancel = (fn: () => Promise<unknown>) => void confirm({ title: t("requests.cancelTitle"), description: t("requests.cancelBody"), confirmLabel: t("common.cancel"), cancelLabel: t("common.no"), tone: "danger" })
    .then((ok) => ok && act.mutate(fn));
  const busy = act.isPending;

  const items: Item[] = [
    ...((notices.data as any[]) ?? []).map((n): Item => ({
      key: `n-${n.id}`, at: n.createdAt, open: n.status === "PENDING", awaiting: false,
      card: {
        icon: Clock3, tone: "amber", title: t("requests.lateTitle", { n: n.delayMinutes }),
        sub: t("requests.lateSub", { date: dl(n.workDate), emoji: REASON[n.reason]?.[1] ?? "", reason: REASON[n.reason] ? t(REASON[n.reason][0]) : n.reason }),
        note: n.comment, reviewNote: n.reviewNote,
        pill: n.status === "APPROVED" ? [t("requests.excused"), "teal"] : [t(REQ[n.status]?.[0] ?? "status.pending"), REQ[n.status]?.[1] ?? "amber"],
        onCancel: n.status === "PENDING" ? () => cancel(() => myRequestsApi.cancelNotice(n.id)) : undefined,
      },
    })),
    ...(["outgoing", "incoming"] as const).flatMap((dir) => (((swaps.data as any)?.[dir] as any[]) ?? []).map((s): Item => {
      const inc = dir === "incoming", other = inc ? s.requester : s.target, cover = s.type === "COVER";
      const awaiting = inc && s.status === "REQUESTED";
      const shift = s.requesterShift ? ` (${s.requesterShift.startTime}–${s.requesterShift.endTime})` : "";
      const sub = cover
        ? inc ? t("swap.coverIn", { date: dl(s.requesterDate), name: firstName(s.requester.fullName) }) + shift : t("swap.coverOut", { date: dl(s.requesterDate), name: firstName(s.target.fullName) })
        : s.targetDate && s.targetDate !== s.requesterDate
          ? inc ? t("swap.swapIn", { date: dl(s.requesterDate), name: firstName(s.requester.fullName), otherDate: dl(s.targetDate) })
            : t("swap.swapIn", { date: dl(s.targetDate), name: firstName(s.target.fullName), otherDate: dl(s.requesterDate) })
          : t("swap.swapBoth", { date: dl(s.requesterDate) });
      return {
        key: `s-${s.id}-${dir}`, at: s.createdAt, open: s.status === "REQUESTED" || s.status === "ACCEPTED", awaiting,
        card: {
          icon: cover ? UserRoundCheck : ArrowLeftRight, tone: "indigo", title: t("swap.withPerson", { kind: t(cover ? "swap.kindCover" : "swap.kindSwap"), name: short(other.fullName) }), sub,
          note: s.reason, reviewNote: s.reviewNote, busy,
          pill: awaiting ? [t("requests.waitingYou"), "amber"] : [t(SWAP[s.status]?.[0] ?? "status.pending"), SWAP[s.status]?.[1] ?? "amber"],
          onRespond: awaiting ? (accept) => act.mutate(() => myRequestsApi.respondSwap(s.id, accept)) : undefined,
          onCancel: !inc && (s.status === "REQUESTED" || s.status === "ACCEPTED") ? () => cancel(() => myRequestsApi.cancelSwap(s.id)) : undefined,
        },
      };
    })),
    ...((changes.data as any[]) ?? []).map((c): Item => {
      const sub = c.type === "SUBSTITUTION", outgoing = c.requestedBy?.id === me, open = c.status === "REQUESTED" || c.status === "ACCEPTED";
      const other = sub ? c.replacementEmployee : c.counterpartEntry?.employee;
      const kind = t(sub ? "swap.kindCover" : c.type === "SWAP" ? "swap.kindSwap" : "swap.kindAbsence");
      const p = dl(c.primaryEntry.workDate), q = c.counterpartEntry ? dl(c.counterpartEntry.workDate) : null;
      return {
        key: `c-${c.id}`, at: c.createdAt, open, awaiting: !!c.canAccept,
        card: {
          icon: sub ? UserRoundCheck : ArrowLeftRight, tone: "indigo", title: other ? t("swap.withPerson", { kind, name: short(other.fullName) }) : kind,
          sub: sub ? outgoing ? t("swap.coverOut", { date: p, name: firstName(other?.fullName ?? "") }) : t("swap.coverIn", { date: p, name: firstName(c.primaryEntry.employee.fullName) }) : q ? t("swap.changeBetween", { from: p, to: q }) : p,
          note: c.reason, reviewNote: c.decisionNote, busy,
          pill: c.canAccept ? [t("requests.waitingYou"), "amber"] : [t(SWAP[c.status]?.[0] ?? "status.pending"), SWAP[c.status]?.[1] ?? "amber"],
          onRespond: c.canAccept ? (accept) => act.mutate(() => myRequestsApi.respondPlanningChange(c.id, accept)) : undefined,
          onCancel: outgoing && open ? () => cancel(() => myRequestsApi.cancelPlanningChange(c.id)) : undefined,
        },
      };
    }),
  ].sort((a, b) => b.at.localeCompare(a.at));

  if (!items.length) return null;
  const groups: [string, Item[]][] = [
    [t("requests.needsYou", { n: items.filter((i) => i.awaiting).length }), items.filter((i) => i.awaiting)],
    [t("requests.inReview", { n: items.filter((i) => i.open && !i.awaiting).length }), items.filter((i) => i.open && !i.awaiting)],
    [t("common.history"), items.filter((i) => !i.open && !i.awaiting)],
  ];
  return (
    <div className="flex flex-col gap-2.5" aria-live="polite">
      {groups.filter(([, l]) => l.length).map(([title, list]) => (
        <section key={title} className="flex flex-col gap-2.5">
          <h2 className="px-1 text-[13px] font-semibold text-[var(--text-muted)]">{title}</h2>
          {list.map((i) => <Card key={i.key} {...i.card} awaiting={i.awaiting} />)}
        </section>
      ))}
    </div>
  );
}
