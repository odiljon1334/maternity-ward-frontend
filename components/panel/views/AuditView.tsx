/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { Fragment, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { toast } from "sonner";
import {
  Calculator, Check, CheckCheck, Database, Download, Eraser, FileText, FileUp, History, Image, KeyRound, LogIn, LogOut, Pencil, Plus, RefreshCw, Search,
  ShieldAlert, Trash2, UserPlus, UserX, X,
} from "lucide-react";
import { auditLogsApi, hospitalsApi, usersApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Ava, Pager, Pill, ROLE } from "@/components/panel/ui";

type Rec = { id: string; userId?: string | null; hospitalId?: string | null; action: string; entity: string; entityId?: string | null; details?: Record<string, unknown> | null; ip?: string | null; createdAt: string };
const AL: Record<string, [string, React.ElementType, "" | "ok" | "bad" | "chg"]> = {
  LOGIN: ["Kirish", LogIn, ""], LOGIN_FAILED: ["Kirish xatosi", ShieldAlert, "bad"], LOGOUT: ["Chiqish", LogOut, ""], REGISTER: ["Ro‘yxatdan o‘tkazish", UserPlus, "ok"],
  CREATE: ["Yaratish", Plus, "ok"], UPDATE: ["Tahrirlash", Pencil, "chg"], UPDATE_PHOTO: ["Rasmni yangilash", Image, "chg"], DELETE: ["O‘chirish", Trash2, "bad"],
  FIRE: ["Ishdan bo‘shatish", UserX, "bad"], IMPORT_CSV: ["CSV import", FileUp, ""], GENERATE: ["Hisoblash", Calculator, ""], APPROVE: ["Tasdiqlash", CheckCheck, "ok"],
  EXPORT: ["Eksport", Download, ""], CHANGE_PASSWORD: ["Parolni o‘zgartirish", KeyRound, "chg"], CLEAR_LOGS: ["Loglarni tozalash", Eraser, "bad"],
};
const EL: Record<string, string> = {
  User: "Foydalanuvchi", Employee: "Xodim", Hospital: "Muassasa", PayrollRecord: "Ish haqi", Payment: "To‘lov", AttendanceRecord: "Davomat",
  Schedule: "Grafik", Department: "Bo‘lim", Position: "Lavozim", TrialLead: "LEAD", AuditLog: "Audit log",
};
const TONE: Record<string, string> = { "": "text-[var(--text-primary)]", ok: "text-[var(--success-strong)]", bad: "text-[var(--danger-strong)]", chg: "text-[var(--warning-strong)]" };
const DANGER = ["LOGIN_FAILED", "DELETE", "FIRE", "CLEAR_LOGS"];
const LIMIT = 20;
const tz = (v: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Tashkent", ...o }).format(new Date(v));

export function AuditView() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [action, setAction] = useState("");
  const [entity, setEntity] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState({ search: "", ip: "", from: "", to: "" });
  const [flt, setFlt] = useState(draft);
  useEffect(() => { const t = setTimeout(() => { setFlt(draft); setPage(1); }, 400); return () => clearTimeout(t); }, [draft]);
  const [clearOpen, setClearOpen] = useState(false);
  const [days, setDays] = useState(90);

  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["panel-audit", action, entity, flt, page],
    queryFn: () => auditLogsApi.list({ action: action || undefined, entity: entity || undefined, search: flt.search || undefined, ip: flt.ip || undefined, from: flt.from || undefined, to: flt.to || undefined, page, limit: LIMIT }),
    placeholderData: (p) => p,
  });
  // Audit yozuvida faqat ID'lar bor — ism/rol va muassasa kodi ro'yxatlardan ulanadi
  const usersQ = useQuery({ queryKey: ["audit-users"], queryFn: () => usersApi.list({ limit: 500 }), staleTime: 300_000 });
  const hospQ = useQuery({ queryKey: ["hospitals"], queryFn: () => hospitalsApi.list(), staleTime: 300_000 });
  const uById = useMemo(() => new Map((((usersQ.data as any)?.data ?? []) as any[]).map((u) => [u.id, u])), [usersQ.data]);
  const hById = useMemo(() => new Map(((hospQ.data as any[]) ?? []).map((h) => [h.id, h])), [hospQ.data]);
  const R: Rec[] = (data as any)?.records ?? [];
  const total = Number((data as any)?.total ?? 0), pages = Number((data as any)?.pages ?? 1);
  const danger = R.filter((r) => DANGER.includes(r.action)).length;

  const clear = useMutation({
    mutationFn: (d: number) => auditLogsApi.clearOldLogs(d),
    onSuccess: (r: { deleted?: number }) => { toast.success(`${r.deleted ?? 0} ta yozuv o‘chirildi`); setClearOpen(false); setPage(1); qc.invalidateQueries({ queryKey: ["panel-audit"] }); },
    onError: () => toast.error("Audit yozuvlarini tozalab bo‘lmadi"),
  });

  return (
    <>
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {([["Jami yozuv", isLoading ? "—" : total, Database], ["Joriy sahifa", `${page} / ${pages || 1}`, FileText], ["Xavfli hodisalar", danger, ShieldAlert]] as const).map(([l, v, I], j) => (
          <div key={l} className={cn("card oc-row flex flex-col gap-2 px-4 py-3.5", j === 2 && danger && "!border-[color-mix(in_oklch,var(--danger)_35%,var(--border))]")} style={{ animationDelay: `${j * 40}ms` }}>
            <span className="flex items-center justify-between text-[12.5px] font-medium text-[var(--text-muted)]">{l}<I className="h-4 w-4" /></span>
            <b className={cn("text-[26px] font-semibold leading-none tracking-[-.02em] tabular-nums", j === 2 && danger && "text-[var(--danger-strong)]")}>{v}</b>
          </div>
        ))}
      </section>

      <section className="card oc-row flex flex-wrap items-center gap-2.5 px-3.5 py-3" style={{ animationDelay: "80ms" }}>
        <select value={action} onChange={(e) => { setAction(e.target.value); setPage(1); setOpen(null); }} aria-label="Amal" className="input-field !w-auto">
          <option value="">Barcha amallar</option>{Object.entries(AL).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}
        </select>
        <select value={entity} onChange={(e) => { setEntity(e.target.value); setPage(1); setOpen(null); }} aria-label="Obyekt" className="input-field !w-auto">
          <option value="">Barcha obyektlar</option>{Object.entries(EL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <div className="relative min-w-[180px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input value={draft.search} onChange={(e) => setDraft({ ...draft, search: e.target.value })} placeholder="Tafsilot, login yoki ID..." aria-label="Qidirish" className="input-field !pl-10" />
        </div>
        <input value={draft.ip} onChange={(e) => setDraft({ ...draft, ip: e.target.value })} placeholder="IP manzil" aria-label="IP" className="input-field !w-[130px] font-mono" />
        <input type="date" value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} aria-label="Sanadan" className="input-field !w-auto" />
        <input type="date" value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} aria-label="Sanagacha" className="input-field !w-auto" />
        {(action || entity || Object.values(draft).some(Boolean)) && (
          <button type="button" onClick={() => { setAction(""); setEntity(""); setDraft({ search: "", ip: "", from: "", to: "" }); setPage(1); }} className="inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]"><X className="h-4 w-4" />Filtrni tozalash</button>
        )}
        <button type="button" onClick={() => void refetch()} disabled={isFetching} aria-label="Yangilash" className="grid h-10 w-10 place-items-center rounded-[12px] border border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--bg-soft)]"><RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} /></button>
        <button type="button" onClick={() => setClearOpen(true)} className="btn-secondary !min-h-10 !text-[13px]"><Trash2 className="h-4 w-4 text-[var(--danger)]" />Eski loglarni tozalash</button>
      </section>

      <section className="card oc-row overflow-hidden" style={{ animationDelay: "120ms" }}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead><tr className="border-b border-[var(--border)] text-xs font-semibold text-[var(--text-muted)]">
              {["Vaqt", "Foydalanuvchi", "Amal", "Obyekt", "Muassasa", "Tafsilot"].map((t) => <th key={t} className="whitespace-nowrap px-[18px] py-3">{t}</th>)}
            </tr></thead>
            <tbody>
              {isLoading ? [0, 1, 2, 3, 4].map((i) => <tr key={i}><td colSpan={6} className="px-[18px] py-2"><div className="h-10 animate-pulse rounded-[10px] bg-[var(--bg-soft)]" /></td></tr>)
                : isError ? <tr><td colSpan={6} className="px-5 py-12 text-center text-[13px] text-[var(--danger-strong)]">Audit yozuvlarini yuklab bo‘lmadi. <button type="button" className="font-semibold underline" onClick={() => void refetch()}>Qayta urinish</button></td></tr>
                : R.length ? R.map((r, i) => {
                  const A = AL[r.action] ?? [r.action, History, ""], AIcon = A[1], u = r.userId ? uById.get(r.userId) : null, h = r.hospitalId ? hById.get(r.hospitalId) : null;
                  const name = u?.employee?.fullName || u?.username || (r.details?.username as string) || (r.userId ? `${r.userId.slice(0, 8)}…` : "Tizim");
                  const isOpen = open === r.id, det = r.details && Object.keys(r.details).length > 0;
                  return (
                    <Fragment key={r.id}>
                      <tr className={cn("oc-row border-b border-[var(--border)] hover:bg-[var(--bg-soft)]", isOpen && "border-b-0 bg-[var(--bg-soft)]")} style={{ animationDelay: `${i * 15}ms` }}>
                        <td className="px-[18px] py-2.5"><b className="block font-semibold tabular-nums">{tz(r.createdAt, { hour: "2-digit", minute: "2-digit" })}</b><small className="text-xs tabular-nums text-[var(--text-muted)]">{tz(r.createdAt, { day: "2-digit", month: "2-digit", year: "numeric" })}</small></td>
                        <td className="px-[18px] py-2.5"><div className="flex items-center gap-2.5"><Ava name={name} size={28} /><div className="min-w-0"><b className="block truncate text-[13px] font-semibold">{name}</b>
                          {u?.role && <Pill className={cn("!px-[7px] !py-px !text-[10px]", ROLE[u.role]?.[1])}>{ROLE[u.role]?.[0] ?? u.role}</Pill>}</div></div></td>
                        <td className="px-[18px] py-2.5"><span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-semibold", TONE[A[2]])}><AIcon className="h-4 w-4" />{A[0]}</span></td>
                        <td className="px-[18px] py-2.5"><span className="font-medium">{EL[r.entity] ?? r.entity}</span>{r.entityId && <div className="font-mono text-xs text-[var(--text-muted)]" title={r.entityId}>{r.entityId.slice(0, 12)}</div>}</td>
                        <td className="px-[18px] py-2.5 text-[13px] text-[var(--text-muted)]">{h ? <span className="font-mono">{h.code}</span> : r.hospitalId ? "—" : "Platforma"}</td>
                        <td className="px-[18px] py-2.5">{det || r.ip ? (
                          <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.id)} className="rounded-[9px] px-2.5 py-1 text-[12.5px] font-semibold text-[var(--brand-strong)] hover:bg-[var(--brand-soft)]">{isOpen ? "Yopish" : "Ko‘rish"}</button>
                        ) : <span className="text-[13px] text-[var(--text-muted)]">—</span>}</td>
                      </tr>
                      {isOpen && (
                        <tr className="border-b border-[var(--border)] bg-[var(--bg-soft)]"><td colSpan={6} className="px-[18px] pb-3">
                          <pre className="max-h-64 overflow-auto rounded-[12px] bg-[var(--bg-card)] p-3 font-mono text-xs leading-relaxed">{JSON.stringify({ ...(r.details ?? {}), ip: r.ip, entityId: r.entityId }, null, 2)}</pre>
                        </td></tr>
                      )}
                    </Fragment>
                  );
                }) : <tr><td colSpan={6}><div className="flex flex-col items-center px-5 py-14 text-center text-[13px] text-[var(--text-muted)]"><History className="mb-2 h-8 w-8 opacity-60" />Yozuvlar topilmadi</div></td></tr>}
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
                <DialogPrimitive.Title className="text-[17px] font-semibold">Eski loglarni tozalash</DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-[13.5px] leading-relaxed text-[var(--text-muted)]">Tanlangan muddatdan eski yozuvlar <b className="text-[var(--text-primary)]">butunlay o‘chiriladi</b>. Bu amalning o‘zi ham audit logga yoziladi.</DialogPrimitive.Description>
              </div>
              <div className="flex flex-col gap-1.5 px-5 py-3">
                {[30, 60, 90, 180].map((d) => (
                  <label key={d} className={cn("flex cursor-pointer items-center gap-3 rounded-[14px] border p-3 hover:bg-[var(--bg-soft)]", days === d ? "border-[var(--brand)]" : "border-[var(--border)]")}>
                    <input type="radio" name="od" checked={days === d} onChange={() => setDays(d)} className="h-[18px] w-[18px] accent-[var(--brand)]" /><b className="font-semibold">{d} kundan eski</b>
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2.5 border-t border-[var(--border)] px-5 py-3.5">
                <DialogPrimitive.Close className="btn-secondary">Bekor qilish</DialogPrimitive.Close>
                <button type="button" disabled={clear.isPending} onClick={() => clear.mutate(days)} className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--danger)] px-4 text-sm font-semibold text-white hover:brightness-105 disabled:opacity-60">
                  {clear.isPending ? "O‘chirilmoqda..." : <><Check className="h-4 w-4" />O‘chirish</>}
                </button>
              </div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
      )}
    </>
  );
}
