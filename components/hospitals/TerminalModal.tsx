/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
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
const stateOf = (t: any): "on" | "off" | "dis" => (!t.isActive ? "dis" : t.onlineStatus === "online" ? "on" : "off");
const DOT = { on: "bg-[var(--success)] animate-pulse", off: "bg-[var(--danger)]", dis: "bg-[var(--border-strong)]" };
const TXT = { on: "text-[var(--success-strong)]", off: "text-[var(--danger-strong)]", dis: "text-[var(--text-muted)]" };
const ago = (d?: string | null) => {
  if (!d) return "—";
  const m = Math.round((Date.now() - new Date(d).getTime()) / 6e4);
  return m < 1 ? "hozir" : m < 60 ? `${m} daqiqa` : m < 1440 ? `${Math.round(m / 60)} soat` : `${Math.round(m / 1440)} kun`;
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
  return a < 60 ? `${sign}${a} s` : a < 3600 ? `${sign}${Math.round(a / 60)} daq` : `${sign}${(a / 3600).toFixed(1)} soat`;
};
const LOG_ICON: Record<string, React.ElementType> = { INFO: Activity, TIME_SYNC: Clock3, COMPARE: GitCompare, REPAIR: RefreshCw, BACKFILL: Download };

// Solishtiruv qatorlari: kalit, ogohlantiruvchimi, sarlavha, izoh, tuzatish tugmasi
const CMP_ROWS: [TerminalRepairKind, boolean, string, string, string][] = [
  ["rights", true, "Huquqlari yo‘q (doorRight / RightPlan)", "Terminalda bor, lekin yuz tanilmaydi — eshik huquqi va jadval shabloni berilmagan", "Huquqlarni tiklash"],
  ["missing", true, "Terminalda yo‘q", "Tizimda faol, lekin terminalga yetkazilmagan", "Yuborish"],
  ["noface", true, "Yuz rasmi yuklanmagan", "Shaxs bor, yuz yozuvi (FaceDataRecord) yo‘q", "Rasmlarni yuborish"],
  ["extra", false, "Ortiqcha yozuvlar", "Terminalda bor, tizimda yo‘q yoki bo‘shagan", "Terminaldan o‘chirish"],
];

/** Terminal jurnali — oxirgi amallar */
function TerminalLogList({ id, hid }: { id: string; hid: string }) {
  const q = useQuery({ queryKey: ["terminal-logs", id], queryFn: () => hikvisionApi.terminalLogs(id, hid, 8), staleTime: 10_000 });
  const L = q.data ?? [];
  return (
    <div className="rounded-[14px] border border-[var(--border)] px-3.5 py-3">
      <h4 className="mb-2 flex items-center gap-2 text-[13px] font-semibold"><History className="h-4 w-4" />Jurnal</h4>
      {q.isLoading ? <div className="h-10 animate-pulse rounded-lg bg-[var(--bg-soft)]" />
        : L.length ? (
          <div className="flex flex-col gap-1.5 text-[12.5px]">
            {L.map((l) => {
              const I = LOG_ICON[l.action] ?? Activity;
              return (
                <div key={l.id} className="grid grid-cols-[88px_16px_minmax(0,1fr)] items-start gap-2">
                  <time className="tabular-nums text-[var(--text-muted)]">{dt(l.createdAt)}</time>
                  <I className={cn("mt-px h-4 w-4", l.ok ? "text-[var(--text-muted)]" : "text-[var(--danger-strong)]")} />
                  <span className={cn(!l.ok && "text-[var(--danger-strong)]")}>{l.message}{!l.userId && <em className="ml-1.5 not-italic text-[var(--text-muted)]">· avtomatik</em>}</span>
                </div>
              );
            })}
          </div>
        ) : <p className="text-[12.5px] text-[var(--text-muted)]">Hali amal bajarilmagan</p>}
    </div>
  );
}

