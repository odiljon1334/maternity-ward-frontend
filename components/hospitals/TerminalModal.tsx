/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { t, useT } from "@/lib/i18n";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { toast } from "sonner";
import {
  Activity, AlertCircle, Check, CheckCircle2, ChevronDown, Clock3, Copy, Cpu, Download, GitCompare, History, Loader2, Plus, PlugZap, Power, RefreshCw, ScanFace, Send, Trash2, X,
} from "lucide-react";
import { hikvisionApi, type TerminalCompare, type TerminalInfo, type TerminalRepairKind } from "@/lib/api";
import { cn, formatTerminalConnectivity } from "@/lib/utils";
import { useConfirmation } from "@/components/ui";
import { useTerminalSync } from "@/components/settings/TerminalSync";
import { PersonDeliveryStatus } from "@/components/settings/PersonDeliveryStatus";

type Res = { k: "ok" | "bad" | "run"; m: string } | null;
const UUID = /^[0-9a-f-]{16,}$/i;
const stateOf = (tx: any): "on" | "off" | "dis" => (!tx.isActive ? "dis" : tx.onlineStatus === "online" ? "on" : "off");
const DOT = { on: "bg-[var(--success)] animate-pulse", off: "bg-[var(--danger)]", dis: "bg-[var(--border-strong)]" };
const TXT = { on: "text-[var(--success-strong)]", off: "text-[var(--danger-strong)]", dis: "text-[var(--text-muted)]" };
const ago = (d?: string | null) => {
  if (!d) return "—";
  const m = Math.round((Date.now() - new Date(d).getTime()) / 6e4);
  return m < 1 ? t("m.u.now") : m < 60 ? t("m.u.minutes", { n: m }) : m < 1440 ? t("m.u.hours", { n: Math.round(m / 60) }) : t("m.u.days", { n: Math.round(m / 1440) });
};
const dt = (d?: string | null) => (d ? new Date(d).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");

function Switch({ on, onClick, label, disabled }: { on: boolean; onClick: () => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={(e) => { e.stopPropagation(); onClick(); }}
      className={cn("relative h-6 w-10 flex-shrink-0 rounded-full transition-colors disabled:opacity-50", on ? "bg-[var(--success)]" : "bg-[var(--border-strong)]")}>
      <span className={cn("absolute left-[3px] top-[3px] h-[18px] w-[18px] rounded-full bg-white shadow transition-transform duration-200", on && "translate-x-4")} />
    </button>
  );
}
const SmBtn = ({ children, className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button type="button" {...p} className={cn("inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-[var(--border)] bg-[var(--bg-card)] px-3 text-[12.5px] font-semibold transition-colors hover:bg-[var(--bg-soft)] disabled:cursor-not-allowed disabled:opacity-45", className)}>{children}</button>
);

const fmtDrift = (sec: number) => {
  const a = Math.abs(sec), sign = sec > 0 ? "+" : sec < 0 ? "−" : "";
  return sign + (a < 60 ? t("m.h2.x.ds", { v: a }) : a < 3600 ? t("m.h2.x.dm", { v: Math.round(a / 60) }) : t("m.h2.x.dh", { v: (a / 3600).toFixed(1) }));
};
const LOG_ICON: Record<string, React.ElementType> = { INFO: Activity, TIME_SYNC: Clock3, COMPARE: GitCompare, REPAIR: RefreshCw, BACKFILL: Download };

// Solishtiruv qatorlari: kalit, ogohlantiruvchimi, sarlavha, izoh, tuzatish tugmasi
const CMP_ROWS = (): [TerminalRepairKind, boolean, string, string, string][] => ([
  ["rights", true, t("m.h2.96"), t("m.h2.97"), t("m.h2.98")],
  ["missing", true, t("m.h2.99"), t("m.h2.100"), t("m.h2.101")],
  ["noface", true, t("m.h2.102"), t("m.h2.103"), t("m.h2.104")],
  ["extra", false, t("m.h2.105"), t("m.h2.106"), t("m.h2.107")],
]);

/** Terminal jurnali — oxirgi amallar */
function TerminalLogList({ id, hid }: { id: string; hid: string }) {
  useT();
  const q = useQuery({ queryKey: ["terminal-logs", id], queryFn: () => hikvisionApi.terminalLogs(id, hid, 8), staleTime: 10_000 });
  const L = q.data ?? [];
  return (
    <div className="rounded-[14px] border border-[var(--border)] px-3.5 py-3">
      <h4 className="mb-2 flex items-center gap-2 text-[13px] font-semibold"><History className="h-4 w-4" />{t("m.h2.1")}</h4>
      {q.isLoading ? <div className="h-10 animate-pulse rounded-lg bg-[var(--bg-soft)]" />
        : L.length ? (
          <div className="flex flex-col gap-1.5 text-[12.5px]">
            {L.map((l) => {
              const I = LOG_ICON[l.action] ?? Activity;
              return (
                <div key={l.id} className="grid grid-cols-[88px_16px_minmax(0,1fr)] items-start gap-2">
                  <time className="tabular-nums text-[var(--text-muted)]">{dt(l.createdAt)}</time>
                  <I className={cn("mt-px h-4 w-4", l.ok ? "text-[var(--text-muted)]" : "text-[var(--danger-strong)]")} />
                  <span className={cn(!l.ok && "text-[var(--danger-strong)]")}>{l.message}{!l.userId && <em className="ml-1.5 not-italic text-[var(--text-muted)]">{t("m.h2.2")}</em>}</span>
                </div>
              );
            })}
          </div>
        ) : <p className="text-[12.5px] text-[var(--text-muted)]">{t("m.h2.3")}</p>}
    </div>
  );
}

// Terminal ulash/boshqarish — SUPER/ASSISTANT admin (Muassasalar). Dizayn: spp-terminal.js (TermUI)
export function TerminalModal({ open, onClose, hospital }: { open: boolean; onClose: () => void; hospital: any }) {
  useT();
  const qc = useQueryClient();
  const { confirm } = useConfirmation();
  const hid: string | undefined = hospital?.id;
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: "", dev: "", pw: "" });
  const [errs, setErrs] = useState<{ name?: string; dev?: string }>({});
  const [openId, setOpenId] = useState<string | null>(null);
  const [res, setRes] = useState<Record<string, Res>>({});
  const [info, setInfo] = useState<Record<string, TerminalInfo>>({});
  const [cmp, setCmp] = useState<Record<string, TerminalCompare>>({});
  const sync = useTerminalSync(hid);
  const job = sync.job;

  const tq = useQuery({
    queryKey: ["terminals", hid],
    queryFn: () => hikvisionApi.getTerminals(hid as string).then((r: any) => (Array.isArray(r.data) ? r.data : Array.isArray(r.data?.data) ? r.data.data : [])),
    enabled: open && !!hid, staleTime: 30_000, refetchInterval: open ? 60_000 : false,
  });
  const T: any[] = (tq.data as any[]) ?? [];
  const cnt = (s: string) => T.filter((tx) => stateOf(tx) === s).length;
  const shown = openId ?? T[0]?.id ?? null;
  const inv = () => { qc.invalidateQueries({ queryKey: ["terminals", hid] }); qc.invalidateQueries({ queryKey: ["terminals-all"] }); };
  const err = (e: any) => toast.error(e?.response?.data?.message || t("m.h2.4"));
  const setR = (id: string, r: Res) => setRes((p) => ({ ...p, [id]: r }));

  const add = useMutation({
    mutationFn: () => hikvisionApi.addTerminal({ hospitalId: hid as string, name: form.name.trim(), devIndex: form.dev.trim(), password: form.pw.trim() || undefined }),
    onSuccess: (r: any) => { inv(); toast.success(t("m.h2.5")); setForm({ name: "", dev: "", pw: "" }); setAdding(false); setOpenId(r?.data?.data?.id ?? r?.data?.id ?? null); },
    onError: (e: any) => { const m = e?.response?.data?.message; if (/devIndex|mavjud|exists/i.test(String(m))) setErrs({ dev: String(m) }); else err(e); },
  });
  const del = useMutation({ mutationFn: (id: string) => hikvisionApi.deleteTerminal(id, hid as string), onSuccess: () => { inv(); toast.success(t("m.h2.6")); }, onError: err });
  const toggle = useMutation({ mutationFn: ({ id, on }: { id: string; on: boolean }) => hikvisionApi.toggleTerminal(id, on, hid as string), onSuccess: () => { inv(); toast.success(t("m.h2.7")); }, onError: err });
  const reboot = useMutation({
    mutationFn: (tx: any) => hikvisionApi.rebootTerminal(tx.devIndex),
    onMutate: (tx) => setR(tx.id, { k: "run", m: t("m.h2.8") }),
    onSuccess: (_r, tx) => { setR(tx.id, { k: "ok", m: t("m.h2.9") }); setTimeout(inv, 60_000); },
    onError: (e: any, tx) => setR(tx.id, { k: "bad", m: e?.response?.data?.message || t("m.h2.10") }),
  });
  const logsInv = (id: string) => qc.invalidateQueries({ queryKey: ["terminal-logs", id] });
  const msg = (e: any, fb: string) => e?.response?.data?.message || fb;
  const ping = async (tx: any) => {
    setR(tx.id, { k: "run", m: t("m.h2.11") });
    try {
      const i = await hikvisionApi.terminalInfo(tx.id, hid as string);
      setInfo((p) => ({ ...p, [tx.id]: i }));
      setR(tx.id, i.ok ? { k: "ok", m: i.driftSec != null ? t("m.h2.x.pingDrift", { ms: i.latencyMs, d: fmtDrift(i.driftSec) }) : t("m.h2.x.ping", { ms: i.latencyMs }) }
        : { k: "bad", m: t("m.h2.12", { v1: i.error ?? "terminal javob bermadi" }) });
      inv();
    } catch (e) { setR(tx.id, { k: "bad", m: msg(e, t("m.h2.13")) }); }
    logsInv(tx.id);
  };
  const fixTime = async (tx: any) => {
    setR(tx.id, { k: "run", m: t("m.h2.14") });
    try {
      const r = await hikvisionApi.terminalSyncTime(tx.id, hid as string);
      setInfo((p) => ({ ...p, [tx.id]: { ...p[tx.id], driftSec: r.driftSec } as TerminalInfo }));
      setR(tx.id, { k: "ok", m: r.driftSec != null ? t("m.h2.x.syncedDrift", { d: fmtDrift(r.driftSec) }) : t("m.h2.x.synced") });
    } catch (e) { setR(tx.id, { k: "bad", m: msg(e, t("m.h2.15")) }); }
    logsInv(tx.id);
  };
  const compare = async (tx: any) => {
    setR(tx.id, { k: "run", m: t("m.h2.16") });
    try {
      const c = await hikvisionApi.terminalCompare(tx.id, hid as string);
      setCmp((p) => ({ ...p, [tx.id]: c }));
      const n = c.rights.length + c.missing.length + c.noface.length + c.extra.length;
      setR(tx.id, n ? { k: "bad", m: t("m.h2.17", { n }) } : { k: "ok", m: t("m.h2.18") });
    } catch (e) { setR(tx.id, { k: "bad", m: msg(e, t("m.h2.19")) }); }
    logsInv(tx.id);
  };
  const repair = async (tx: any, kind: TerminalRepairKind) => {
    if (kind === "extra") {
      const ok = await confirm({ title: t("m.h2.20"), description: t("m.h2.21", { name: tx.name, v1: cmp[tx.id]?.extra.length ?? 0 }), confirmLabel: t("m.h2.22"), tone: "danger" });
      if (!ok) return;
    }
    setR(tx.id, { k: "run", m: t("m.h2.23") });
    try {
      const r = await hikvisionApi.terminalRepair(tx.id, hid as string, kind);
      setR(tx.id, { k: r.failed.length ? "bad" : "ok", m: t("m.h2.x.queued", { n: r.queued }) + (r.removed ? t("m.h2.x.removed", { n: r.removed }) : "") + (r.failed.length ? t("m.h2.x.failed", { n: r.failed.length }) : "") + t("m.h2.x.deliveryHint") });
      setCmp((p) => { const c = p[tx.id]; return c ? { ...p, [tx.id]: { ...c, [kind]: [] } } : p; });
      qc.invalidateQueries({ queryKey: ["person-deliveries", hid] });
    } catch (e) { setR(tx.id, { k: "bad", m: msg(e, t("m.h2.24")) }); }
    logsInv(tx.id);
  };
  const backfill = async (tx: any) => {
    const ok = await confirm({ title: t("m.h2.25"), description: t("m.h2.26", { name: tx.name }), confirmLabel: t("m.h2.27"), tone: "primary" });
    if (!ok) return;
    setR(tx.id, { k: "run", m: t("m.h2.28") });
    try {
      const r = await hikvisionApi.terminalBackfill(tx.id, hid as string);
      setR(tx.id, { k: "ok", m: t("m.h2.x.backfill", { found: r.found, imported: r.imported, dup: r.duplicate }) + (r.skipped ? t("m.h2.x.backfillSkip", { n: r.skipped }) : "") });
    } catch (e) { setR(tx.id, { k: "bad", m: msg(e, t("m.h2.29")) }); }
    logsInv(tx.id);
  };
  const submit = () => {
    const e: typeof errs = {};
    if (!form.name.trim()) e.name = t("m.h2.30");
    if (!UUID.test(form.dev.trim())) e.dev = t("m.h2.31");
    setErrs(e);
    if (!Object.keys(e).length) add.mutate();
  };
  const startSync = async () => {
    const ok = await confirm({ title: t("m.h2.32"), description: t("m.h2.33", { name: hospital?.name }), confirmLabel: t("m.h2.34"), tone: "warning" });
    if (ok) sync.start();
  };
  const pct = job && job.units ? Math.round((job.done / job.units) * 100) : 0;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ui-dialog-backdrop" />
        <DialogPrimitive.Content className="ui-dialog-panel !flex !max-h-[92vh] !max-w-[980px] !flex-col !p-0">
          <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
            <div><DialogPrimitive.Title className="text-[17px] font-semibold">{t("m.h2.35")}</DialogPrimitive.Title>
              <DialogPrimitive.Description className="text-[12.5px] text-[var(--text-muted)]">{t("m.h2.36", { name: hospital?.name, code: hospital?.code })}</DialogPrimitive.Description></div>
            <DialogPrimitive.Close aria-label={t("m.h2.37")} className="grid h-9 w-9 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)]"><X className="h-4 w-4" /></DialogPrimitive.Close>
          </div>

          <div className="flex flex-col gap-3.5 overflow-y-auto px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-x-[18px] gap-y-2 text-[13px] text-[var(--text-muted)]">
                <span><b className="font-semibold tabular-nums text-[var(--text-primary)]">{T.length}</b> terminal</span>
                {([["on", t("m.r5.1"), "bg-[var(--success)]"], ["off", t("m.q21.1"), "bg-[var(--danger)]"], ["dis", t("m.r5.2"), "bg-[var(--border-strong)]"]] as const).map(([k, l, c]) => (
                  <span key={k}><i className={cn("mr-1.5 inline-block h-2 w-2 rounded-full align-[1px]", c)} /><b className="font-semibold tabular-nums text-[var(--text-primary)]">{cnt(k)}</b> {l}</span>
                ))}
                {job?.finishedAt && <span>{t("m.h2.38")} <b className="font-semibold text-[var(--text-primary)]">{dt(job.finishedAt)}</b></span>}
              </div>
              <div className="flex gap-2">
                <SmBtn onClick={() => { setAdding((v) => !v); setErrs({}); }}>{adding ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}{adding ? t("m.h2.39") : t("m.h2.40")}</SmBtn>
                <button type="button" onClick={() => void startSync()} disabled={sync.running || !T.length}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[10px] bg-[var(--brand)] px-3 text-[12.5px] font-semibold text-white hover:brightness-95 disabled:opacity-45">
                  <RefreshCw className={cn("h-4 w-4", sync.running && "animate-spin")} />{sync.running ? t("m.h2.41") : t("m.h2.42")}
                </button>
              </div>
            </div>

            {job && (job.state === "RUNNING" || sync.running) && (
              <div className="flex flex-col gap-3 rounded-2xl bg-[var(--bg-soft)] p-4">
                <div className="flex justify-between text-[13px]"><b className="font-semibold">{t("m.h2.43", { name: hospital?.name })}</b><span className="tabular-nums">{pct}%</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--border)]"><i className="block h-full animate-pulse rounded-full bg-[var(--brand)] transition-[width] duration-300" style={{ width: `${pct}%` }} /></div>
                <span className="text-xs text-[var(--text-muted)]">{t("m.h2.44")}</span>
              </div>
            )}

            {adding && (
              <form className="grid grid-cols-1 gap-3 rounded-2xl bg-[var(--bg-soft)] p-3.5 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
                <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">{t("m.h2.45")}<input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t("m.h2.46")} className={cn("input-field font-normal", errs.name && "!border-[var(--danger)]")} />
                  {errs.name && <span className="text-xs font-normal text-[var(--danger-strong)]">{errs.name}</span>}
                </label>
                <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">{t("m.h2.47")}<input value={form.dev} onChange={(e) => setForm({ ...form, dev: e.target.value })} placeholder="8F3A21C4-0D9E-4B7A-9C11-…" className={cn("input-field font-mono font-normal", errs.dev && "!border-[var(--danger)]")} />
                  {errs.dev ? <span className="text-xs font-normal text-[var(--danger-strong)]">{errs.dev}</span> : <span className="text-[11.5px] font-normal text-[var(--text-muted)]">{t("m.h2.48")}</span>}
                </label>
                <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">{t("m.h2.49")} <span className="font-normal text-[var(--text-muted)]">{t("m.q21.2")}</span>
                  <input type="password" autoComplete="new-password" value={form.pw} onChange={(e) => setForm({ ...form, pw: e.target.value })} className="input-field font-normal" />
                </label>
                <div className="flex items-end justify-end">
                  <button type="submit" disabled={add.isPending} className="btn-primary">{add.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlugZap className="h-4 w-4" />}{add.isPending ? t("m.h2.50") : t("m.h2.51")}</button>
                </div>
              </form>
            )}

            {tq.isLoading ? [0, 1].map((i) => <div key={i} className="h-[74px] animate-pulse rounded-[18px] bg-[var(--bg-soft)]" />)
              : T.length ? (
                <div className="flex flex-col gap-2.5">
                  {T.map((tx) => {
                    const s = stateOf(tx), op = shown === tx.id, r = res[tx.id], online = s === "on";
                    return (
                      <div key={tx.id} className={cn("rounded-[18px] border transition-[border-color,box-shadow]", op ? "border-[color-mix(in_oklch,var(--brand)_40%,var(--border))] shadow-[0_8px_24px_-16px_oklch(40%_.08_200/.5)]" : "border-[var(--border)]")}>
                        <div role="button" tabIndex={0} aria-expanded={op} onClick={() => setOpenId(op ? "" : tx.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpenId(op ? "" : tx.id); } }}
                          className="grid cursor-pointer grid-cols-[44px_minmax(0,1fr)_auto_28px] items-center gap-3.5 p-3.5">
                          <span className="relative grid h-11 w-11 place-items-center rounded-[14px] bg-[var(--bg-soft)]">
                            <ScanFace className="h-5 w-5" /><i className={cn("absolute -bottom-[3px] -right-[3px] h-3 w-3 rounded-full shadow-[0_0_0_3px_var(--bg-card)]", DOT[s])} />
                          </span>
                          <div className="min-w-0">
                            <b className="block truncate font-semibold">{tx.name}</b>
                            <span className="block truncate font-mono text-[11.5px] text-[var(--text-muted)]">{tx.devIndex}</span>
                            <div className={cn("mt-0.5 truncate text-xs", TXT[s])}>{s === "dis" ? t("m.h2.52") : formatTerminalConnectivity(tx)}</div>
                          </div>
                          <Switch on={!!tx.isActive} label={t("m.x.isActive", { name: tx.name })} disabled={toggle.isPending} onClick={() => toggle.mutate({ id: tx.id, on: !tx.isActive })} />
                          <ChevronDown className={cn("h-4 w-4 text-[var(--text-muted)] transition-transform duration-200", op && "rotate-180")} />
                        </div>
                        {op && (
                          <div className="oc-detail flex flex-col gap-3.5 px-4 pb-4">
                            <div className="grid grid-cols-2 gap-x-[18px] gap-y-2.5 rounded-[14px] bg-[var(--bg-soft)] px-3.5 py-3 text-[12.5px] md:grid-cols-4">
                              <div><span className="block text-[11.5px] text-[var(--text-muted)]">{t("m.h2.53")}</span><b className={cn("font-semibold", TXT[s])}>{s === "on" ? t("m.h2.54") : s === "off" ? t("m.h2.55") : t("m.h2.52")}</b></div>
                              <div><span className="block text-[11.5px] text-[var(--text-muted)]">{t("m.h2.56")}</span><b className="font-semibold">{dt(tx.lastSeenAt)}</b></div>
                              <div><span className="block text-[11.5px] text-[var(--text-muted)]">{t("m.h2.57")}</span><b className="font-semibold">{dt(tx.statusCheckedAt)}</b></div>
                              <div><span className="block text-[11.5px] text-[var(--text-muted)]">{t("m.h2.58")}</span><b className="font-semibold">{dt(tx.createdAt)}</b></div>
                              <div><span className="block text-[11.5px] text-[var(--text-muted)]">{t("m.h2.59")}</span><b className="font-semibold">{info[tx.id]?.model ?? tx.model ?? "—"}</b></div>
                              <div><span className="block text-[11.5px] text-[var(--text-muted)]">{t("m.h2.60")}</span><b className="break-all font-mono font-semibold">{info[tx.id]?.serialNumber ?? tx.serialNumber ?? "—"}</b></div>
                              <div><span className="block text-[11.5px] text-[var(--text-muted)]">{t("m.h2.61")}</span><b className="font-semibold">{info[tx.id]?.firmwareVersion ?? tx.firmwareVersion ?? "—"}</b></div>
                              <div><span className="block text-[11.5px] text-[var(--text-muted)]">{t("m.h2.62")}</span><b className="font-semibold">{dt(tx.lastBackfillAt)}</b></div>
                              <div className="col-span-full"><span className="block text-[11.5px] text-[var(--text-muted)]">{t("m.h2.47")}</span>
                                <b className="break-all font-mono font-semibold">{tx.devIndex}</b>
                                <button type="button" aria-label={t("m.h2.63")} className="ml-1 align-[-2px] text-[var(--text-muted)] hover:text-[var(--text-primary)]" onClick={() => { void navigator.clipboard?.writeText(tx.devIndex); toast.success(t("m.h2.64")); }}><Copy className="h-[13px] w-[13px]" /></button>
                              </div>
                            </div>
                            {s === "off" && (
                              <div className="rounded-[14px] border border-dashed border-[color-mix(in_oklch,var(--danger)_45%,var(--border))] px-3.5 py-3 text-[13px]">
                                <b className="mb-1 block font-semibold">{tx.offlineSince ? t("m.h2.66", { v1: ago(tx.offlineSince) }) : t("m.h2.67")}</b>{t("m.h2.65")}<ul className="mt-1.5 list-disc pl-[18px] text-[12.5px] text-[var(--text-muted)]">
                                  <li>{t("m.h2.68")}</li><li>{t("m.h2.69")}</li><li>{t("m.h2.70")}</li>
                                </ul>
                              </div>
                            )}
                            {info[tx.id]?.ok && (() => {
                              const i = info[tx.id], c = cmp[tx.id], warn = Math.abs(i.driftSec ?? 0) >= 60;
                              return (
                                <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
                                  <div className="rounded-[14px] border border-[var(--border)] px-3.5 py-3"><small className="block text-[11.5px] text-[var(--text-muted)]">{t("m.h2.71")}</small><b className="text-[17px] font-semibold tabular-nums">{i.persons ?? "—"}{c && <em className="ml-1 text-[13px] font-medium not-italic text-[var(--text-muted)]">{t("m.lf8.1", { expected: c.expected })}</em>}</b></div>
                                  <div className="rounded-[14px] border border-[var(--border)] px-3.5 py-3"><small className="block text-[11.5px] text-[var(--text-muted)]">{t("m.h2.72")}</small><b className="text-[17px] font-semibold tabular-nums">{t("m.lf8.2", { latencyMs: i.latencyMs })}</b></div>
                                  <div className={cn("rounded-[14px] border px-3.5 py-3", warn ? "border-[var(--warning)] bg-[var(--warning-soft)]" : "border-[var(--border)]")}>
                                    <small className="block text-[11.5px] text-[var(--text-muted)]">{t("m.h2.73")}</small>
                                    <b className={cn("text-[17px] font-semibold tabular-nums", warn && "text-[var(--warning-strong)]")}>{i.driftSec == null ? "—" : fmtDrift(i.driftSec)}</b>
                                    {i.driftSec != null && (warn && online
                                      ? <button type="button" onClick={() => void fixTime(tx)} className="block text-[12px] font-semibold text-[var(--brand-strong)] hover:underline">{t("m.h2.74")}</button>
                                      : <small className="block text-[11.5px] text-[var(--text-muted)]">{t("m.h2.75")}</small>)}
                                  </div>
                                </div>
                              );
                            })()}
                            <div className="flex flex-wrap items-center gap-2">
                              <SmBtn onClick={() => void ping(tx)} disabled={!tx.isActive || r?.k === "run"}><Activity className="h-4 w-4" />{t("m.h2.76")}</SmBtn>
                              <SmBtn onClick={() => void compare(tx)} disabled={!online || r?.k === "run"}><GitCompare className="h-4 w-4" />{t("m.h2.77")}</SmBtn>
                              <SmBtn onClick={() => void fixTime(tx)} disabled={!online || r?.k === "run"}><Clock3 className="h-4 w-4" />{t("m.h2.78")}</SmBtn>
                              <SmBtn onClick={() => void backfill(tx)} disabled={!online || r?.k === "run"} title={t("m.h2.80")}><Download className="h-4 w-4" />{t("m.h2.79")}</SmBtn>
                              <span className="flex-1" />
                              <SmBtn disabled={!online || reboot.isPending}
                                onClick={() => void confirm({ title: t("m.h2.82"), description: t("m.h2.83", { name: tx.name }), confirmLabel: t("m.h2.81"), tone: "warning" }).then((ok) => ok && reboot.mutate(tx))}>
                                <Power className="h-4 w-4" />{t("m.h2.81")}</SmBtn>
                              <SmBtn className="!border-transparent !bg-transparent text-[var(--danger-strong)] hover:!bg-[var(--danger-soft)]" disabled={del.isPending}
                                onClick={() => void confirm({ title: t("m.h2.85"), description: t("m.h2.86", { name: tx.name, name1: hospital?.name }), confirmLabel: t("m.h2.84"), tone: "danger" }).then((ok) => ok && del.mutate(tx.id))}>
                                <Trash2 className="h-4 w-4" />{t("m.h2.84")}</SmBtn>
                            </div>
                            {r && (
                              <div className={cn("flex items-center gap-2.5 rounded-[12px] px-3.5 py-2.5 text-[13px]",
                                r.k === "ok" ? "bg-[var(--success-soft)] text-[var(--success-strong)]" : r.k === "bad" ? "bg-[var(--danger-soft)] text-[var(--danger-strong)]" : "bg-[var(--bg-soft)]")}>
                                {r.k === "ok" ? <CheckCircle2 className="h-4 w-4 flex-shrink-0" /> : r.k === "bad" ? <AlertCircle className="h-4 w-4 flex-shrink-0" /> : <Loader2 className="h-4 w-4 flex-shrink-0 animate-spin" />}{r.m}
                              </div>
                            )}
                            {cmp[tx.id] && (() => {
                              const c = cmp[tx.id];
                              return (
                                <div className="rounded-[14px] border border-[var(--border)] px-3.5 py-3">
                                  <h4 className="mb-2.5 flex flex-wrap items-center gap-2 text-[13px] font-semibold"><GitCompare className="h-4 w-4" />{t("m.h2.87")}<span className="ml-auto text-[12px] font-normal text-[var(--text-muted)]">{dt(c.checkedAt)} {t("m.h2.88", { expected: c.expected, onTerminal: c.onTerminal })}</span></h4>
                                  <div className="flex flex-col">
                                    {CMP_ROWS().map(([k, w, h, d, a]) => {
                                      const n = c[k].length;
                                      return (
                                        <div key={k} className="grid grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-3 border-t border-[var(--border)] py-2.5 first:border-t-0">
                                          <span className={cn("grid h-[30px] w-[30px] place-items-center rounded-[10px] text-[13px] font-bold tabular-nums",
                                            !n ? "bg-[var(--success-soft)] text-[var(--success-strong)]" : w ? "bg-[var(--warning-soft)] text-[var(--warning-strong)]" : "bg-[var(--bg-soft)]")}>{n || <Check className="h-4 w-4" />}</span>
                                          <div className="min-w-0"><b className="block text-[13px] font-semibold">{h}</b>
                                            <p className="truncate text-[12px] text-[var(--text-muted)]" title={n ? c[k].map((x) => x.name || x.employeeNo).join(", ") : undefined}>{n ? `${d} · ${c[k].slice(0, 3).map((x) => x.name || x.employeeNo).join(", ")}${n > 3 ? t("m.h2.89", { v1: n - 3 }) : ""}` : t("m.h2.90")}</p></div>
                                          {n > 0 && <SmBtn onClick={() => void repair(tx, k)} disabled={r?.k === "run"} className={cn(k === "rights" && "!border-[var(--brand)] !bg-[var(--brand)] !text-white")}>{a}</SmBtn>}
                                        </div>
                                      );
                                    })}
                                    {c.missingNoPhoto.length > 0 && (
                                      <p className="border-t border-[var(--border)] pt-2.5 text-[12px] text-[var(--text-muted)]">{t("m.h2.91")} <b className="text-[var(--text-primary)]">{c.missingNoPhoto.length}</b> {t("m.h2.92")} {c.missingNoPhoto.slice(0, 3).map((x) => x.name).join(", ")}{c.missingNoPhoto.length > 3 ? "…" : ""}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              );
                            })()}
                            {hid && <TerminalLogList id={tx.id} hid={hid} />}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center px-5 py-10 text-center text-[13px] text-[var(--text-muted)]"><Cpu className="mb-2 h-8 w-8 opacity-60" />{t("m.h2.93")}</div>
              )}

            <div className="border-t border-dashed border-[var(--border)] pt-3.5">
              <h4 className="mb-2 flex items-center gap-2 text-[13px] font-semibold"><Send className="h-4 w-4" />{t("m.h2.94")}<span className="ml-auto font-normal text-[var(--text-muted)]">{t("m.h2.95")}</span></h4>
              <PersonDeliveryStatus hospitalId={hid} job={job} />
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
