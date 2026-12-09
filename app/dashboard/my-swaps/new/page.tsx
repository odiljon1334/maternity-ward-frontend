/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import dayjs from "dayjs";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeftRight, Check, Loader2, Send, UserRoundCheck } from "lucide-react";
import { myRequestsApi, schedulesApi } from "@/lib/api";
import { t, useT } from "@/lib/i18n";
import { dateWeekday, monthIn, weekdayShort } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import { EmployeeScreen } from "@/components/employee/EmployeeScreen";
import { ECard } from "@/components/employee/ui";

// Mobil ilovadagi src/app/(app)/swap-new.tsx bilan bir xil: oddiy rejim (shift-swaps)
// yoki POST_COVERAGE muassasalarda tasdiqlangan grafik o'zgarishi (schedule-planning)
type Mode = "SWAP" | "COVER";
const k10 = (s: string) => String(s).slice(0, 10); // @db.Date — sana qismi o'zi kun
const dayLong = (k: string) => dateWeekday(dayjs(k));
const shiftLine = (s: any) => (s ? t("fmt.timeRangeTight", { from: s.startTime, to: s.endTime }) : "");
const errText = (e: any) => e?.response?.data?.message || t("common.sendFailed");
const SEL = "border-2 border-[var(--brand)] bg-[var(--accent-soft)]";
const IDLE = "border border-[var(--border)] bg-[var(--bg-card)]";

function Step({ n, title, dim, children }: { n: number; title: string; dim?: boolean; children: ReactNode }) {
  return (
    <fieldset disabled={dim} className={cn("flex min-w-0 flex-col gap-2.5", dim && "opacity-45")}>
      <h2 className="flex items-center gap-2 text-[14.5px] font-bold">
        <span className="grid h-[22px] w-[22px] place-items-center rounded-full bg-[var(--brand)] text-[12px] text-white">{n}</span>{title}
      </h2>
      {children}
    </fieldset>
  );
}

const Muted = ({ children, err }: { children: ReactNode; err?: boolean }) => (
  <p className={cn("text-[13.5px]", err ? "text-[var(--danger-strong)]" : "text-[var(--text-muted)]")}>{children}</p>
);
const Spin = () => <Loader2 className="mx-auto h-5 w-5 animate-spin text-[var(--brand)]" />;

function Days({ days, value, onPick }: { days: { key: string; date: string; shift: any }[]; value: string | null; onPick: (k: string) => void }) {
  return (
    <div role="radiogroup" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {days.map((d) => {
        const on = d.key === value, x = dayjs(d.date);
        return (
          <button key={d.key} type="button" role="radio" aria-checked={on} onClick={() => onPick(d.key)}
            className={cn("flex w-[84px] flex-none flex-col items-center gap-0.5 rounded-[16px] py-2.5", on ? SEL : IDLE)}>
            <span className={cn("text-[11.5px] font-bold", on ? "text-[var(--accent-strong)]" : "text-[var(--text-muted)]")}>{weekdayShort(x.day())}</span>
            <b className={cn("text-[22px] leading-[26px]", on && "text-[var(--accent-strong)]")}>{x.date()}</b>
            <span className="text-[11.5px] text-[var(--text-muted)]">{monthIn(x.month() + 1).slice(0, 3)}</span>
            <span className="text-[11px] font-bold tabular-nums text-[var(--text-muted)]">{shiftLine(d.shift)}</span>
          </button>
        );
      })}
    </div>
  );
}

