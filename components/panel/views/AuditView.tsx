/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { t, useT } from "@/lib/i18n";
import { Fragment, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { toast } from "sonner";
import {
  Calculator, Check, CheckCheck, Database, Download, Eraser, FileText, FileUp, History, Image, KeyRound, LogIn, LogOut, Pencil, Plus, RefreshCw, Search,
  ShieldAlert, Trash2, UserPlus, UserX, X,
} from "lucide-react";
import { auditLogsApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Ava, Pager, Pill, ROLE } from "@/components/panel/ui";

type Rec = { id: string; userId?: string | null; hospitalId?: string | null; action: string; entity: string; entityId?: string | null; details?: Record<string, unknown> | null; ip?: string | null; createdAt: string;
  user?: { id: string; username: string; role: string; fullName?: string | null } | null; hospital?: { id: string; name: string; code: string } | null };
const AL = (): Record<string, [string, React.ElementType, "" | "ok" | "bad" | "chg"]> => ({
  LOGIN: [t("m.pv3.1"), LogIn, ""], LOGIN_FAILED: [t("m.pv3.2"), ShieldAlert, "bad"], LOGOUT: [t("m.pv3.3"), LogOut, ""], REGISTER: [t("m.pv3.4"), UserPlus, "ok"],
  CREATE: [t("m.pv3.5"), Plus, "ok"], UPDATE: [t("m.pv3.6"), Pencil, "chg"], UPDATE_PHOTO: [t("m.pv3.7"), Image, "chg"], DELETE: [t("m.pv3.8"), Trash2, "bad"],
  FIRE: [t("m.pv3.9"), UserX, "bad"], IMPORT_CSV: [t("m.pv3.10"), FileUp, ""], GENERATE: [t("m.pv3.11"), Calculator, ""], APPROVE: [t("m.pv3.12"), CheckCheck, "ok"],
  EXPORT: [t("m.pv3.13"), Download, ""], CHANGE_PASSWORD: [t("m.pv3.14"), KeyRound, "chg"], CLEAR_LOGS: [t("m.pv3.15"), Eraser, "bad"],
});
const EL = (): Record<string, string> => ({
  User: t("m.pv3.16"), Employee: t("m.pv3.17"), Hospital: t("m.pv3.18"), PayrollRecord: t("m.pv3.19"), Payment: t("m.pv3.20"), AttendanceRecord: t("m.pv3.21"),
  Schedule: t("m.pv3.22"), Department: t("m.pv3.23"), Position: t("m.pv3.24"), TrialLead: "LEAD", AuditLog: t("m.pv3.25"),
});
const TONE: Record<string, string> = { "": "text-[var(--text-primary)]", ok: "text-[var(--success-strong)]", bad: "text-[var(--danger-strong)]", chg: "text-[var(--warning-strong)]" };
const DANGER = ["LOGIN_FAILED", "DELETE", "FIRE", "CLEAR_LOGS"];
const LIMIT = 20;
const tz = (v: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Tashkent", ...o }).format(new Date(v));

export function AuditView() {
  useT();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [action, setAction] = useState("");
  const [entity, setEntity] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState({ search: "", ip: "", from: "", to: "" });
  const [flt, setFlt] = useState(draft);
  useEffect(() => { const tx = setTimeout(() => { setFlt(draft); setPage(1); }, 400); return () => clearTimeout(tx); }, [draft]);
  const [clearOpen, setClearOpen] = useState(false);
  const [days, setDays] = useState(90);

  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["panel-audit", action, entity, flt, page],
    queryFn: () => auditLogsApi.list({ action: action || undefined, entity: entity || undefined, search: flt.search || undefined, ip: flt.ip || undefined, from: flt.from ? new Date(`${flt.from}T00:00:00+05:00`).toISOString() : undefined, to: flt.to ? new Date(`${flt.to}T23:59:59.999+05:00`).toISOString() : undefined, page, limit: LIMIT }),
    placeholderData: (p) => p,
  });
  // Audit yozuvida faqat ID'lar bor — ism/rol va muassasa kodi ro'yxatlardan ulanadi
  const R: Rec[] = (data as any)?.records ?? [];
  const total = Number((data as any)?.total ?? 0), pages = Number((data as any)?.pages ?? 1);
  const danger = R.filter((r) => DANGER.includes(r.action)).length;

  const clear = useMutation({
    mutationFn: (d: number) => auditLogsApi.clearOldLogs(d),
    onSuccess: (r: { deleted?: number }) => { toast.success(t("m.pv3.26", { v1: r.deleted ?? 0 })); setClearOpen(false); setPage(1); qc.invalidateQueries({ queryKey: ["panel-audit"] }); },
    onError: () => toast.error(t("m.pv3.27")),
  });

  return (
    <>
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {([[t("m.pv3.28"), isLoading ? "—" : total, Database], [t("m.pv3.29"), `${page} / ${pages || 1}`, FileText], [t("m.pv3.30"), danger, ShieldAlert]] as const).map(([l, v, I], j) => (
          <div key={l} className={cn("card oc-row flex flex-col gap-2 px-4 py-3.5", j === 2 && danger && "!border-[color-mix(in_oklch,var(--danger)_35%,var(--border))]")} style={{ animationDelay: `${j * 40}ms` }}>
            <span className="flex items-center justify-between text-[12.5px] font-medium text-[var(--text-muted)]">{l}<I className="h-4 w-4" /></span>
            <b className={cn("text-[26px] font-semibold leading-none tracking-[-.02em] tabular-nums", j === 2 && danger && "text-[var(--danger-strong)]")}>{v}</b>
          </div>
        ))}
      </section>

      <section className="card oc-row flex flex-wrap items-center gap-2.5 px-3.5 py-3" style={{ animationDelay: "80ms" }}>
        <select value={action} onChange={(e) => { setAction(e.target.value); setPage(1); setOpen(null); }} aria-label={t("m.pv3.31")} className="input-field !w-auto">
          <option value="">{t("m.pv3.32")}</option>{Object.entries(AL()).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}
        </select>
        <select value={entity} onChange={(e) => { setEntity(e.target.value); setPage(1); setOpen(null); }} aria-label={t("m.pv3.33")} className="input-field !w-auto">
          <option value="">{t("m.pv3.34")}</option>{Object.entries(EL()).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <div className="relative min-w-[180px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input value={draft.search} onChange={(e) => setDraft({ ...draft, search: e.target.value })} placeholder={t("m.pv3.35")} aria-label={t("m.pv3.36")} className="input-field !pl-10" />
        </div>
        <input value={draft.ip} onChange={(e) => setDraft({ ...draft, ip: e.target.value })} placeholder={t("m.pv3.37")} aria-label="IP" className="input-field !w-[130px] font-mono" />
        <input type="date" value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} aria-label={t("m.pv3.38")} className="input-field !w-auto" />
        <input type="date" value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} aria-label={t("m.pv3.39")} className="input-field !w-auto" />
        {(action || entity || Object.values(draft).some(Boolean)) && (
          <button type="button" onClick={() => { setAction(""); setEntity(""); setDraft({ search: "", ip: "", from: "", to: "" }); setPage(1); }} className="inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]"><X className="h-4 w-4" />{t("m.pv3.40")}</button>
        )}
        <button type="button" onClick={() => void refetch()} disabled={isFetching} aria-label={t("m.pv3.41")} className="grid h-10 w-10 place-items-center rounded-[12px] border border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--bg-soft)]"><RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} /></button>
        <button type="button" onClick={() => setClearOpen(true)} className="btn-secondary !min-h-10 !text-[13px]"><Trash2 className="h-4 w-4 text-[var(--danger)]" />{t("m.pv3.42")}</button>
      </section>

      <section className="card oc-row overflow-hidden" style={{ animationDelay: "120ms" }}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead><tr className="border-b border-[var(--border)] text-xs font-semibold text-[var(--text-muted)]">
              {[t("m.pv3.43"), t("m.pv3.16"), t("m.pv3.31"), t("m.pv3.33"), t("m.pv3.18"), t("m.pv3.44")].map((tx) => <th key={tx} className="whitespace-nowrap px-[18px] py-3">{tx}</th>)}
            </tr></thead>
            <tbody>
              {isLoading ? [0, 1, 2, 3, 4].map((i) => <tr key={i}><td colSpan={6} className="px-[18px] py-2"><div className="h-10 animate-pulse rounded-[10px] bg-[var(--bg-soft)]" /></td></tr>)
                : isError ? <tr><td colSpan={6} className="px-5 py-12 text-center text-[13px] text-[var(--danger-strong)]">{t("m.pv3.45")} <button type="button" className="font-semibold underline" onClick={() => void refetch()}>{t("m.pv3.46")}</button></td></tr>
                : R.length ? R.map((r, i) => {
                  const A = AL()[r.action] ?? [r.action, History, ""], AIcon = A[1], u = r.user, h = r.hospital; // backend nomlar bilan qaytaradi
                  const name = u?.fullName || u?.username || (r.details?.username as string) || (r.userId ? `${r.userId.slice(0, 8)}…` : t("m.x.system"));
                  const isOpen = open === r.id, det = r.details && Object.keys(r.details).length > 0;
                  return (
                    <Fragment key={r.id}>
                      <tr className={cn("oc-row border-b border-[var(--border)] hover:bg-[var(--bg-soft)]", isOpen && "border-b-0 bg-[var(--bg-soft)]")} style={{ animationDelay: `${i * 15}ms` }}>
                        <td className="px-[18px] py-2.5"><b className="block font-semibold tabular-nums">{tz(r.createdAt, { hour: "2-digit", minute: "2-digit" })}</b><small className="text-xs tabular-nums text-[var(--text-muted)]">{tz(r.createdAt, { day: "2-digit", month: "2-digit", year: "numeric" })}</small></td>
                        <td className="px-[18px] py-2.5"><div className="flex items-center gap-2.5"><Ava name={name} size={28} /><div className="min-w-0"><b className="block truncate text-[13px] font-semibold">{name}</b>
                          {u?.role && <Pill className={cn("!px-[7px] !py-px !text-[10px]", ROLE[u.role]?.[1])}>{ROLE[u.role]?.[0] ?? u.role}</Pill>}</div></div></td>
                        <td className="px-[18px] py-2.5"><span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-semibold", TONE[A[2]])}><AIcon className="h-4 w-4" />{A[0]}</span></td>
                        <td className="px-[18px] py-2.5"><span className="font-medium">{EL()[r.entity] ?? r.entity}</span>{r.entityId && <div className="font-mono text-xs text-[var(--text-muted)]" title={r.entityId}>{r.entityId.slice(0, 12)}</div>}</td>
                        <td className="px-[18px] py-2.5 text-[13px] text-[var(--text-muted)]">{h ? <span className="font-mono">{h.code}</span> : r.hospitalId ? "—" : t("m.pv3.47")}</td>
                        <td className="px-[18px] py-2.5">{det || r.ip ? (
                          <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.id)} className="rounded-[9px] px-2.5 py-1 text-[12.5px] font-semibold text-[var(--brand-strong)] hover:bg-[var(--brand-soft)]">{isOpen ? t("m.pv3.48") : t("m.pv3.49")}</button>
                        ) : <span className="text-[13px] text-[var(--text-muted)]">—</span>}</td>
                      </tr>
                      {isOpen && (
                        <tr className="border-b border-[var(--border)] bg-[var(--bg-soft)]"><td colSpan={6} className="px-[18px] pb-3">
                          <pre className="max-h-64 overflow-auto rounded-[12px] bg-[var(--bg-card)] p-3 font-mono text-xs leading-relaxed">{JSON.stringify({ ...(r.details ?? {}), ip: r.ip, entityId: r.entityId }, null, 2)}</pre>
                        </td></tr>
                      )}
                    </Fragment>
                  );
                }) : <tr><td colSpan={6}><div className="flex flex-col items-center px-5 py-14 text-center text-[13px] text-[var(--text-muted)]"><History className="mb-2 h-8 w-8 opacity-60" />{t("m.pv3.50")}</div></td></tr>}
            </tbody>
          </table>
        </div>
        <Pager page={page} pages={pages || 1} total={total} onGo={(p) => { setPage(p); setOpen(null); }} />
      </section>

      {clearOpen && (
        <DialogPrimitive.Root open onOpenChange={(o) => !o && setClearOpen(false)}>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="ui-dialog-backdrop" />
            <DialogPrimitive.Content className="ui-dialog-panel !flex !max-w-[420px] !flex-col !p-0">
              <div className="flex flex-col items-start gap-2.5 px-5 pb-2 pt-6">
                <span className="grid h-11 w-11 place-items-center rounded-[14px] bg-[var(--danger-soft)] text-[var(--danger-strong)]"><Trash2 className="h-5 w-5" /></span>
                <DialogPrimitive.Title className="text-[17px] font-semibold">{t("m.pv3.42")}</DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-[13.5px] leading-relaxed text-[var(--text-muted)]">{t("m.pv3.51")} <b className="text-[var(--text-primary)]">{t("m.pv3.53")}</b>{t("m.pv3.52")}</DialogPrimitive.Description>
              </div>
              <div className="flex flex-col gap-1.5 px-5 py-3">
                {[30, 60, 90, 180].map((d) => (
                  <label key={d} className={cn("flex cursor-pointer items-center gap-3 rounded-[14px] border p-3 hover:bg-[var(--bg-soft)]", days === d ? "border-[var(--brand)]" : "border-[var(--border)]")}>
                    <input type="radio" name="od" checked={days === d} onChange={() => setDays(d)} className="h-[18px] w-[18px] accent-[var(--brand)]" /><b className="font-semibold">{t("m.pv3.54", { d })}</b>
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2.5 border-t border-[var(--border)] px-5 py-3.5">
                <DialogPrimitive.Close className="btn-secondary">{t("m.pv3.55")}</DialogPrimitive.Close>
                <button type="button" disabled={clear.isPending} onClick={() => clear.mutate(days)} className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--danger)] px-4 text-sm font-semibold text-white hover:brightness-105 disabled:opacity-60">
                  {clear.isPending ? t("m.pv3.56") : <><Check className="h-4 w-4" />{t("m.pv3.8")}</>}
                </button>
              </div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
      )}
    </>
  );
}
