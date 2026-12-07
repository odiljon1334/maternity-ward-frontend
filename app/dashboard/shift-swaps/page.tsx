/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @next/next/no-img-element */
"use client";

import { useMemo, useState, useDeferredValue } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { toast } from "sonner";
import {
  AlertTriangle, ArrowLeftRight, ArrowRight, Building2, Check, CheckCircle2, Clock, History, Hourglass,
  Inbox, Info, MessageCircleQuestion, Moon, Search, Sun, UserPlus, X, XCircle,
} from "lucide-react";
import { photoThumbUrl, swapApi } from "@/lib/api";
import { useAuthStore } from "@/stores/auth";
import { cn, getAvatarColor, getInitials, isSuperLike } from "@/lib/utils";
import { matchesSearch } from "@/lib/search";
import { Topbar } from "@/components/layout/Topbar";
import { Button, StatePanel } from "@/components/ui";
import dayjs from "dayjs";

// ─── Dizayn konstantalari (StaffPlusPRO Smena almashish) ───────────────────────

const HF = ["Ya", "Du", "Se", "Ch", "Pa", "Ju", "Sh"];
const dt = (key?: string | null) => {
  if (!key) return "—";
  const d = dayjs(key);
  return `${d.format("DD.MM")} · ${HF[d.day()]}`;
};

const STATUS: Record<string, { label: string; cls: string }> = {
  REQUESTED: { label: "Hamkasb javobi kutilmoqda", cls: "bg-[var(--bg-soft)] text-[var(--text-muted)]" },
  ACCEPTED:  { label: "Tasdiqlash kutilmoqda", cls: "bg-[var(--warning-soft)] text-[var(--warning-strong)]" },
  DECLINED:  { label: "Hamkasb rad etdi", cls: "bg-[var(--bg-soft)] text-[var(--text-muted)]" },
  APPROVED:  { label: "Tasdiqlandi", cls: "bg-[var(--success-soft)] text-[var(--success-strong)]" },
  REJECTED:  { label: "Rad etildi", cls: "bg-[var(--danger-soft)] text-[var(--danger-strong)]" },
  CANCELLED: { label: "Bekor qilindi", cls: "bg-[var(--bg-soft)] text-[var(--text-muted)]" },
};

const TYPE: Record<string, { label: string; icon: React.ElementType; cls: string }> = {
  SWAP:  { label: "O‘zaro almashish", icon: ArrowLeftRight, cls: "bg-[var(--shift-night-soft)] text-[var(--shift-night-strong)]" },
  COVER: { label: "O‘rniga chiqish", icon: UserPlus, cls: "bg-[var(--shift-day-soft)] text-[var(--shift-day-strong)]" },
};

const isNight = (s?: { startTime?: string } | null) => !!s?.startTime && Number(s.startTime.slice(0, 2)) >= 14;
const shiftTime = (s?: { startTime: string; endTime: string } | null) => (s ? `${s.startTime.slice(0, 5)}–${s.endTime.slice(0, 5)}` : "dam olish");

function Avatar({ p, size = 38 }: { p: any; size?: number }) {
  const name = p?.fullName ?? "?";
  const src = p?.photoUrl ? photoThumbUrl(p.photoUrl) : undefined;
  return src ? (
    <img src={src} alt={name} className="flex-shrink-0 rounded-full object-cover" style={{ width: size, height: size }} loading="lazy" />
  ) : (
    <span className={cn("grid flex-shrink-0 place-items-center rounded-full font-semibold text-white", getAvatarColor(name))} style={{ width: size, height: size, fontSize: size * 0.34 }}>
      {getInitials(name)}
    </span>
  );
}

function PersonBox({ p, label, date, shift }: { p: any; label: string; date?: string | null; shift?: any }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-[14px] bg-[var(--bg-soft)] p-2.5">
      <Avatar p={p} />
      <div className="min-w-0">
        <span className="block text-[10.5px] font-bold uppercase tracking-[.05em] text-[var(--text-muted)]">{label}</span>
        <b className="block truncate text-[13.5px] font-semibold">{p?.fullName}</b>
        <span className="block truncate text-[12.5px] text-[var(--text-muted)]">{date ? `${dt(date)} · ${shiftTime(shift)}` : p?.position || p?.department || "—"}</span>
      </div>
    </div>
  );
}