function Person({ name, sub, selected, onPick }: { name: string; sub?: string | null; selected: boolean; onPick: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={selected} onClick={onPick} className={cn("flex items-center gap-3 rounded-[16px] p-3 text-left", selected ? SEL : IDLE)}>
      <span className="grid h-10 w-10 flex-none place-items-center rounded-[13px] bg-[var(--bg-soft)] text-[14px] font-bold">
        {name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-[14.5px] font-semibold">{name}</b>
        {sub && <small className="block truncate text-[12px] text-[var(--text-muted)]">{sub}</small>}
      </span>
      {selected && <Check className="h-5 w-5 text-[var(--accent-strong)]" strokeWidth={3} />}
    </button>
  );
}

export default function SwapNewPage() {
  useT();
  const router = useRouter();
  const qc = useQueryClient();
  const cfg = useQuery({ queryKey: ["my-requests", "config"], queryFn: () => myRequestsApi.planningConfig().catch((e: any) => { if (e?.response?.status === 404) return { postCoverageEnabled: false }; throw e; }) });
  const post = cfg.data?.postCoverageEnabled === true;

  const [day, setDay] = useState<string | null>(null); // oddiy: sana, post: entryId
  const [mode, setMode] = useState<Mode>("SWAP");
  const [target, setTarget] = useState<string | null>(null);
  const [targetDate, setTargetDate] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  const legacyDays = useQuery({ queryKey: ["my-requests", "swap-days"], queryFn: myRequestsApi.swapDays, enabled: cfg.isSuccess && !post });
  const postDays = useQuery({
    queryKey: ["my-requests", "planning-days"], enabled: cfg.isSuccess && post,
    queryFn: async () => {
      const now = dayjs(), from = now.format("YYYY-MM-DD"), to = now.add(31, "day").format("YYYY-MM-DD");
      const rows = (await Promise.all([0, 1, 2].map((i) => { const m = now.add(i, "month"); return schedulesApi.my({ month: m.month() + 1, year: m.year() }); }))).flat() as any[];
      return rows.filter((r) => r.status === "WORKING" && r.sourceEntryId).map((r) => ({ date: k10(r.date), shift: r.shift ?? null, key: r.sourceEntryId as string }))
        .filter((r) => r.date >= from && r.date <= to).sort((a, b) => a.date.localeCompare(b.date));
    },
  });
  const daysQ = post ? postDays : legacyDays;
  const days: { key: string; date: string; shift: any }[] | undefined = post ? postDays.data : legacyDays.data?.map((d: any) => ({ key: d.date, date: d.date, shift: d.shift }));
  const cands = useQuery<any>({ queryKey: ["my-requests", "swap-cands", day], queryFn: () => myRequestsApi.swapCandidates(day!), enabled: !post && !!day });
  const opts = useQuery<any>({ queryKey: ["my-requests", "planning-opts", day], queryFn: () => myRequestsApi.planningOptions(day!), enabled: post && !!day });
  const cq = post ? opts : cands;

  const pickDay = (k: string) => { setDay(k); setTarget(null); setTargetDate(null); };
  const selDay = days?.find((d) => d.key === day);

  // Nomzodlar ro'yxati — ikkala rejim bitta ko'rinishga keltiriladi
  const cover: any[] = (post ? opts.data?.replacementEmployees : cands.data?.cover) ?? [];
  const targetName: string = (mode === "COVER"
    ? cover.find((x) => x.id === target)?.fullName
    : post ? opts.data?.counterpartEntries?.find((x: any) => x.id === target)?.employee.fullName
      : cands.data?.swap?.find((x: any) => x.employee.id === target)?.employee.fullName) ?? "";
  const ready = !!day && !!target && (post ? reason.trim().length >= 3 : mode === "COVER" || !!targetDate);

  const create = useMutation({
    mutationFn: () => post
      ? myRequestsApi.createPlanningChange({ type: mode === "COVER" ? "SUBSTITUTION" : "SWAP", primaryEntryId: day!, absenceEntryType: "DAY_OFF", reason: reason.trim(),
          ...(mode === "SWAP" ? { counterpartEntryId: target! } : { replacementEmployeeId: target! }) })
      : myRequestsApi.createSwap({ type: mode, requesterDate: day!, targetId: target!, targetDate: mode === "SWAP" ? targetDate ?? undefined : undefined, reason: reason.trim() || undefined }),
    onSuccess: () => {
      toast.success(t("swap.sent"), { description: t("swap.sentBody", { name: targetName.split(" ")[1] ?? targetName }) });
      qc.invalidateQueries({ queryKey: ["my-requests"] });
      router.push("/dashboard/my-leaves");
    },
    onError: (e: any) => toast.error(errText(e)),
  });

  const summary = !ready || !selDay ? null
    : mode === "COVER" ? t(post ? "swap.coverShiftSummary" : "swap.coverSummary", { date: dayLong(selDay.date), name: targetName, shift: shiftLine(post ? selDay.shift : cands.data?.mine?.shift) })
      : post ? t("swap.postSwapSummary", { name: targetName })
        : targetDate === day ? t("swap.swapSummary", { date: dayLong(day!), name: targetName })
          : t("swap.swapDaysSummary", { myDate: dayLong(targetDate!), name: targetName, theirDate: dayLong(day!) });

  const screen = (body: ReactNode) => (
    <EmployeeScreen title={t("swap.title")} subtitle={cfg.isSuccess ? t(post ? "swap.subtitlePost" : "swap.subtitleDay") : undefined} backHref="/dashboard/my-leaves">{body}</EmployeeScreen>
  );
  if (cfg.isPending) return screen(<div className="pt-12"><Spin /></div>);
  if (cfg.isError) return screen(<Muted err>{errText(cfg.error)}</Muted>);

  return screen(
    <div className="flex flex-col gap-5 pt-1">
      <Step n={1} title={t(post ? "swap.whichShift" : "swap.whichDay")}>
        {daysQ.isError ? <Muted err>{errText(daysQ.error)}</Muted>
          : !days ? <Spin />
            : days.length === 0 ? <Muted>{t(post ? "swap.noPostDays" : "swap.noDays")}</Muted>
              : <Days days={days} value={day} onPick={pickDay} />}
      </Step>

      <Step n={2} title={t(post ? "swap.howShift" : "swap.howDay")} dim={!day}>
        <div role="radiogroup" className="flex gap-1.5 rounded-[16px] bg-[var(--bg-soft)] p-1">
          {([["SWAP", "swap.modeSwap", ArrowLeftRight], ["COVER", "swap.modeCover", UserRoundCheck]] as const).map(([v, label, Icon]) => (
            <button key={v} type="button" role="radio" aria-checked={mode === v} onClick={() => { setMode(v); setTarget(null); setTargetDate(null); }}
              className={cn("flex h-[42px] flex-1 items-center justify-center gap-1.5 rounded-[12px] text-[13px] font-bold", mode === v ? "bg-[var(--bg-card)] text-[var(--accent-strong)] shadow-sm" : "text-[var(--text-muted)]")}>
              <Icon className="h-4 w-4" />{t(label)}
            </button>
          ))}
        </div>
        <p className="text-[12.5px] leading-[18px] text-[var(--text-muted)]">
          {t(mode === "SWAP" ? (post ? "swap.explainSwapShift" : "swap.explainSwapDay") : (post ? "swap.explainCoverShift" : "swap.explainCoverDay"))}
        </p>
      </Step>

      <Step n={3} title={t(post ? (mode === "SWAP" ? "swap.pickColleagueShift" : "swap.pickSubstitute") : "swap.pickColleague")} dim={!day}>
        <div role="radiogroup" className="flex flex-col gap-2">
          {cq.isError ? <Muted err>{errText(cq.error)}</Muted>
            : day && !cq.data ? <Spin />
              : !day ? null
                : mode === "COVER" ? (cover.length
                  ? cover.map((p) => <Person key={p.id} name={p.fullName} sub={p.position?.name ?? t(post ? "swap.sameDepartment" : "swap.freeThatDay")} selected={target === p.id} onPick={() => setTarget(p.id)} />)
                  : <Muted>{t(post ? "swap.noSubstitute" : "swap.noFreeColleague")}</Muted>)
                  : post ? (opts.data?.counterpartEntries?.length
                    ? opts.data.counterpartEntries.map((e: any) => (
                      <Person key={e.id} name={e.employee.fullName} sub={t("shift.withDuration", { name: dayLong(k10(e.workDate)), duration: shiftLine(e.shift) })} selected={target === e.id} onPick={() => setTarget(e.id)} />))
                    : <Muted>{t("swap.noPostMatch")}</Muted>)
                    : cands.data?.swap?.length ? cands.data.swap.map((x: any) => (
                      <ECard key={x.employee.id} className={cn("flex flex-col gap-2.5 !p-3", target === x.employee.id && "border-2 border-[var(--brand)]")}>
                        <b className="text-[14.5px] font-semibold">{x.employee.fullName}</b>
                        <div className="flex flex-wrap gap-1.5">
                          {x.options.map((o: any) => {
                            const on = target === x.employee.id && targetDate === o.date, d = dayjs(o.date);
                            return (
                              <button key={o.date + (o.shift?.id ?? "")} type="button" role="radio" aria-checked={on} onClick={() => { setTarget(x.employee.id); setTargetDate(o.date); }}
                                className={cn("rounded-[10px] px-2.5 py-1.5 text-left", on ? SEL : "border border-[var(--border)] bg-[var(--bg-soft)]")}>
                                <span className={cn("block text-[12.5px] font-bold", on && "text-[var(--accent-strong)]")}>{t("swap.chipDate", { wd: weekdayShort(d.day()), d: d.date(), mon: monthIn(d.month() + 1).slice(0, 3) })}</span>
                                <span className="block text-[11px] tabular-nums text-[var(--text-muted)]">{shiftLine(o.shift)}</span>
                              </button>
                            );
                          })}
                        </div>
                      </ECard>
                    )) : <Muted>{t("swap.noMatchDay")}</Muted>}
        </div>
      </Step>

      {summary && (
        <div className="flex flex-col gap-1.5 rounded-[20px] bg-[var(--brand)] p-4 text-white">
          <small className="text-[12px] opacity-75">{t("swap.summary")}</small>
          <b className="text-[14.5px] font-semibold leading-[21px]">{summary}</b>
        </div>
      )}

      <div className="flex flex-col gap-2.5">
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} rows={2} aria-label={t(post ? "swap.reasonMin" : "common.reasonOptional")}
          placeholder={t(post ? "swap.reasonMin" : "common.reasonOptional")} className="input-field resize-none py-3 font-normal" />
        <button type="button" disabled={!ready || create.isPending} onClick={() => create.mutate()} className="btn-primary h-12 justify-center">
          {create.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}{t("swap.submit")}
        </button>
      </div>
    </div>,
  );
}
