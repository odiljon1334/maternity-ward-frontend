/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Building2, CheckCircle2, ChevronDown, CircleCheck, MessageCircle, Search, Send, Unlink, Users } from "lucide-react";
import { hospitalsApi, notificationsApi, telegramApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useConfirmation } from "@/components/ui";
import { fmtDT } from "@/components/panel/ui";
import { TelegramBotAccessPanel } from "@/components/settings/TelegramBotAccessPanel";

const RL: Record<string, string> = { DIRECTOR: "Direktor", ADMIN: "Admin", DEPARTMENT_HEAD: "Bo‘lim boshlig‘i" };
const LOGO_BG = ["oklch(52% .08 200)", "oklch(55% .08 165)", "oklch(60% .1 70)", "oklch(50% .07 250)", "oklch(56% .1 25)", "oklch(45% .04 245)"];
const HospLogo = ({ code }: { code: string }) => (
  <span className="grid h-[38px] w-[38px] flex-shrink-0 place-items-center rounded-[12px] text-xs font-bold text-white"
    style={{ background: LOGO_BG[Array.from(code || "?").reduce((a, c) => a + c.charCodeAt(0), 0) % LOGO_BG.length] }}>{(code || "?").split("-")[0].slice(0, 3)}</span>
);
const Dot = ({ s }: { s: "on" | "off" | "blk" }) => (
  <i className={cn("h-2 w-2 rounded-full", s === "on" ? "bg-[var(--success)] shadow-[0_0_0_3px_var(--success-soft)]" : s === "blk" ? "bg-[var(--danger)]" : "bg-[var(--border-strong)]")} />
);
const MAX = 2000;

