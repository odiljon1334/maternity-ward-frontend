"use client";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { BadgeCheck, FileText, Globe, Inbox, MessageSquare, MonitorPlay, Phone, PhoneCall, Search, Send, Sparkles, X } from "lucide-react";
import { trialLeadsApi } from "@/lib/api";
import { getStaffPricing } from "@/lib/pricing";
import { cn, groupThousands } from "@/lib/utils";
import { Ava, Pager, Pill, fmtDT, relTime } from "@/components/panel/ui";

type LeadStatus = "NEW" | "CONTACTED" | "QUALIFIED" | "CONVERTED" | "REJECTED";
type Lead = {
  id: string; source: "WEB_FORM" | "WEB_DEMO" | "TELEGRAM_BOT"; telegramChatId?: string | null; status: LeadStatus; institutionName: string; contactName: string; phone: string;
  orgType?: string | null; region?: string | null; staffCount?: number | null; plan?: string | null; billingCycle?: string | null; faceId?: boolean | null;
  contactTime?: string | null; telegramUsername?: string | null; utmSource?: string | null; utmCampaign?: string | null; note?: string | null; createdAt: string;
};
const ORDER: LeadStatus[] = ["NEW", "CONTACTED", "QUALIFIED", "CONVERTED", "REJECTED"];
const LS: Record<LeadStatus, [string, string, string]> = {
  NEW: ["Yangi", "bg-[var(--brand-soft)] text-[var(--brand-strong)]", "var(--brand)"],
  CONTACTED: ["Bog‘lanildi", "bg-[var(--warning-soft)] text-[var(--warning-strong)]", "var(--warning)"],
  QUALIFIED: ["Jarayonda", "bg-[var(--shift-night-soft)] text-[var(--shift-night-strong)]", "var(--shift-night)"],
  CONVERTED: ["Mijoz bo‘ldi", "bg-[var(--success-soft)] text-[var(--success-strong)]", "var(--success)"],
  REJECTED: ["Rad etildi", "bg-[var(--bg-soft)] text-[var(--text-muted)]", "var(--border-strong)"],
};
const PLAN_CLS: Record<string, string> = {
  start: "bg-[var(--bg-soft)] text-[var(--text-primary)]", biznes: "bg-[var(--brand-soft)] text-[var(--brand-strong)]",
  korporativ: "bg-[var(--text-primary)] text-[var(--bg-card)]", kelishiladi: "bg-[var(--warning-soft)] text-[var(--warning-strong)]",
};
const LIMIT = 10;
const tel = (p: string) => `tel:${p.replace(/[^+\d]/g, "")}`;
const NewDot = () => <span className="relative inline-flex h-2 w-2 flex-shrink-0"><span className="absolute inset-0 animate-ping rounded-full bg-[var(--brand)] opacity-60" /><span className="relative h-2 w-2 rounded-full bg-[var(--brand)]" /></span>;

/** So'rov manbasi: sayt (sinov / demo) yoki Telegram bot */
const SRC: Record<Lead["source"], [string, React.ElementType]> = {
  WEB_FORM: ["Sinov (sayt)", Globe],
  WEB_DEMO: ["Demo (sayt)", MonitorPlay],
  TELEGRAM_BOT: ["Telegram", Send],
};
const srcOf = (s: Lead["source"]) => SRC[s] ?? SRC.WEB_FORM;