// Terminal ulash/boshqarish — SUPER/ASSISTANT admin (Muassasalar). Dizayn: spp-terminal.js (TermUI)
export function TerminalModal({ open, onClose, hospital }: { open: boolean; onClose: () => void; hospital: any }) {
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
  const cnt = (s: string) => T.filter((t) => stateOf(t) === s).length;
  const shown = openId ?? T[0]?.id ?? null;
  const inv = () => { qc.invalidateQueries({ queryKey: ["terminals", hid] }); qc.invalidateQueries({ queryKey: ["terminals-all"] }); };
  const err = (e: any) => toast.error(e?.response?.data?.message || "Xatolik");
  const setR = (id: string, r: Res) => setRes((p) => ({ ...p, [id]: r }));

  const add = useMutation({
    mutationFn: () => hikvisionApi.addTerminal({ hospitalId: hid as string, name: form.name.trim(), devIndex: form.dev.trim(), password: form.pw.trim() || undefined }),
    onSuccess: (r: any) => { inv(); toast.success("Terminal qo‘shildi — endi sinxronlang"); setForm({ name: "", dev: "", pw: "" }); setAdding(false); setOpenId(r?.data?.data?.id ?? r?.data?.id ?? null); },
    onError: (e: any) => { const m = e?.response?.data?.message; if (/devIndex|mavjud|exists/i.test(String(m))) setErrs({ dev: String(m) }); else err(e); },
  });
  const del = useMutation({ mutationFn: (id: string) => hikvisionApi.deleteTerminal(id, hid as string), onSuccess: () => { inv(); toast.success("Terminal uzildi"); }, onError: err });
  const toggle = useMutation({ mutationFn: ({ id, on }: { id: string; on: boolean }) => hikvisionApi.toggleTerminal(id, on, hid as string), onSuccess: () => { inv(); toast.success("Yangilandi"); }, onError: err });
  const reboot = useMutation({
    mutationFn: (t: any) => hikvisionApi.rebootTerminal(t.devIndex),
    onMutate: (t) => setR(t.id, { k: "run", m: "Qayta yoqish buyrug‘i yuborildi — terminal 1–2 daqiqa ishlamaydi" }),
    onSuccess: (_r, t) => { setR(t.id, { k: "ok", m: "Buyruq qabul qilindi · terminal qayta ulanishi kutilmoqda" }); setTimeout(inv, 60_000); },
    onError: (e: any, t) => setR(t.id, { k: "bad", m: e?.response?.data?.message || "Qayta yoqib bo‘lmadi" }),
  });
  const logsInv = (id: string) => qc.invalidateQueries({ queryKey: ["terminal-logs", id] });
  const msg = (e: any, fb: string) => e?.response?.data?.message || fb;
  const ping = async (t: any) => {
    setR(t.id, { k: "run", m: "Gateway orqali terminal so‘ralmoqda…" });
    try {
      const i = await hikvisionApi.terminalInfo(t.id, hid as string);
      setInfo((p) => ({ ...p, [t.id]: i }));
      setR(t.id, i.ok ? { k: "ok", m: `Javob berdi · ${i.latencyMs} ms${i.driftSec != null ? ` · vaqt farqi ${fmtDrift(i.driftSec)}` : ""}` }
        : { k: "bad", m: `Javob yo‘q · ${i.error ?? "terminal javob bermadi"}` });
      inv();
    } catch (e) { setR(t.id, { k: "bad", m: msg(e, "Tekshirib bo‘lmadi") }); }
    logsInv(t.id);
  };
  const fixTime = async (t: any) => {
    setR(t.id, { k: "run", m: "Terminal vaqti server bilan tenglanmoqda…" });
    try {
      const r = await hikvisionApi.terminalSyncTime(t.id, hid as string);
      setInfo((p) => ({ ...p, [t.id]: { ...p[t.id], driftSec: r.driftSec } as TerminalInfo }));
      setR(t.id, { k: "ok", m: `Vaqt to‘g‘rilandi${r.driftSec != null ? ` · farq ${fmtDrift(r.driftSec)}` : ""}` });
    } catch (e) { setR(t.id, { k: "bad", m: msg(e, "Vaqtni o‘zgartirib bo‘lmadi") }); }
    logsInv(t.id);
  };
  const compare = async (t: any) => {
    setR(t.id, { k: "run", m: "Terminaldagi ro‘yxat o‘qilmoqda va tizim bilan solishtirilmoqda…" });
    try {
      const c = await hikvisionApi.terminalCompare(t.id, hid as string);
      setCmp((p) => ({ ...p, [t.id]: c }));
      const n = c.rights.length + c.missing.length + c.noface.length + c.extra.length;
      setR(t.id, n ? { k: "bad", m: `${n} ta nomuvofiqlik topildi — quyida tuzating` } : { k: "ok", m: "Terminal tizim bilan to‘liq mos" });
    } catch (e) { setR(t.id, { k: "bad", m: msg(e, "Solishtirib bo‘lmadi") }); }
    logsInv(t.id);
  };
  const repair = async (t: any, kind: TerminalRepairKind) => {
    if (kind === "extra") {
      const ok = await confirm({ title: "Ortiqcha yozuvlar o‘chirilsinmi?", description: `«${t.name}» terminalidan tizimda faol bo‘lmagan ${cmp[t.id]?.extra.length ?? 0} ta yozuv olib tashlanadi. Bu odamlar terminaldan o‘ta olmaydi.`, confirmLabel: "O‘chirish", tone: "danger" });
      if (!ok) return;
    }
    setR(t.id, { k: "run", m: "Tuzatish yuborilmoqda…" });
    try {
      const r = await hikvisionApi.terminalRepair(t.id, hid as string, kind);
      setR(t.id, { k: r.failed.length ? "bad" : "ok", m: `${r.queued} ta navbatga qo‘yildi${r.removed ? `, ${r.removed} ta o‘chirildi` : ""}${r.failed.length ? `, ${r.failed.length} ta xato` : ""} · yetkazilishi quyidagi «yuklash holati»da` });
      setCmp((p) => { const c = p[t.id]; return c ? { ...p, [t.id]: { ...c, [kind]: [] } } : p; });
      qc.invalidateQueries({ queryKey: ["person-deliveries", hid] });
    } catch (e) { setR(t.id, { k: "bad", m: msg(e, "Tuzatib bo‘lmadi") }); }
    logsInv(t.id);
  };
  const backfill = async (t: any) => {
    const ok = await confirm({ title: "O‘tishlar terminal xotirasidan yuklansinmi?", description: `«${t.name}» terminalida oxirgi 24 soatda qayd etilgan, lekin tizimga yetib kelmagan kelish-ketishlar davomatga qo‘shiladi. Avval kelganlari takrorlanmaydi.`, confirmLabel: "Yuklash", tone: "primary" });
    if (!ok) return;
    setR(t.id, { k: "run", m: "Terminal jurnali o‘qilmoqda…" });
    try {
      const r = await hikvisionApi.terminalBackfill(t.id, hid as string);
      setR(t.id, { k: "ok", m: `${r.found} ta o‘tish topildi: ${r.imported} tasi davomatga qo‘shildi, ${r.duplicate} tasi avval bor edi${r.skipped ? `, ${r.skipped} tasi o‘tkazib yuborildi` : ""}` });
    } catch (e) { setR(t.id, { k: "bad", m: msg(e, "Yuklab bo‘lmadi") }); }
    logsInv(t.id);
  };
  const submit = () => {
    const e: typeof errs = {};
    if (!form.name.trim()) e.name = "Nomini kiriting";
    if (!UUID.test(form.dev.trim())) e.dev = "UUID formatida kiriting";
    setErrs(e);
    if (!Object.keys(e).length) add.mutate();
  };
  const startSync = async () => {
    const ok = await confirm({ title: "Terminal sinxronizatsiyasi boshlansinmi?", description: `«${hospital?.name}» muassasasidagi barcha faol xodimlar terminallarga yuboriladi. Jarayon serverda davom etadi — oynani yopsangiz ham bo‘ladi.`, confirmLabel: "Boshlash", tone: "warning" });
    if (ok) sync.start();
  };
  const pct = job && job.units ? Math.round((job.done / job.units) * 100) : 0;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ui-dialog-backdrop" />
        <DialogPrimitive.Content className="ui-dialog-panel !flex !max-h-[92vh] !max-w-[980px] !flex-col !p-0">
          <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
            <div><DialogPrimitive.Title className="text-[17px] font-semibold">Terminallar</DialogPrimitive.Title>
              <DialogPrimitive.Description className="text-[12.5px] text-[var(--text-muted)]">{hospital?.name} · {hospital?.code} · Hikvision Device Gateway</DialogPrimitive.Description></div>
            <DialogPrimitive.Close aria-label="Yopish" className="grid h-9 w-9 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)]"><X className="h-4 w-4" /></DialogPrimitive.Close>
          </div>

          <div className="flex flex-col gap-3.5 overflow-y-auto px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-x-[18px] gap-y-2 text-[13px] text-[var(--text-muted)]">
                <span><b className="font-semibold tabular-nums text-[var(--text-primary)]">{T.length}</b> terminal</span>
                {([["on", "onlayn", "bg-[var(--success)]"], ["off", "uzilgan", "bg-[var(--danger)]"], ["dis", "nofaol", "bg-[var(--border-strong)]"]] as const).map(([k, l, c]) => (
                  <span key={k}><i className={cn("mr-1.5 inline-block h-2 w-2 rounded-full align-[1px]", c)} /><b className="font-semibold tabular-nums text-[var(--text-primary)]">{cnt(k)}</b> {l}</span>
                ))}
                {job?.finishedAt && <span>Oxirgi sinxronlash: <b className="font-semibold text-[var(--text-primary)]">{dt(job.finishedAt)}</b></span>}
              </div>
              <div className="flex gap-2">
                <SmBtn onClick={() => { setAdding((v) => !v); setErrs({}); }}>{adding ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}{adding ? "Bekor" : "Terminal qo‘shish"}</SmBtn>
                <button type="button" onClick={() => void startSync()} disabled={sync.running || !T.length}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[10px] bg-[var(--brand)] px-3 text-[12.5px] font-semibold text-white hover:brightness-95 disabled:opacity-45">
                  <RefreshCw className={cn("h-4 w-4", sync.running && "animate-spin")} />{sync.running ? "Sinxronlanmoqda…" : "Sinxronlash"}
                </button>
              </div>
            </div>

            {job && (job.state === "RUNNING" || sync.running) && (
              <div className="flex flex-col gap-3 rounded-2xl bg-[var(--bg-soft)] p-4">
                <div className="flex justify-between text-[13px]"><b className="font-semibold">«{hospital?.name}» xodimlari va yuz rasmlari terminallarga yuborilmoqda</b><span className="tabular-nums">{pct}%</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--border)]"><i className="block h-full animate-pulse rounded-full bg-[var(--brand)] transition-[width] duration-300" style={{ width: `${pct}%` }} /></div>
                <span className="text-xs text-[var(--text-muted)]">Jarayon serverda davom etadi — oynani yopsangiz ham bo‘ladi.</span>
              </div>
            )}

            {adding && (
              <form className="grid grid-cols-1 gap-3 rounded-2xl bg-[var(--bg-soft)] p-3.5 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
                <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">Terminal nomi
                  <input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Masalan: Kirish terminali" className={cn("input-field font-normal", errs.name && "!border-[var(--danger)]")} />
                  {errs.name && <span className="text-xs font-normal text-[var(--danger-strong)]">{errs.name}</span>}
                </label>
                <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">devIndex (Gateway UUID)
                  <input value={form.dev} onChange={(e) => setForm({ ...form, dev: e.target.value })} placeholder="8F3A21C4-0D9E-4B7A-9C11-…" className={cn("input-field font-mono font-normal", errs.dev && "!border-[var(--danger)]")} />
                  {errs.dev ? <span className="text-xs font-normal text-[var(--danger-strong)]">{errs.dev}</span> : <span className="text-[11.5px] font-normal text-[var(--text-muted)]">Gateway Web UI → Device Management’da ko‘rinadi</span>}
                </label>
                <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">Terminal paroli <span className="font-normal text-[var(--text-muted)]">(ixtiyoriy)</span>
                  <input type="password" autoComplete="new-password" value={form.pw} onChange={(e) => setForm({ ...form, pw: e.target.value })} className="input-field font-normal" />
                </label>
                <div className="flex items-end justify-end">
                  <button type="submit" disabled={add.isPending} className="btn-primary">{add.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlugZap className="h-4 w-4" />}{add.isPending ? "Gateway tekshirilmoqda…" : "Gateway’dan tekshirib qo‘shish"}</button>
                </div>
              </form>
            )}

            {tq.isLoading ? [0, 1].map((i) => <div key={i} className="h-[74px] animate-pulse rounded-[18px] bg-[var(--bg-soft)]" />)
              : T.length ? (
                <div className="flex flex-col gap-2.5">
                  {T.map((t) => {
                    const s = stateOf(t), op = shown === t.id, r = res[t.id], online = s === "on";
                    return (
                      <div key={t.id} className={cn("rounded-[18px] border transition-[border-color,box-shadow]", op ? "border-[color-mix(in_oklch,var(--brand)_40%,var(--border))] shadow-[0_8px_24px_-16px_oklch(40%_.08_200/.5)]" : "border-[var(--border)]")}>
                        <div role="button" tabIndex={0} aria-expanded={op} onClick={() => setOpenId(op ? "" : t.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpenId(op ? "" : t.id); } }}
                          className="grid cursor-pointer grid-cols-[44px_minmax(0,1fr)_auto_28px] items-center gap-3.5 p-3.5">
                          <span className="relative grid h-11 w-11 place-items-center rounded-[14px] bg-[var(--bg-soft)]">
                            <ScanFace className="h-5 w-5" /><i className={cn("absolute -bottom-[3px] -right-[3px] h-3 w-3 rounded-full shadow-[0_0_0_3px_var(--bg-card)]", DOT[s])} />
                          </span>
                          <div className="min-w-0">
                            <b className="block truncate font-semibold">{t.name}</b>
                            <span className="block truncate font-mono text-[11.5px] text-[var(--text-muted)]">{t.devIndex}</span>
                            <div className={cn("mt-0.5 truncate text-xs", TXT[s])}>{s === "dis" ? "Nofaol" : formatTerminalConnectivity(t)}</div>
                          </div>
                          <Switch on={!!t.isActive} label={`${t.name} faol`} disabled={toggle.isPending} onClick={() => toggle.mutate({ id: t.id, on: !t.isActive })} />
                          <ChevronDown className={cn("h-4 w-4 text-[var(--text-muted)] transition-transform duration-200", op && "rotate-180")} />
                        </div>
                        {op && (
                          <div className="oc-detail flex flex-col gap-3.5 px-4 pb-4">
                            <div className="grid grid-cols-2 gap-x-[18px] gap-y-2.5 rounded-[14px] bg-[var(--bg-soft)] px-3.5 py-3 text-[12.5px] md:grid-cols-4">
                              <div><span className="block text-[11.5px] text-[var(--text-muted)]">Holat</span><b className={cn("font-semibold", TXT[s])}>{s === "on" ? "Onlayn" : s === "off" ? "Aloqa yo‘q" : "Nofaol"}</b></div>
                              <div><span className="block text-[11.5px] text-[var(--text-muted)]">Oxirgi aloqa</span><b className="font-semibold">{dt(t.lastSeenAt)}</b></div>
                              <div><span className="block text-[11.5px] text-[var(--text-muted)]">Tekshirilgan</span><b className="font-semibold">{dt(t.statusCheckedAt)}</b></div>
                              <div><span className="block text-[11.5px] text-[var(--text-muted)]">Qo‘shilgan</span><b className="font-semibold">{dt(t.createdAt)}</b></div>
                              <div><span className="block text-[11.5px] text-[var(--text-muted)]">Model</span><b className="font-semibold">{info[t.id]?.model ?? t.model ?? "—"}</b></div>
                              <div><span className="block text-[11.5px] text-[var(--text-muted)]">Seriya raqami</span><b className="break-all font-mono font-semibold">{info[t.id]?.serialNumber ?? t.serialNumber ?? "—"}</b></div>
                              <div><span className="block text-[11.5px] text-[var(--text-muted)]">Proshivka</span><b className="font-semibold">{info[t.id]?.firmwareVersion ?? t.firmwareVersion ?? "—"}</b></div>
                              <div><span className="block text-[11.5px] text-[var(--text-muted)]">O‘tishlar yuklangan</span><b className="font-semibold">{dt(t.lastBackfillAt)}</b></div>
                              <div className="col-span-full"><span className="block text-[11.5px] text-[var(--text-muted)]">devIndex (Gateway UUID)</span>
                                <b className="break-all font-mono font-semibold">{t.devIndex}</b>
                                <button type="button" aria-label="Nusxa olish" className="ml-1 align-[-2px] text-[var(--text-muted)] hover:text-[var(--text-primary)]" onClick={() => { void navigator.clipboard?.writeText(t.devIndex); toast.success("devIndex nusxalandi"); }}><Copy className="h-[13px] w-[13px]" /></button>
                              </div>
                            </div>
                            {s === "off" && (
                              <div className="rounded-[14px] border border-dashed border-[color-mix(in_oklch,var(--danger)_45%,var(--border))] px-3.5 py-3 text-[13px]">
                                <b className="mb-1 block font-semibold">{t.offlineSince ? `${ago(t.offlineSince)}dan beri Gateway bilan aloqa yo‘q` : "Gateway bilan aloqa yo‘q"}</b>
                                Bu vaqtda terminal o‘tishlarni o‘z xotirasida saqlaydi.
                                <ul className="mt-1.5 list-disc pl-[18px] text-[12.5px] text-[var(--text-muted)]">
                                  <li>Terminal quvvati va tarmoq kabelini tekshiring</li><li>Gateway → Device Management’da ISUP holatini ko‘ring</li><li>So‘ng «Aloqani tekshirish»ni bosing</li>
                                </ul>
                              </div>
                            )}
                            {info[t.id]?.ok && (() => {
                              const i = info[t.id], c = cmp[t.id], warn = Math.abs(i.driftSec ?? 0) >= 60;
                              return (
                                <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
                                  <div className="rounded-[14px] border border-[var(--border)] px-3.5 py-3"><small className="block text-[11.5px] text-[var(--text-muted)]">Xodimlar terminalda</small><b className="text-[17px] font-semibold tabular-nums">{i.persons ?? "—"}{c && <em className="ml-1 text-[13px] font-medium not-italic text-[var(--text-muted)]">/ {c.expected} faol</em>}</b></div>
                                  <div className="rounded-[14px] border border-[var(--border)] px-3.5 py-3"><small className="block text-[11.5px] text-[var(--text-muted)]">Javob vaqti</small><b className="text-[17px] font-semibold tabular-nums">{i.latencyMs} ms</b></div>
                                  <div className={cn("rounded-[14px] border px-3.5 py-3", warn ? "border-[var(--warning)] bg-[var(--warning-soft)]" : "border-[var(--border)]")}>
                                    <small className="block text-[11.5px] text-[var(--text-muted)]">Vaqt farqi (server bilan)</small>
                                    <b className={cn("text-[17px] font-semibold tabular-nums", warn && "text-[var(--warning-strong)]")}>{i.driftSec == null ? "—" : fmtDrift(i.driftSec)}</b>
                                    {i.driftSec != null && (warn && online
                                      ? <button type="button" onClick={() => void fixTime(t)} className="block text-[12px] font-semibold text-[var(--brand-strong)] hover:underline">To‘g‘rilash →</button>
                                      : <small className="block text-[11.5px] text-[var(--text-muted)]">me’yorda</small>)}
                                  </div>
                                </div>
                              );
                            })()}
                            <div className="flex flex-wrap items-center gap-2">
                              <SmBtn onClick={() => void ping(t)} disabled={!t.isActive || r?.k === "run"}><Activity className="h-4 w-4" />Aloqani tekshirish</SmBtn>
                              <SmBtn onClick={() => void compare(t)} disabled={!online || r?.k === "run"}><GitCompare className="h-4 w-4" />Tizim bilan solishtirish</SmBtn>
                              <SmBtn onClick={() => void fixTime(t)} disabled={!online || r?.k === "run"}><Clock3 className="h-4 w-4" />Vaqtni to‘g‘rilash</SmBtn>
                              <SmBtn onClick={() => void backfill(t)} disabled={!online || r?.k === "run"} title="Uzilish paytida terminal saqlagan o‘tishlarni davomatga qo‘shish"><Download className="h-4 w-4" />O‘tishlarni yuklash</SmBtn>
                              <span className="flex-1" />
                              <SmBtn disabled={!online || reboot.isPending}
                                onClick={() => void confirm({ title: "Terminal qayta yoqilsinmi?", description: `«${t.name}» taxminan 1–2 daqiqa ishlamaydi. Bu vaqtdagi o‘tishlar terminal xotirasida saqlanadi.`, confirmLabel: "Qayta yoqish", tone: "warning" }).then((ok) => ok && reboot.mutate(t))}>
                                <Power className="h-4 w-4" />Qayta yoqish
                              </SmBtn>
                              <SmBtn className="!border-transparent !bg-transparent text-[var(--danger-strong)] hover:!bg-[var(--danger-soft)]" disabled={del.isPending}
                                onClick={() => void confirm({ title: "Terminal uzilsinmi?", description: `«${t.name}» «${hospital?.name}» muassasasidan uziladi. Terminal qurilmasidagi mavjud ma’lumotlar avtomatik o‘chirilmaydi.`, confirmLabel: "Uzish", tone: "danger" }).then((ok) => ok && del.mutate(t.id))}>
                                <Trash2 className="h-4 w-4" />Uzish
                              </SmBtn>
                            </div>
                            {r && (
                              <div className={cn("flex items-center gap-2.5 rounded-[12px] px-3.5 py-2.5 text-[13px]",
                                r.k === "ok" ? "bg-[var(--success-soft)] text-[var(--success-strong)]" : r.k === "bad" ? "bg-[var(--danger-soft)] text-[var(--danger-strong)]" : "bg-[var(--bg-soft)]")}>
                                {r.k === "ok" ? <CheckCircle2 className="h-4 w-4 flex-shrink-0" /> : r.k === "bad" ? <AlertCircle className="h-4 w-4 flex-shrink-0" /> : <Loader2 className="h-4 w-4 flex-shrink-0 animate-spin" />}{r.m}
                              </div>
                            )}
                            {cmp[t.id] && (() => {
                              const c = cmp[t.id];
                              return (
                                <div className="rounded-[14px] border border-[var(--border)] px-3.5 py-3">
                                  <h4 className="mb-2.5 flex flex-wrap items-center gap-2 text-[13px] font-semibold"><GitCompare className="h-4 w-4" />Tizim ↔ terminal solishtiruvi
                                    <span className="ml-auto text-[12px] font-normal text-[var(--text-muted)]">{dt(c.checkedAt)} · {c.expected} faol xodim · terminalda {c.onTerminal}</span></h4>
                                  <div className="flex flex-col">
                                    {CMP_ROWS.map(([k, w, h, d, a]) => {
                                      const n = c[k].length;
                                      return (
                                        <div key={k} className="grid grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-3 border-t border-[var(--border)] py-2.5 first:border-t-0">
                                          <span className={cn("grid h-[30px] w-[30px] place-items-center rounded-[10px] text-[13px] font-bold tabular-nums",
                                            !n ? "bg-[var(--success-soft)] text-[var(--success-strong)]" : w ? "bg-[var(--warning-soft)] text-[var(--warning-strong)]" : "bg-[var(--bg-soft)]")}>{n || <Check className="h-4 w-4" />}</span>
                                          <div className="min-w-0"><b className="block text-[13px] font-semibold">{h}</b>
                                            <p className="truncate text-[12px] text-[var(--text-muted)]" title={n ? c[k].map((x) => x.name || x.employeeNo).join(", ") : undefined}>{n ? `${d} · ${c[k].slice(0, 3).map((x) => x.name || x.employeeNo).join(", ")}${n > 3 ? ` va yana ${n - 3}` : ""}` : "Muammo yo‘q"}</p></div>
                                          {n > 0 && <SmBtn onClick={() => void repair(t, k)} disabled={r?.k === "run"} className={cn(k === "rights" && "!border-[var(--brand)] !bg-[var(--brand)] !text-white")}>{a}</SmBtn>}
                                        </div>
                                      );
                                    })}
                                    {c.missingNoPhoto.length > 0 && (
                                      <p className="border-t border-[var(--border)] pt-2.5 text-[12px] text-[var(--text-muted)]">
                                        Yana <b className="text-[var(--text-primary)]">{c.missingNoPhoto.length}</b> faol xodimning profil rasmi yo‘q — terminalga yuborish uchun avval rasm yuklang: {c.missingNoPhoto.slice(0, 3).map((x) => x.name).join(", ")}{c.missingNoPhoto.length > 3 ? "…" : ""}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              );
                            })()}
                            {hid && <TerminalLogList id={t.id} hid={hid} />}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center px-5 py-10 text-center text-[13px] text-[var(--text-muted)]"><Cpu className="mb-2 h-8 w-8 opacity-60" />Hali terminal ulanmagan</div>
              )}

            <div className="border-t border-dashed border-[var(--border)] pt-3.5">
              <h4 className="mb-2 flex items-center gap-2 text-[13px] font-semibold"><Send className="h-4 w-4" />Terminalga yuklash holati<span className="ml-auto font-normal text-[var(--text-muted)]">xodim yuz rasmlari yetkazilishi</span></h4>
              <PersonDeliveryStatus hospitalId={hid} job={job} />
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
