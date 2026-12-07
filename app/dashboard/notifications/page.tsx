/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { Fragment, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRight, BellOff, CheckCheck, CornerDownRight, Inbox, Send, Settings, Shield, Trash2 } from "lucide-react";
import { Topbar } from "@/components/layout/Topbar";
import { notificationsApi } from "@/lib/api";
import { cn, isSuperLike } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import { dayLabel, notifKind, notifTime, TONE_CLS, type NGroup } from "@/lib/notification-kinds";

const GR: [NGroup | "", string, React.ElementType][] = [["", "Hammasi", Inbox], ["dav", "Davomat va xavfsizlik", Shield], ["sor", "So‘rovlar", Inbox], ["tiz", "Tizim", Settings]];

export default function NotificationsPage() {
  const qc = useQueryClient();
  const router = useRouter();
  const role = useAuthStore((s) => s.user?.role);
  const superLike = isSuperLike(role);
  const [uo, setUo] = useState(false);
  const [g, setG] = useState<NGroup | "">("");

  // Push kelganda ro'yxatni darhol yangilash (30 s polling kutilmaydi)
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const h = (e: MessageEvent) => {
      if (e.data?.type === "PUSH_RECEIVED") { qc.invalidateQueries({ queryKey: ["notifications"] }); qc.invalidateQueries({ queryKey: ["notif-count"] }); }
    };
    navigator.serviceWorker.addEventListener("message", h);
    return () => navigator.serviceWorker.removeEventListener("message", h);
  }, [qc]);

  const { data = [], isLoading } = useQuery({
    queryKey: ["notifications", "page"],
    queryFn: () => notificationsApi.list({ limit: 100 }),
    refetchInterval: 30_000,
  });
  const all = data as any[];
  const inv = () => { qc.invalidateQueries({ queryKey: ["notifications"] }); qc.invalidateQueries({ queryKey: ["notif-count"] }); };
  const read = useMutation({ mutationFn: (id: string) => notificationsApi.markRead(id), onSuccess: inv });
  const readAll = useMutation({ mutationFn: () => notificationsApi.markAllRead(), onSuccess: () => { inv(); toast.success("Barchasi o‘qildi deb belgilandi"); } });
  const del = useMutation({ mutationFn: (id: string) => notificationsApi.delete(id), onSuccess: inv, onError: () => toast.error("O‘chirib bo‘lmadi") });

  const unread = all.filter((n) => !n.isRead).length;
  const groups = useMemo(() => {
    const out: [string, any[]][] = [];
    all.filter((n) => (!uo || !n.isRead) && (!g || notifKind(n).group === g))
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
      .forEach((n) => { const d = dayLabel(n.createdAt), last = out[out.length - 1]; if (last?.[0] === d) last[1].push(n); else out.push([d, [n]]); });
    return out;
  }, [all, uo, g]);

  const open = (n: any) => {
    if (!n.isRead) read.mutate(n.id);
    const url = notifKind(n).url;
    if (url) router.push(url);
  };
  const chip = (on: boolean) => cn("inline-flex h-[30px] items-center gap-1.5 rounded-full border px-[11px] text-xs font-semibold", on ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-card)]" : "border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-soft)]");

  return (
    <div className="min-h-screen">
      <Topbar title="Bildirishnomalar" subtitle="Muassasadagi muhim hodisalar — real vaqtda" />
      <div className="mx-auto flex w-full max-w-[920px] flex-col gap-4 p-4 lg:p-6">
        <section className="card oc-row flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-3">
          <div role="tablist" aria-label="Ko‘rinish" className="flex gap-1 rounded-[14px] bg-[var(--bg-soft)] p-1">
            {([[false, "Barchasi"], [true, "O‘qilmagan"]] as const).map(([k, l]) => (
              <button key={l} type="button" role="tab" aria-selected={uo === k} onClick={() => setUo(k)}
                className={cn("flex h-[34px] items-center gap-[7px] rounded-[10px] px-3.5 text-[13px] font-semibold", uo === k ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-card" : "text-[var(--text-muted)]")}>
                {l}
                {k && <em className={cn("grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] not-italic tabular-nums", unread ? "bg-[var(--brand)] text-white" : "bg-[var(--border)] text-[var(--text-muted)]")}>{unread}</em>}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-[7px] text-xs text-[var(--text-muted)]"><i className="h-2 w-2 rounded-full bg-[var(--success)] motion-safe:animate-pulse" />Jonli</span>
            {superLike && <Link href="/dashboard/telegram" className="btn-secondary !min-h-9 gap-1.5 !px-3 text-[13px]"><Send className="h-4 w-4" />Telegram yuborish</Link>}
            <button type="button" disabled={!unread || readAll.isPending} onClick={() => readAll.mutate()} className="btn-secondary !min-h-9 gap-1.5 !px-3 text-[13px]"><CheckCheck className="h-4 w-4" />Barchasini o‘qildi</button>
          </div>
        </section>

        <div className="oc-row flex flex-wrap gap-1.5" style={{ animationDelay: "40ms" }}>
          {GR.map(([k, l, I]) => {
            const c = all.filter((n) => (!k || notifKind(n).group === k) && (!uo || !n.isRead)).length;
            return <button key={k} type="button" aria-pressed={g === k} onClick={() => setG(k)} className={chip(g === k)}><I className="h-[13px] w-[13px]" />{l} · {c}</button>;
          })}
        </div>

        {isLoading ? (
          <div className="card flex flex-col gap-2 p-3">{[0, 1, 2, 3].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-[var(--bg-soft)]" />)}</div>
        ) : groups.length ? groups.map(([d, list], gi) => (
          <Fragment key={d}>
            <div className="px-1 pt-1.5 text-[11.5px] font-bold uppercase tracking-[.06em] text-[var(--text-muted)]">{d}</div>
            <section className="card oc-row overflow-hidden p-1.5" style={{ animationDelay: `${60 + gi * 40}ms` }}>
              {list.map((n, i) => {
                const k = notifKind(n), I = k.icon;
                return (
                  <div key={n.id} role="button" tabIndex={0} onClick={() => open(n)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), open(n))}
                    aria-label={`${n.title}${n.isRead ? "" : " — o‘qilmagan"}`}
                    className="group relative grid cursor-pointer grid-cols-[38px_minmax(0,1fr)] items-start gap-3.5 rounded-2xl p-3.5 text-left hover:bg-[var(--bg-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--brand)] sm:grid-cols-[42px_minmax(0,1fr)_auto]">
                    {i > 0 && <span className="absolute left-[70px] right-3.5 top-0 h-px bg-[var(--border)]" />}
                    <span className={cn("grid h-[38px] w-[38px] place-items-center rounded-[14px] sm:h-[42px] sm:w-[42px]", TONE_CLS[k.tone])}><I className="h-5 w-5" /></span>
                    <span className="min-w-0">
                      <b className={cn("block text-sm leading-[1.35]", n.isRead ? "font-semibold" : "font-bold")}>{n.title}</b>
                      <p className={cn("mt-[3px] text-[13px] leading-normal", n.isRead ? "text-[var(--text-muted)]" : "text-[var(--text-primary)]")}>{n.message}</p>
                      {(k.label || (superLike && n.hospital)) && (
                        <span className="mt-1.5 inline-flex items-center gap-[5px] text-[11px] font-semibold text-[var(--text-muted)]">
                          <CornerDownRight className="h-3 w-3" />{[k.label, superLike ? n.hospital?.name : null].filter(Boolean).join(" · ")}
                        </span>
                      )}
                    </span>
                    <span className="col-start-2 flex items-center justify-between gap-2 whitespace-nowrap sm:col-start-auto sm:flex-col sm:items-end">
                      <time className="text-xs tabular-nums text-[var(--text-muted)]">{notifTime(n.createdAt)}</time>
                      <span className={cn("h-[9px] w-[9px] rounded-full bg-[var(--brand)] transition-[transform,opacity] duration-200", n.isRead && "scale-0 opacity-0")} />
                      <span className="flex items-center gap-1">
                        {superLike && (
                          <button type="button" aria-label="O‘chirish" title="O‘chirish" onClick={(e) => { e.stopPropagation(); del.mutate(n.id); }}
                            className="grid h-7 w-7 place-items-center rounded-lg text-[var(--text-muted)] opacity-100 hover:bg-[var(--danger-soft)] hover:text-[var(--danger-strong)] sm:opacity-0 sm:group-hover:opacity-100"><Trash2 className="h-3.5 w-3.5" /></button>
                        )}
                        {k.url && <span className="flex items-center gap-1 text-xs font-semibold text-[var(--brand-strong)] sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100">Ochish<ArrowRight className="h-[13px] w-[13px]" /></span>}
                      </span>
                    </span>
                  </div>
                );
              })}
            </section>
          </Fragment>
        )) : (
          <section className="card px-5 py-[52px] text-center">
            <span className="mx-auto mb-3 grid h-[60px] w-[60px] place-items-center rounded-[20px] bg-[var(--success-soft)] text-[var(--success-strong)]"><BellOff className="h-7 w-7" /></span>
            <b className="block text-[15px]">{uo ? "O‘qilmagan bildirishnomalar yo‘q" : "Bildirishnomalar yo‘q"}</b>
            <p className="mt-1 text-[13px] text-[var(--text-muted)]">{uo ? "Hammasi ko‘rib chiqilgan." : "Muhim hodisalar shu yerda paydo bo‘ladi."}</p>
          </section>
        )}
        <p className="text-center text-xs text-[var(--text-muted)]">So‘nggi 100 ta bildirishnoma ko‘rsatiladi · yangilari push orqali darhol qo‘shiladi</p>
      </div>
    </div>
  );
}