export default function PanelLeadsPage() {
  const qc = useQueryClient();
  const [qIn, setQIn] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"" | LeadStatus>("");
  const [source, setSource] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Lead | null>(null);
  useEffect(() => { const t = setTimeout(() => { setQ(qIn.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [qIn]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["trial-leads", q, source, status, page],
    queryFn: () => trialLeadsApi.list({ search: q || undefined, source: source || undefined, status: status || undefined, page, limit: LIMIT }),
  });
  const statsQ = useQuery({ queryKey: ["trial-leads-stats"], queryFn: () => trialLeadsApi.stats() });
  const by: Record<string, number> = statsQ.data?.byStatus ?? {};
  const total = Number(statsQ.data?.total ?? 0);
  const c = (s: LeadStatus) => Number(by[s] ?? 0);
  const L = (data?.data ?? []) as Lead[];
  const meta = data?.meta ?? { total: 0, page: 1, totalPages: 1 };

  const m = useMutation({
    mutationFn: ({ id, s }: { id: string; s: LeadStatus }) => trialLeadsApi.updateStatus(id, s),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["trial-leads"] }); qc.invalidateQueries({ queryKey: ["trial-leads-stats"] });
      const l = L.find((x) => x.id === v.id);
      toast.success(`${l?.institutionName ?? "So‘rov"}: ${LS[v.s][0]}`);
      setOpen((o) => (o && o.id === v.id ? { ...o, status: v.s } : o));
    },
    onError: (e: { response?: { data?: { message?: string } } }) => toast.error(e.response?.data?.message || "Holatni yangilab bo‘lmadi"),
  });

  const sendContract = useMutation({
    mutationFn: (id: string) => trialLeadsApi.sendContract(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["trial-leads"] }); qc.invalidateQueries({ queryKey: ["trial-leads-stats"] });
      toast.success("Sinov shartnomasi Telegram orqali yuborildi");
    },
    onError: (e: { response?: { data?: { message?: string } } }) => toast.error(e.response?.data?.message || "Shartnomani yuborib bo‘lmadi"),
  });

  // KPI: "Jarayonda" = Bog'lanildi + Jarayonda; bosilsa holat filtri (CONTACTED/QUALIFIED backend'da alohida — bittasini tanlaymiz)
  const K: { k: "" | LeadStatus | "WORK"; l: string; I: React.ElementType; v: number }[] = [
    { k: "", l: "Jami so‘rovlar", I: Inbox, v: total }, { k: "NEW", l: "Yangi", I: Sparkles, v: c("NEW") },
    { k: "WORK", l: "Jarayonda", I: PhoneCall, v: c("CONTACTED") + c("QUALIFIED") }, { k: "CONVERTED", l: "Mijoz bo‘ldi", I: BadgeCheck, v: c("CONVERTED") },
  ];
  const kOn = (k: string) => (k === "WORK" ? status === "CONTACTED" || status === "QUALIFIED" : status === k);

  return (
    <>
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {K.map(({ k, l, I, v }, j) => (
          <button key={k} type="button" aria-pressed={kOn(k)} style={{ animationDelay: `${j * 40}ms` }}
            onClick={() => { setStatus(k === "WORK" ? "CONTACTED" : k); setPage(1); }}
            className={cn("card oc-row flex flex-col gap-2 px-4 py-3.5 text-left transition-[transform,box-shadow,border-color] hover:-translate-y-0.5 hover:shadow-lg", kOn(k) && "!border-[var(--brand)] shadow-[0_0_0_3px_var(--brand-soft)]")}>
            <span className="flex items-center justify-between text-[12.5px] font-medium text-[var(--text-muted)]">{l}<I className="h-4 w-4" /></span>
            <b className="text-[26px] font-semibold leading-none tracking-[-.02em] tabular-nums">{statsQ.isLoading ? "—" : v}</b>
            {k === "NEW" && v > 0 && <span className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]"><NewDot />javob kutmoqda</span>}
          </button>
        ))}
      </section>

      <section className="card oc-row flex flex-col gap-2.5 px-5 py-4" style={{ animationDelay: "80ms" }}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h3 className="text-sm font-semibold">Konversiya voronkasi</h3>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">Konversiya: {total ? Math.round((c("CONVERTED") / total) * 100) : 0}% · {total} ta arizadan {c("CONVERTED")} tasi mijozga aylandi</p></div>
          <div className="flex flex-wrap gap-3 text-xs text-[var(--text-muted)]">
            {ORDER.map((s) => <span key={s} className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px]" style={{ background: LS[s][2] }} />{LS[s][0]} {c(s)}</span>)}
          </div>
        </div>
        <div className="flex h-3 gap-[3px] overflow-hidden rounded-full bg-[var(--bg-soft)]">
          {ORDER.filter((s) => c(s)).map((s) => <i key={s} title={`${LS[s][0]}: ${c(s)}`} className="lv-grow block h-full" style={{ flexGrow: c(s), background: LS[s][2] }} />)}
        </div>
      </section>

      <section className="card oc-row flex flex-wrap items-center gap-2.5 px-3.5 py-3" style={{ animationDelay: "120ms" }}>
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input value={qIn} onChange={(e) => setQIn(e.target.value)} placeholder="Muassasa, ism yoki telefon..." aria-label="Qidirish" className="input-field !pl-10" />
        </div>
        <select value={status} onChange={(e) => { setStatus(e.target.value as LeadStatus); setPage(1); }} aria-label="Holat" className="input-field !w-auto">
          <option value="">Barcha holatlar</option>{ORDER.map((s) => <option key={s} value={s}>{LS[s][0]}</option>)}
        </select>
        <select value={source} onChange={(e) => { setSource(e.target.value); setPage(1); }} aria-label="Manba" className="input-field !w-auto">
          <option value="">Barcha manbalar</option><option value="WEB_FORM">Sinov (sayt)</option><option value="WEB_DEMO">Demo (sayt)</option><option value="TELEGRAM_BOT">Telegram</option>
        </select>
      </section>

      <section className="card oc-row overflow-hidden" style={{ animationDelay: "160ms" }}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead><tr className="border-b border-[var(--border)] text-xs font-semibold text-[var(--text-muted)]">
              {["Muassasa", "Bog‘lanish", "Ehtiyoj", "Manba", "Kelgan vaqt", "Holat"].map((t) => <th key={t} className="whitespace-nowrap px-[18px] py-3">{t}</th>)}
            </tr></thead>
            <tbody>
              {isLoading ? [0, 1, 2, 3].map((i) => <tr key={i}><td colSpan={6} className="px-[18px] py-2"><div className="h-10 animate-pulse rounded-[10px] bg-[var(--bg-soft)]" /></td></tr>)
                : isError ? <tr><td colSpan={6} className="px-5 py-12 text-center text-[13px] text-[var(--danger-strong)]">So‘rovlarni yuklab bo‘lmadi. <button type="button" className="font-semibold underline" onClick={() => void refetch()}>Qayta urinish</button></td></tr>
                : L.length ? L.map((l, i) => {
                  const p = l.staffCount ? getStaffPricing(l.staffCount) : null, plan = p ? (p.negotiated ? "kelishiladi" : p.plan) : null;
                  return (
                    <tr key={l.id} onClick={() => setOpen(l)} className="oc-row cursor-pointer border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg-soft)]" style={{ animationDelay: `${i * 22}ms` }}>
                      <td className="px-[18px] py-3"><div className="flex items-center gap-2">{l.status === "NEW" && <NewDot />}<div className="min-w-0"><b className="block font-semibold">{l.institutionName}</b><div className="text-[13px] text-[var(--text-muted)]">{[l.orgType, l.region].filter(Boolean).join(" · ") || "—"}</div></div></div></td>
                      <td className="px-[18px] py-3"><div className="font-medium">{l.contactName}</div><a href={tel(l.phone)} onClick={(e) => e.stopPropagation()} className="font-mono text-xs text-[var(--brand-strong)] hover:underline">{l.phone}</a></td>
                      <td className="px-[18px] py-3">{l.staffCount ? <><b className="font-semibold tabular-nums">{l.staffCount} xodim</b>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-[var(--text-muted)]"><Pill className={cn("!px-[7px] !py-px !text-[10.5px]", PLAN_CLS[plan!])}>{p!.negotiated ? "Kelishiladi" : p!.planLabel}</Pill>{l.billingCycle === "annual" ? "yillik" : "oylik"}{l.faceId ? " · Face ID" : ""}</div></> : <span className="text-[13px] text-[var(--text-muted)]">—</span>}</td>
                      <td className="px-[18px] py-3">{(() => { const [lb, Ic] = srcOf(l.source); return <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium"><Ic className="h-3.5 w-3.5" />{lb}</span>; })()}</td>
                      <td className="whitespace-nowrap px-[18px] py-3 text-[13px] text-[var(--text-muted)]" title={fmtDT(l.createdAt)}>{relTime(l.createdAt)}</td>
                      <td className="px-[18px] py-3" onClick={(e) => e.stopPropagation()}>
                        <select value={l.status} disabled={m.isPending} aria-label="Holat" onChange={(e) => m.mutate({ id: l.id, s: e.target.value as LeadStatus })} className="input-field !h-[34px] !min-h-0 min-w-[140px] !py-0 !text-[12.5px]">
                          {ORDER.map((s) => <option key={s} value={s}>{LS[s][0]}</option>)}
                        </select>
                      </td>
                    </tr>
                  );
                }) : <tr><td colSpan={6}><div className="flex flex-col items-center px-5 py-14 text-center text-[13px] text-[var(--text-muted)]"><Inbox className="mb-2 h-8 w-8 opacity-60" />So‘rovlar topilmadi</div></td></tr>}
            </tbody>
          </table>
        </div>
        <Pager page={page} pages={meta.totalPages || 1} total={meta.total} onGo={setPage} />
      </section>

      {open && (() => {
        const l = open, p = l.staffCount ? getStaffPricing(l.staffCount) : null;
        const price = p ? (l.billingCycle === "annual" && p.annualTotal ? p.annualTotal : p.monthlyTotal) : null;
        return (
          <DialogPrimitive.Root open onOpenChange={(o) => !o && setOpen(null)}>
            <DialogPrimitive.Portal>
              <DialogPrimitive.Overlay className="ui-dialog-backdrop" />
              <DialogPrimitive.Content className="ui-dialog-panel !flex !max-h-[90vh] !max-w-[560px] !flex-col !p-0">
                <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
                  <div className="min-w-0"><DialogPrimitive.Title className="text-[17px] font-semibold">{l.institutionName}</DialogPrimitive.Title>
                    <DialogPrimitive.Description asChild><div className="mt-1 flex items-center gap-2 text-[12.5px] text-[var(--text-muted)]"><Pill className={LS[l.status][1]}>{LS[l.status][0]}</Pill>· {fmtDT(l.createdAt)}</div></DialogPrimitive.Description></div>
                  <DialogPrimitive.Close aria-label="Yopish" className="grid h-9 w-9 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)]"><X className="h-4 w-4" /></DialogPrimitive.Close>
                </div>
                <div className="flex flex-col gap-3.5 overflow-y-auto px-5 py-4">
                  <div className="flex items-center gap-3"><Ava name={l.contactName} size={44} /><div className="min-w-0"><b className="block font-semibold">{l.contactName}</b>
                    <span className="text-[13px] text-[var(--text-muted)]">{l.phone}{l.telegramUsername ? ` · @${l.telegramUsername.replace(/^@/, "")}` : ""}{l.contactTime ? ` · qulay vaqt: ${l.contactTime}` : ""}</span></div></div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {[["Tashkilot turi", l.orgType || "—"], ["Hudud", l.region || "—"], ["Xodimlar soni", l.staffCount ?? "—"], ["Face ID", l.faceId == null ? "—" : l.faceId ? "Kerak" : "Kerak emas"],
                      ["Manba", srcOf(l.source)[0]], ["UTM", l.utmSource ? `${l.utmSource}${l.utmCampaign ? ` / ${l.utmCampaign}` : ""}` : "—"]].map(([k, v]) => (
                      <div key={String(k)} className="rounded-[12px] bg-[var(--bg-soft)] px-3 py-2"><small className="block text-[11.5px] text-[var(--text-muted)]">{k}</small><b className="block truncate text-[13px] font-semibold">{v}</b></div>
                    ))}
                  </div>
                  {p && (
                    <div className="grid grid-cols-2 gap-3 rounded-[14px] border border-[var(--border)] px-4 py-3">
                      <div><small className="block text-xs text-[var(--text-muted)]">Mos tarif</small><b className="text-[17px] font-semibold">{p.negotiated ? "Kelishiladi" : p.planLabel}</b></div>
                      <div><small className="block text-xs text-[var(--text-muted)]">{l.billingCycle === "annual" ? "Yillik to‘lov (2 oy bepul)" : "Oylik to‘lov"}</small><b className="text-[17px] font-semibold tabular-nums">{price ? `${groupThousands(price)} so‘m` : "Kelishiladi"}</b></div>
                    </div>
                  )}
                  {l.note && <div className="flex gap-2 rounded-[14px] bg-[var(--bg-soft)] px-3.5 py-3 text-[13px]"><MessageSquare className="mt-0.5 h-4 w-4 flex-shrink-0" />{l.note}</div>}
                </div>
                <div className="flex flex-wrap justify-end gap-2.5 border-t border-[var(--border)] px-5 py-3.5">
                  <button type="button" className="btn-secondary mr-auto" onClick={() => trialLeadsApi.openContract(l.id).catch(() => toast.error("Shartnomani ochib bo‘lmadi"))}><FileText className="h-4 w-4" />Shartnoma PDF</button>
                  <button type="button" className="btn-secondary" disabled={!l.telegramChatId || sendContract.isPending} onClick={() => sendContract.mutate(l.id)}
                    title={l.telegramChatId ? "Support bot orqali mijozga yuborish" : "Mijoz botni ochmagan — PDF’ni yuklab, qo‘lda yuboring"}><Send className="h-4 w-4" />Shartnomani yuborish</button>
                  {l.telegramUsername && <a className="btn-secondary" href={`https://t.me/${l.telegramUsername.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer"><Send className="h-4 w-4" />Telegram</a>}
                  <a className="btn-secondary" href={tel(l.phone)}><Phone className="h-4 w-4" />Qo‘ng‘iroq</a>
                  {l.status !== "CONVERTED" && <button type="button" className="btn-primary" disabled={m.isPending} onClick={() => m.mutate({ id: l.id, s: "CONVERTED" })}><BadgeCheck className="h-4 w-4" />Mijoz bo‘ldi</button>}
                </div>
              </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
          </DialogPrimitive.Root>
        );
      })()}
    </>
  );
}