function CountUp({ value }: { value: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0; const t0 = performance.now();
    const step = (t: number) => { const k = Math.min(1, (t - t0) / 700); setV(Math.round(value * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{v}</>;
}

export function TelegramView() {
  const qc = useQueryClient();
  const { confirm } = useConfirmation();
  const [q, setQ] = useState("");
  const [f, setF] = useState<"" | "on" | "off">("");
  const [open, setOpen] = useState<string | null>(null);
  const [tgt, setTgt] = useState<"all" | "sel">("all");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState("");
  const [errs, setErrs] = useState<{ msg?: boolean; pick?: boolean }>({});
  const [res, setRes] = useState<{ sent: number; total: number } | null>(null);

  const subQ = useQuery({ queryKey: ["telegram-subscriptions"], queryFn: () => telegramApi.subscriptions(), refetchInterval: 30_000 });
  const hospQ = useQuery({ queryKey: ["hospitals"], queryFn: () => hospitalsApi.list() });
  const hById = useMemo(() => new Map(((hospQ.data as any[]) ?? []).map((h) => [h.id, h])), [hospQ.data]);
  const H = useMemo(() => (subQ.data ?? []).map((s) => {
    const h = hById.get(s.hospitalId);
    const active = s.subscriptions.filter((x) => x.isActive);
    return { ...s, code: h?.code ?? "", blocked: !!h?.isBlocked || h?.isActive === false, active };
  }), [subQ.data, hById]);
  const con = H.filter((h) => h.active.length).length;
  const chats = new Set(H.flatMap((h) => h.active.map((x) => x.chatId))).size;
  const list = H.filter((h) => (!q || h.hospitalName.toLowerCase().includes(q.toLowerCase())) && (!f || (f === "on" ? h.active.length : !h.active.length)));
  const targets = (() => {
    const ids = tgt === "all" ? H : H.filter((h) => sel.has(h.hospitalId));
    const live = ids.filter((h) => !h.blocked);
    return { hosp: live.filter((h) => h.active.length).length, chats: new Set(live.flatMap((h) => h.active.map((x) => x.chatId))).size, skip: ids.length - live.length };
  })();

  const reset = useMutation({
    mutationFn: (id: string) => hospitalsApi.resetTelegramSubs(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["telegram-subscriptions"] }); toast.success("Ulanishlar tozalandi"); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Xatolik"),
  });
  const send = useMutation({
    mutationFn: () => notificationsApi.sendTelegram({ hospitalIds: tgt === "all" ? "all" : Array.from(sel), message: msg.trim() }),
    onSuccess: (r: any) => { setRes({ sent: Number(r?.sentCount ?? 0), total: Number(r?.total ?? targets.chats) }); toast.success("Xabar yuborildi"); setMsg(""); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Yuborib bo‘lmadi"),
  });
  const submit = () => {
    const e = { msg: !msg.trim(), pick: tgt === "sel" && !sel.size };
    setErrs(e);
    if (!e.msg && !e.pick) { setRes(null); send.mutate(); }
  };
  const chip = (on: boolean) => cn("h-[30px] rounded-full border px-[11px] text-xs font-semibold", on ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-card)]" : "border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-soft)]");

  return (
    <>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([["Jami muassasalar", Building2, H.length], ["Ulangan", CircleCheck, con], ["Ulanmagan", Unlink, H.length - con], ["Faol chatlar", MessageCircle, chats]] as const).map(([l, I, v], j) => (
          <div key={l} className="card oc-row flex flex-col gap-2 px-4 py-3.5" style={{ animationDelay: `${j * 40}ms` }}>
            <span className="flex items-center justify-between text-[12.5px] font-medium text-[var(--text-muted)]">{l}<I className="h-4 w-4" /></span>
            <b className="text-[26px] font-semibold leading-none tracking-[-.02em] tabular-nums">{subQ.isLoading ? "—" : <CountUp value={v} />}</b>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 items-start gap-4 min-[1100px]:grid-cols-[minmax(0,1.55fr)_minmax(340px,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <section className="card oc-row overflow-hidden" style={{ animationDelay: "80ms" }}>
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border)] px-4 py-3.5">
              <h2 className="text-[15px] font-semibold">Telegram ulanishlar</h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px]">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Muassasa nomi..." aria-label="Qidirish" className="input-field !h-9 !min-h-0 !pl-10" />
                </div>
                <div className="flex gap-1.5">{([["", "Hammasi"], ["on", "Ulangan"], ["off", "Ulanmagan"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={f === k} onClick={() => setF(k)} className={chip(f === k)}>{l}</button>)}</div>
              </div>
            </div>
            {subQ.isLoading ? <div className="flex flex-col gap-2 p-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-12 animate-pulse rounded-[12px] bg-[var(--bg-soft)]" />)}</div>
              : list.length ? list.map((h, k) => {
                const on = open === h.hospitalId, a = h.active.length, st = h.blocked ? "blk" : a ? "on" : "off";
                return (
                  <div key={h.hospitalId} className="oc-row border-b border-[var(--border)] last:border-0" style={{ animationDelay: `${Math.min(k, 12) * 22}ms` }}>
                    <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : h.hospitalId)}
                      className="grid w-full grid-cols-[minmax(0,1fr)_auto_22px] items-center gap-3 px-4 py-3 text-left hover:bg-[var(--bg-soft)] sm:grid-cols-[minmax(0,1fr)_120px_92px_22px]">
                      <div className="flex min-w-0 items-center gap-3"><HospLogo code={h.code} /><div className="min-w-0"><b className="block truncate font-semibold">{h.hospitalName}</b><span className="font-mono text-xs text-[var(--text-muted)]">{h.code}</span></div></div>
                      <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold", st === "off" && "text-[var(--text-muted)]", st === "blk" && "text-[var(--danger-strong)]")}><Dot s={st} />{st === "blk" ? "Bloklangan" : a ? "Ulangan" : "Ulanmagan"}</span>
                      <span className="hidden text-right text-[12.5px] tabular-nums text-[var(--text-muted)] sm:block"><b className="text-sm text-[var(--text-primary)]">{a}</b> faol{h.subscriptions.length > a ? ` · ${h.subscriptions.length - a} nofaol` : ""}</span>
                      <ChevronDown className={cn("h-4 w-4 text-[var(--text-muted)] transition-transform duration-200", on && "rotate-180")} />
                    </button>
                    {on && (
                      <div className="oc-detail flex flex-col gap-1.5 px-4 pb-3.5 sm:pl-16">
                        <p className="text-[12px] font-bold uppercase tracking-[.05em] text-[var(--text-muted)]">Botga ruxsat berilgan xodimlar</p>
                        <TelegramBotAccessPanel hospitalId={h.hospitalId} sendHospitalId bare />
                        <p className="mt-2.5 text-[12px] font-bold uppercase tracking-[.05em] text-[var(--text-muted)]">Ulangan chatlar</p>
                        {h.subscriptions.length ? (
                          <>
                            {h.subscriptions.map((s) => (
                              <div key={s.id} className={cn("grid grid-cols-[30px_minmax(0,1fr)_auto_auto] items-center gap-2.5 rounded-[12px] bg-[var(--bg-soft)] px-2.5 py-2 text-[12.5px]", !s.isActive && "opacity-55")}>
                                <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-[oklch(62%_.12_235)] text-white"><Send className="h-[15px] w-[15px]" /></span>
                                <div className="min-w-0"><b className="block truncate font-semibold">{s.username ? `@${s.username}` : "Noma’lum"}</b><small className="tabular-nums text-[var(--text-muted)]">chat {s.chatId} · {fmtDT(s.createdAt)}</small></div>
                                <span className="whitespace-nowrap rounded-full bg-[var(--bg-card)] px-2 py-0.5 text-[11px] font-bold text-[var(--text-muted)]">{RL[s.role] ?? s.role}</span>
                                <span className={cn("inline-flex items-center gap-1.5 text-xs font-semibold", !s.isActive && "text-[var(--text-muted)]")}><Dot s={s.isActive ? "on" : "off"} />{s.isActive ? "Faol" : "Nofaol"}</span>
                              </div>
                            ))}
                            <div className="mt-1 flex items-center justify-between gap-2">
                              <span className="text-[13px] text-[var(--text-muted)]">{h.blocked ? "Bloklangan muassasaga xabar yuborilmaydi" : ""}</span>
                              <button type="button" disabled={reset.isPending}
                                onClick={() => void confirm({ title: "Telegram ulanishlarini tozalash", description: `«${h.hospitalName}» — ${h.subscriptions.length} ta ulanish o‘chiriladi. Ruxsat berilgan xodimlar botga qayta /start yuborib ulanishi kerak bo‘ladi.`, confirmLabel: "Tozalash", tone: "danger" }).then((ok) => ok && reset.mutate(h.hospitalId))}
                                className="inline-flex h-8 items-center gap-1.5 rounded-[10px] px-2.5 text-[12.5px] font-semibold text-[var(--danger-strong)] hover:bg-[var(--danger-soft)]">
                                <Unlink className="h-4 w-4" />Ulanishlarni tozalash
                              </button>
                            </div>
                          </>
                        ) : <p className="py-1.5 text-[13px] text-[var(--text-muted)]">Hali hech kim ulanmagan. Ruxsat berilgan xodim botga <code className="rounded-md bg-[var(--bg-soft)] px-1.5 font-mono">/start</code> yuborib, telefon raqamini ulashishi kerak.</p>}
                      </div>
                    )}
                  </div>
                );
              }) : <p className="px-5 py-8 text-center text-[13px] text-[var(--text-muted)]">Muassasalar topilmadi</p>}
          </section>

          <section className="card oc-row px-[18px] py-4" style={{ animationDelay: "120ms" }}>
            <h3 className="mb-2.5 text-[13.5px] font-semibold">Qanday ulash?</h3>
            <ol className="flex flex-col gap-2">
              {[<>Muassasani oching va xodimni qidirib <b>qo‘shing</b> (xodim kartasida telefon raqami bo‘lishi shart)</>, <>Xodim Telegram botga kirib <code className="rounded-md bg-[var(--bg-soft)] px-1.5 font-mono">/start</code> yuboradi</>, <>«📱 Raqamni ulashish» — raqam xodim kartasidagi bilan mos kelsa, bot uni qabul qiladi va muassasaga ulaydi</>].map((t, i) => (
                <li key={i} className="flex gap-2.5 text-[13px] leading-snug"><span className="grid h-[22px] w-[22px] flex-shrink-0 place-items-center rounded-full bg-[var(--brand-soft)] text-[11.5px] font-bold text-[var(--brand-strong)]">{i + 1}</span><span>{t}</span></li>
              ))}
            </ol>
          </section>
        </div>

        <section className="card oc-row flex flex-col gap-3.5 p-[18px] min-[1100px]:sticky min-[1100px]:top-4" style={{ animationDelay: "100ms" }}>
          <h2 className="flex items-center gap-2 text-[15px] font-semibold"><Send className="h-[18px] w-[18px] text-[oklch(60%_.12_235)]" />Telegram xabar yuborish</h2>
          <div className="flex gap-1.5 rounded-[12px] bg-[var(--bg-soft)] p-1">
            {([["all", "Barcha muassasalar"], ["sel", "Tanlanganlar"]] as const).map(([k, l]) => (
              <button key={k} type="button" aria-pressed={tgt === k} onClick={() => setTgt(k)} className={cn("h-8 flex-1 rounded-[9px] text-[12.5px] font-semibold", tgt === k ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-card" : "text-[var(--text-muted)]")}>{l}</button>
            ))}
          </div>
          {tgt === "sel" && (
            <div>
              <div className="max-h-[170px] overflow-auto rounded-[12px] border border-[var(--border)] p-1">
                {H.map((h) => {
                  const ok = h.active.length > 0 && !h.blocked;
                  return (
                    <label key={h.hospitalId} className={cn("flex items-center gap-2.5 rounded-[9px] px-2 py-[7px] text-[13px]", ok ? "cursor-pointer hover:bg-[var(--bg-soft)]" : "cursor-not-allowed opacity-45")}>
                      <input type="checkbox" disabled={!ok} checked={sel.has(h.hospitalId)} className="accent-[var(--brand)]"
                        onChange={(e) => { const n = new Set(sel); if (e.target.checked) n.add(h.hospitalId); else n.delete(h.hospitalId); setSel(n); setErrs((x) => ({ ...x, pick: false })); }} />
                      <span className="truncate">{h.hospitalName}</span>
                      <small className="ml-auto whitespace-nowrap text-[11.5px] text-[var(--text-muted)]">{h.blocked ? "bloklangan" : h.active.length ? `${h.active.length} chat` : "ulanmagan"}</small>
                    </label>
                  );
                })}
              </div>
              {errs.pick && <p className="mt-1.5 text-xs text-[var(--danger-strong)]">Kamida bitta muassasa tanlang</p>}
            </div>
          )}
          <div>
            <label htmlFor="tgmsg" className="mb-1.5 block text-[12.5px] font-semibold">Xabar <span className="text-[var(--danger-strong)]">*</span></label>
            <textarea id="tgmsg" value={msg} maxLength={MAX} rows={5} onChange={(e) => { setMsg(e.target.value); setErrs((x) => ({ ...x, msg: false })); }}
              placeholder="To‘lov muddati o‘tib ketdi. Iltimos, tezda to‘lovni amalga oshiring..." className={cn("input-field min-h-[110px] resize-y leading-normal", errs.msg && "!border-[var(--danger)]")} />
            <div className="mt-1 flex justify-between text-[11.5px] text-[var(--text-muted)]"><span className="text-[var(--danger-strong)]">{errs.msg ? "Xabar kerak" : ""}</span><span className="tabular-nums">{msg.length} / {MAX}</span></div>
          </div>
          <div className="relative rounded-2xl bg-[oklch(88%_.03_220)] p-3.5 dark:bg-[oklch(26%_.03_230)]">
            <small className="absolute left-3.5 top-2 text-[10.5px] font-bold uppercase tracking-[.06em] text-[var(--text-muted)]">Ko‘rinishi</small>
            <div className="mt-3.5 max-w-[88%] whitespace-pre-wrap break-words rounded-[14px] rounded-bl-[4px] bg-[var(--bg-card)] px-3 py-2.5 text-[13px] leading-normal shadow-sm">
              <b className="mb-1.5 block">📢 StaffPlusPRO xabarnomasi</b>{msg || <span className="text-[var(--text-muted)]">Xabar matni shu yerda ko‘rinadi</span>}
              <time className="mt-1 block text-right text-[10.5px] text-[var(--text-muted)]">{new Date().toTimeString().slice(0, 5)}</time>
            </div>
          </div>
          <div className="flex items-center gap-2.5 rounded-[12px] bg-[var(--brand-soft)] px-3 py-2.5 text-[12.5px] text-[var(--brand-strong)]">
            <Users className="h-4 w-4 flex-shrink-0" /><span><b className="tabular-nums">{targets.chats}</b> ta chatga ({targets.hosp} muassasa){targets.skip ? ` · ${targets.skip} ta bloklangan muassasa chiqarib tashlanadi` : ""}</span>
          </div>
          {res && (
            <div className="oc-row flex items-center gap-2.5 rounded-[12px] bg-[var(--success-soft)] p-3 text-[13px] text-[var(--success-strong)]">
              <CheckCircle2 className="h-[18px] w-[18px]" /><span><b>{res.sent}</b> ta chatga yuborildi{res.sent < res.total ? ` · ${res.total - res.sent} tasi yetkazilmadi` : ""}</span>
            </div>
          )}
          <button type="button" className="btn-primary" disabled={send.isPending} onClick={submit}>
            {send.isPending ? <span className="h-[15px] w-[15px] animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Send className="h-4 w-4" />}{send.isPending ? "Yuborilmoqda..." : "Yuborish"}
          </button>
        </section>
      </div>
    </>
  );
}