/** So'rov → Hamkasb → Rahbar bosqichlari */
function Steps({ status }: { status: string }) {
  const a = ["ACCEPTED", "APPROVED", "REJECTED"].includes(status) ? "dn" : status === "DECLINED" ? "no" : "cu";
  const b = status === "APPROVED" ? "dn" : status === "REJECTED" ? "no" : status === "ACCEPTED" ? "cu" : "";
  const dot = (s: string, n: string) => (
    <i className={cn("grid h-5 w-5 place-items-center rounded-full text-[10px] not-italic",
      s === "dn" ? "bg-[var(--success)] text-white" : s === "no" ? "bg-[var(--danger)] text-white" : s === "cu" ? "bg-[var(--warning)] text-white" : "bg-[var(--bg-soft)]")}>
      {s === "dn" ? "✓" : s === "no" ? "✕" : n}
    </i>
  );
  const step = "flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--text-muted)]";
  const line = (on: boolean) => <u className={cn("mx-1.5 h-0.5 min-w-4 flex-1 no-underline", on ? "bg-[var(--success)]" : "bg-[var(--border)]")} />;
  return (
    <div className="flex items-center" aria-label="Bosqichlar">
      <span className={step}>{dot("dn", "1")}So‘rov</span>{line(true)}
      <span className={step}>{dot(a, "2")}Hamkasb</span>{line(a === "dn")}
      <span className={step}>{dot(b, "3")}Rahbar</span>
    </div>
  );
}

function SwapCard({ s, index, canReview, onAct }: { s: any; index: number; canReview: boolean; onAct: (s: any, act: "ok" | "rej") => void }) {
  const ty = TYPE[s.type] ?? TYPE.SWAP;
  const st = STATUS[s.status] ?? STATUS.REQUESTED;
  const TyIcon = ty.icon;
  const swap = s.type !== "COVER";
  const ago = s.createdAt ? dayjs().diff(dayjs(s.createdAt), "hour") : null;
  const ShIcon = isNight(s.requesterShift) ? Moon : Sun;
  return (
    <article className="card oc-row flex flex-col gap-3.5 p-[18px]" style={{ animationDelay: `${index * 40}ms` }}>
      <div className="flex items-center justify-between gap-3">
        <span className={cn("inline-flex items-center gap-[5px] rounded-[9px] px-[9px] py-1 text-xs font-semibold", ty.cls)}><TyIcon className="h-[13px] w-[13px]" aria-hidden />{ty.label}</span>
        <span className={cn("whitespace-nowrap rounded-full px-[9px] py-[3px] text-[11.5px] font-semibold", st.cls)}>{st.label}</span>
      </div>

      <div className="grid grid-cols-1 items-center gap-2.5 sm:grid-cols-[minmax(0,1fr)_40px_minmax(0,1fr)]">
        <PersonBox p={s.requester} label="Asosiy smena" date={s.requesterDate} shift={s.requesterShift} />
        <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-[var(--brand-soft)] text-[var(--brand-strong)]">
          {swap ? <ArrowLeftRight className="h-[18px] w-[18px]" aria-hidden /> : <ArrowRight className="h-[18px] w-[18px]" aria-hidden />}
        </span>
        {swap
          ? <PersonBox p={s.target} label="Almashadi" date={s.targetDate ?? s.requesterDate} shift={s.targetShift} />
          : <PersonBox p={s.target} label="O‘rniga chiqadi" date={s.requesterDate} shift={s.requesterShift} />}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[var(--text-muted)]">
        {s.requester?.department && <span className="inline-flex items-center gap-[5px] rounded-[9px] bg-[var(--bg-soft)] px-[9px] py-1 font-medium text-[var(--text-primary)]"><Building2 className="h-[13px] w-[13px] text-[var(--text-muted)]" aria-hidden />{s.requester.department}</span>}
        {s.requesterShift && <span className="inline-flex items-center gap-[5px] rounded-[9px] bg-[var(--bg-soft)] px-[9px] py-1 font-medium text-[var(--text-primary)]"><ShIcon className="h-[13px] w-[13px] text-[var(--text-muted)]" aria-hidden />{s.requesterShift.name || shiftTime(s.requesterShift)}</span>}
        {ago != null && <span className="inline-flex items-center gap-[5px]"><Clock className="h-[13px] w-[13px]" aria-hidden />{ago < 1 ? "hozirgina" : ago < 24 ? `${ago} soat oldin` : `${Math.round(ago / 24)} kun oldin`}</span>}
      </div>

      {(s.reason || s.reviewNote) && (
        <div className="rounded-[12px] border border-dashed border-[var(--border-hover)] px-3 py-2.5 text-[13px] text-[var(--text-muted)]">
          {s.reason ? `“${s.reason}”` : null}
          {s.reviewNote ? <>{s.reason ? <br /> : null}<b className="text-[var(--danger-strong)]">{s.status === "REJECTED" ? "Rad sababi:" : "Rahbar izohi:"}</b> {s.reviewNote}</> : null}
        </div>
      )}

      <Steps status={s.status} />

      {canReview && s.status === "ACCEPTED" && (
        <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--border)] pt-3">
          <Button size="sm" variant="secondary" className="!text-[var(--danger-strong)]" onClick={() => onAct(s, "rej")}><X className="h-4 w-4" />Rad etish</Button>
          <Button size="sm" onClick={() => onAct(s, "ok")}><Check className="h-4 w-4" />Tasdiqlash</Button>
        </div>
      )}
    </article>
  );
}

function DecisionDialog({ s, act, onClose, targetHospitalId }: { s: any; act: "ok" | "rej"; onClose: () => void; targetHospitalId?: string }) {
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const ok = act === "ok";
  const swap = s.type !== "COVER";
  const mutation = useMutation({
    mutationFn: () => swapApi.review(s.id, { decision: ok ? "APPROVED" : "REJECTED", note: note.trim() || undefined }, targetHospitalId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["shift-swaps"] });
      toast.success(ok ? "So‘rov tasdiqlandi — grafik yangilandi" : "So‘rov rad etildi");
      onClose();
    },
    // Masalan 409: «So'rovdan keyin grafik o'zgargan…» — oynada ko'rsatiladi
    onError: (e: any) => setError(e?.response?.data?.message ?? "Xatolik yuz berdi"),
  });

  return (
    <DialogPrimitive.Root open onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ui-dialog-backdrop" />
        <DialogPrimitive.Content className="ui-dialog-panel !max-w-[480px] !p-0">
          <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
            <div className="min-w-0">
              <DialogPrimitive.Title className="text-[17px] font-semibold">{ok ? "So‘rovni tasdiqlash" : "So‘rovni rad etish"}</DialogPrimitive.Title>
              <DialogPrimitive.Description className="text-[12.5px] text-[var(--text-muted)]">
                {s.requester?.fullName}{swap ? " ⇄ " : " → "}{s.target?.fullName} · {dt(s.requesterDate)}
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close aria-label="Yopish" className="grid h-9 w-9 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]"><X className="h-4 w-4" /></DialogPrimitive.Close>
          </div>
          <div className="flex flex-col gap-3 px-5 py-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12.5px] font-semibold">
                {ok ? "Izoh" : "Rad etish sababi"} <span className="font-normal text-[var(--text-muted)]">{ok ? "(ixtiyoriy)" : "(ixtiyoriy — xodimlarga yuboriladi)"}</span>
              </span>
              <textarea autoFocus value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={3} placeholder="Xodimga yuboriladigan izoh..." className="input-field resize-none" />
            </label>
            {ok && (
              <p className="flex items-start gap-1.5 text-[12.5px] leading-relaxed text-[var(--text-muted)]">
                <Info className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" aria-hidden />
                <span>
                  {swap
                    ? `Grafik yangilanadi: ${s.requester?.fullName} ${dt(s.targetDate ?? s.requesterDate)} kuni, ${s.target?.fullName} ${dt(s.requesterDate)} kuni ishlaydi.`
                    : `Grafik yangilanadi: ${dt(s.requesterDate)} kuni ${s.target?.fullName} ishlaydi, ${s.requester?.fullName} dam oladi.`} Ikkalasiga xabar boradi.
                </span>
              </p>
            )}
            {error && (
              <div role="alert" className="flex gap-2 rounded-[12px] bg-[var(--danger-soft)] px-3 py-2.5 text-[13px] text-[var(--danger-strong)]">
                <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden /><span>{error}</span>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2 border-t border-[var(--border)] px-5 py-3.5">
            <Button variant="secondary" onClick={onClose}>Bekor qilish</Button>
            <Button variant={ok ? "primary" : "warning"} onClick={() => mutation.mutate()} loading={mutation.isPending}>
              {ok ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}{ok ? "Tasdiqlash" : "Rad etish"}
            </Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export default function ShiftSwapsPage() {
  const { user, selectedHospital } = useAuthStore();
  const targetHospitalId = isSuperLike(user?.role) ? selectedHospital?.id : undefined;
  const canReview = user?.role !== "DEPARTMENT_HEAD";
  const [tab, setTab] = useState<"ACCEPTED" | "ALL">("ACCEPTED");
  const [type, setType] = useState("");
  const [query, setQuery] = useState("");
  const q = useDeferredValue(query);
  const [dialog, setDialog] = useState<{ s: any; act: "ok" | "rej" } | null>(null);

  // Kutilayotganlar (muddatsiz) va so'nggi 30 kun — KPI uchun ikkalasi ham kerak
  const pendingQ = useQuery({
    queryKey: ["shift-swaps", "ACCEPTED", targetHospitalId],
    queryFn: () => swapApi.list({ status: "ACCEPTED", targetHospitalId }),
    refetchInterval: 60_000,
  });
  const recentQ = useQuery({
    queryKey: ["shift-swaps", "ALL", targetHospitalId],
    queryFn: () => swapApi.list({ targetHospitalId }),
    refetchInterval: 60_000,
  });
  const pending: any[] = useMemo(() => (Array.isArray(pendingQ.data) ? pendingQ.data : []), [pendingQ.data]);
  const recent: any[] = useMemo(() => (Array.isArray(recentQ.data) ? recentQ.data : []), [recentQ.data]);
  const active = tab === "ACCEPTED" ? pendingQ : recentQ;

  const c = (st: string) => recent.filter((s) => s.status === st).length;
  const kpi = [
    { l: "Tasdiqlash kutilmoqda", v: pending.length, Icon: Hourglass, tone: "bg-[var(--warning-soft)] text-[var(--warning-strong)]" },
    { l: "Hamkasb javobi", v: c("REQUESTED"), Icon: MessageCircleQuestion, tone: "bg-[var(--bg-soft)] text-[var(--text-muted)]" },
    { l: "Tasdiqlangan (30 kun)", v: c("APPROVED"), Icon: CheckCircle2, tone: "bg-[var(--success-soft)] text-[var(--success-strong)]" },
    { l: "Rad etilgan", v: c("REJECTED") + c("DECLINED"), Icon: XCircle, tone: "bg-[var(--danger-soft)] text-[var(--danger-strong)]" },
  ];

  const list = useMemo(() => (tab === "ACCEPTED" ? pending : recent)
    .filter((s) => (!type || s.type === type) && (!q.trim() || matchesSearch(q, [s.requester?.fullName, s.target?.fullName]))),
  [tab, pending, recent, type, q]);

  return (
    <div className="min-h-screen">
      <Topbar title="Smena almashish" subtitle="Xodimlar o‘rtasidagi smena o‘zgarishlarini tasdiqlash" />
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 p-4 lg:p-6">
        <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {kpi.map(({ l, v, Icon, tone }) => (
            <div key={l} className="card flex items-center gap-2.5 p-3.5">
              <span className={cn("grid h-9 w-9 flex-shrink-0 place-items-center rounded-[11px]", tone)}><Icon className="h-[18px] w-[18px]" aria-hidden /></span>
              <div className="min-w-0">
                <span className="block truncate text-[12.5px] text-[var(--text-muted)]">{l}</span>
                <b className="text-xl font-semibold leading-tight tabular-nums">{pendingQ.isLoading || recentQ.isLoading ? "—" : v}</b>
              </div>
            </div>
          ))}
        </section>

        <section className="card flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-3">
          <div className="flex gap-1 rounded-[12px] bg-[var(--bg-soft)] p-1" role="tablist" aria-label="So'rovlar">
            {([["ACCEPTED", "Tasdiqlash kutilmoqda", Hourglass], ["ALL", "So'nggi 30 kun", History]] as const).map(([v, l, Icon]) => (
              <button key={v} type="button" role="tab" aria-selected={tab === v} onClick={() => setTab(v)}
                className={cn("flex items-center gap-[7px] rounded-[9px] px-3.5 py-2 text-[13px] font-semibold transition-colors",
                  tab === v ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-card" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]")}>
                <Icon className="h-[15px] w-[15px]" aria-hidden />{l}
              </button>
            ))}
          </div>
          <div className="flex flex-1 flex-wrap items-center justify-end gap-2.5">
            <div className="relative min-w-[240px] flex-1 sm:flex-none">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Xodim ismi..." aria-label="Xodim qidirish" className="input-field !pl-10 sm:!w-64" />
            </div>
            <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Turi" className="input-field !w-auto">
              <option value="">Barcha turlar</option>
              <option value="SWAP">O‘zaro almashish</option>
              <option value="COVER">O‘rniga chiqish</option>
            </select>
          </div>
        </section>

        {active.isError ? (
          <StatePanel kind="error" title="So'rovlarni yuklab bo'lmadi" description="Aloqani tekshirib, qayta urinib ko'ring." actionLabel="Qayta urinish" onAction={() => void active.refetch()} actionLoading={active.isFetching} />
        ) : active.isLoading ? (
          <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2">
            {[0, 1].map((i) => <div key={i} className="card h-64 animate-pulse bg-[var(--bg-soft)]" />)}
          </div>
        ) : list.length === 0 ? (
          <div className="card flex flex-col items-center gap-2 px-5 py-14 text-center text-[var(--text-muted)]">
            <Inbox className="h-8 w-8 opacity-60" aria-hidden />
            {tab === "ACCEPTED" ? "Tasdiqlash kutilayotgan so‘rovlar yo‘q" : "So‘rovlar topilmadi"}
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-3.5 xl:grid-cols-[repeat(auto-fill,minmax(420px,1fr))]">
            {list.map((s, i) => <SwapCard key={s.id} s={s} index={i} canReview={canReview} onAct={(sw, act) => setDialog({ s: sw, act })} />)}
          </section>
        )}
      </div>
      {dialog && <DecisionDialog s={dialog.s} act={dialog.act} onClose={() => setDialog(null)} targetHospitalId={targetHospitalId} />}
    </div>
  );
}
