/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { t, useT } from "@/lib/i18n";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  Archive, Ban, Building2, CircleCheck, CreditCard, Eye, MapPin, Pencil, Phone, Plus, Search,
  Send, Settings2, ShieldCheck, ShieldOff, Trash2, TriangleAlert, Unlink, UserPlus,
} from "lucide-react";
import { downloadBlob, employeesApi, hikvisionApi, hospitalsApi, paymentsApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import { useConfirmation } from "@/components/ui";
import { DashboardFrame } from "@/components/panel/views/DashboardFrame";
import { Ava, HospLogo, Modal, Pill } from "@/components/panel/ui";
import { TerminalModal } from "@/components/hospitals/TerminalModal";

const err = (e: any) => toast.error(e?.response?.data?.message || t("m.h1.1"));
const Field = ({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: React.ReactNode }) => (
  <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">
    {label}
    {children}
    {error ? <span className="text-xs font-normal text-[var(--danger-strong)]">{error}</span> : hint && <span className="text-xs font-normal text-[var(--text-muted)]">{hint}</span>}
  </label>
);

// ── Muassasa qo'shish / tahrirlash ─────────────
type HospForm = { name: string; code: string; address?: string; phone?: string };
function HospitalModal({ hospital, onClose }: { hospital: any | null; onClose: () => void }) {
  useT();
  const qc = useQueryClient();
  const { register, handleSubmit, formState: { errors } } = useForm<HospForm>({
    defaultValues: { name: hospital?.name ?? "", code: hospital?.code ?? "", address: hospital?.address ?? "", phone: hospital?.phone ?? "" },
  });
  const m = useMutation({
    mutationFn: (d: HospForm) => (hospital ? hospitalsApi.update(hospital.id, d) : hospitalsApi.create(d)),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["hospitals"] }); toast.success(hospital ? t("m.h1.2") : t("m.h1.3")); onClose(); },
    onError: err,
  });
  return (
    <Modal title={hospital ? t("m.h1.4") : t("m.h1.5")} sub={hospital ? `${hospital.name} · ${hospital.code}` : t("m.h1.6")} onClose={onClose}
      footer={<><button type="button" className="btn-secondary" onClick={onClose}>{t("m.h1.7")}</button><button type="submit" form="hosp-f" className="btn-primary" disabled={m.isPending}>{m.isPending ? "Saqlanmoqda..." : hospital ? t("m.h1.8") : t("m.h1.9")}</button></>}>
      <form id="hosp-f" onSubmit={handleSubmit((d) => m.mutate(d))} className="flex flex-col gap-3.5">
        <Field label={t("m.h1.10")} error={errors.name?.message}><input {...register("name", { required: t("m.h1.11") })} className={cn("input-field font-normal", errors.name && "!border-[var(--danger)]")} placeholder={t("m.h1.12")} /></Field>
        <Field label={t("m.h1.13")} error={errors.code?.message} hint={hospital ? t("m.h1.14") : undefined}><input {...register("code", { required: t("m.h1.15") })} disabled={!!hospital} className={cn("input-field font-mono font-normal", errors.code && "!border-[var(--danger)]")} placeholder="TUG-04" /></Field>
        <Field label={t("m.h1.16")}><input {...register("address")} className="input-field font-normal" placeholder={t("m.h1.17")} /></Field>
        <Field label={t("m.h1.18")}><input {...register("phone")} inputMode="tel" className="input-field font-normal" placeholder="+998711234567" /></Field>
      </form>
    </Modal>
  );
}

// ── Direktor yaratish / tahrirlash / almashtirish ─
type DirCreate = { username: string; password: string; fullName: string; phone?: string };
type DirEdit = { fullName: string; phone?: string; password?: string };
function DirectorModal({ hospital, onClose }: { hospital: any; onClose: () => void }) {
  useT();
  const qc = useQueryClient();
  const dir = hospital.directorId ? { name: hospital.directorName, username: hospital.directorUsername, phone: hospital.directorPhone } : null;
  const [replace, setReplace] = useState(false);
  const create = !dir || replace;
  const cf = useForm<DirCreate>({ defaultValues: { username: "", password: "", fullName: "", phone: "" } });
  const ef = useForm<DirEdit>({ defaultValues: { fullName: dir?.name ?? "", phone: dir?.phone ?? "", password: "" } });
  const done = (msg: string) => { qc.invalidateQueries({ queryKey: ["hospitals"] }); toast.success(msg); onClose(); };
  const cm = useMutation({ mutationFn: (d: DirCreate) => hospitalsApi.createDirector(hospital.id, d), onSuccess: () => done(replace ? t("m.h1.19") : t("m.h1.20")), onError: err });
  const em = useMutation({
    mutationFn: (d: DirEdit) => hospitalsApi.updateDirector(hospital.id, { fullName: d.fullName, phone: d.phone || undefined, ...(d.password ? { password: d.password } : {}) }),
    onSuccess: () => done(t("m.h1.21")), onError: err,
  });
  const pending = cm.isPending || em.isPending;
  const ce = cf.formState.errors, ee = ef.formState.errors;
  return (
    <Modal title={replace ? t("m.h1.22") : dir ? t("m.h1.23") : t("m.h1.24")} sub={hospital.name} onClose={onClose}
      footer={<><button type="button" className="btn-secondary" onClick={replace ? () => setReplace(false) : onClose}>{replace ? t("m.h1.25") : t("m.h1.7")}</button>
        <button type="submit" form="dir-f" className="btn-primary" disabled={pending}>{pending ? "Saqlanmoqda..." : replace ? t("m.h1.26") : dir ? t("m.h1.8") : t("m.h1.27")}</button></>}>
      {create ? (
        <form id="dir-f" key="c" onSubmit={cf.handleSubmit((d) => cm.mutate(d))} className="flex flex-col gap-3.5">
          {replace && dir && (
            <div className="flex gap-2.5 rounded-[12px] bg-[var(--warning-soft)] px-3 py-2.5 text-[12.5px] text-[var(--warning-strong)]">
              <TriangleAlert className="mt-px h-4 w-4 flex-none" /><span><b>{dir.name}</b> {t("m.h1.28", { username: dir.username })} <b>EMPLOYEE</b> {t("m.h1.29")}</span>
            </div>
          )}
          <Field label="F.I.O *" error={ce.fullName?.message}><input {...cf.register("fullName", { required: t("m.h1.30") })} className="input-field font-normal" placeholder={t("m.h1.31")} /></Field>
          <Field label={t("m.h1.32")} error={ce.username?.message}><input {...cf.register("username", { required: t("m.h1.33"), minLength: { value: 4, message: t("m.h1.34") } })} autoComplete="off" className="input-field font-mono font-normal" placeholder="director4" /></Field>
          <Field label={t("m.h1.35")} error={ce.password?.message}><input {...cf.register("password", { required: t("m.h1.36"), minLength: { value: 6, message: t("m.h1.37") } })} type="password" autoComplete="new-password" className="input-field font-normal" placeholder="••••••••" /></Field>
          <Field label={t("m.h1.18")}><input {...cf.register("phone")} inputMode="tel" className="input-field font-normal" placeholder="+998901234567" /></Field>
        </form>
      ) : (
        <form id="dir-f" key="e" onSubmit={ef.handleSubmit((d) => em.mutate(d))} className="flex flex-col gap-3.5">
          <div className="flex items-center gap-3 rounded-[12px] bg-[var(--bg-soft)] px-3 py-2.5">
            <Ava name={dir!.name || "?"} size={34} />
            <div className="min-w-0 flex-1"><b className="block truncate text-[13.5px] font-semibold">{dir!.name}</b><span className="font-mono text-xs text-[var(--text-muted)]">{t("m.h1.38", { username: dir!.username })}</span></div>
            <button type="button" onClick={() => setReplace(true)} className="h-8 rounded-[10px] px-2.5 text-[12.5px] font-semibold text-[var(--warning-strong)] hover:bg-[var(--warning-soft)]">{t("m.h1.26")}</button>
          </div>
          <Field label="F.I.O *" error={ee.fullName?.message}><input {...ef.register("fullName", { required: t("m.h1.30") })} className="input-field font-normal" /></Field>
          <Field label={t("m.h1.18")}><input {...ef.register("phone")} inputMode="tel" className="input-field font-normal" placeholder="+998901234567" /></Field>
          <Field label={t("m.h1.39")} error={ee.password?.message} hint={t("m.h1.40")}><input {...ef.register("password", { minLength: { value: 6, message: t("m.h1.37") } })} type="password" autoComplete="new-password" className="input-field font-normal" placeholder="••••••••" /></Field>
        </form>
      )}
    </Modal>
  );
}

type St = "" | "on" | "blk" | "debt";
const PAY = (): Record<string, [string, string]> => ({
  PAID: [t("m.h1.41"), "bg-[var(--success-soft)] text-[var(--success-strong)]"],
  PENDING: [t("m.h1.42"), "bg-[var(--warning-soft)] text-[var(--warning-strong)]"],
  OVERDUE: [t("m.h1.43"), "bg-[var(--danger-soft)] text-[var(--danger-strong)]"],
});

export default function HospitalsPage() {
  useT();
  const qc = useQueryClient();
  const router = useRouter();
  const { confirm } = useConfirmation();
  const { user, setSelectedHospital } = useAuthStore();
  const sa = user?.role === "SUPER_ADMIN";
  const [q, setQ] = useState("");
  const [st, setSt] = useState<St>("");
  const [form, setForm] = useState<{ h: any | null } | null>(null);
  const [dirFor, setDirFor] = useState<any>(null);
  const [termFor, setTermFor] = useState<any>(null);
  const [dl, setDl] = useState<string | null>(null);

  const { data: hospitals = [], isLoading } = useQuery({ queryKey: ["hospitals"], queryFn: hospitalsApi.list, staleTime: 60_000 });
  const { data: pays = [] } = useQuery({ queryKey: ["payments-overview"], queryFn: () => paymentsApi.overview(), staleTime: 60_000, enabled: sa });
  const { data: terms = [] } = useQuery({
    queryKey: ["all-terminals"],
    queryFn: async () => { const d = (await hikvisionApi.getTerminals("all")).data; return Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : []; },
    staleTime: 60_000, refetchInterval: 60_000, enabled: sa,
  });
  const termMap = useMemo(() => {
    const m = new Map<string, { all: number; on: number }>();
    (terms as any[]).forEach((tx) => { const x = m.get(tx.hospitalId) ?? { all: 0, on: 0 }; x.all++; if (tx.onlineStatus === "online") x.on++; m.set(tx.hospitalId, x); });
    return m;
  }, [terms]);
  const payMap = useMemo(() => new Map((pays as any[]).map((p) => [p.hospitalId, p.status as string])), [pays]);

  const H = hospitals as any[];
  const stOf = (h: any): St => (h.isBlocked ? "blk" : payMap.get(h.id) === "OVERDUE" ? "debt" : "on");
  const cnt = (s: St) => H.filter((h) => !s || stOf(h) === s).length;
  const list = H.filter((h) => (!st || stOf(h) === st) && (!q || `${h.name} ${h.code} ${h.directorName ?? ""}`.toLowerCase().includes(q.toLowerCase())));

  const inv = () => qc.invalidateQueries({ queryKey: ["hospitals"] });
  const del = useMutation({ mutationFn: (id: string) => hospitalsApi.delete(id), onSuccess: () => { inv(); toast.success(t("m.h1.44")); }, onError: err });
  const blk = useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => (on ? hospitalsApi.block(id) : hospitalsApi.unblock(id)),
    onSuccess: (_r, v) => { inv(); toast.success(v.on ? t("m.h1.45") : t("m.h1.46")); }, onError: err,
  });
  const mode = useMutation({
    mutationFn: ({ id, m }: { id: string; m: "STANDARD" | "POST_COVERAGE" }) => hospitalsApi.setSchedulePlanningMode(id, m),
    onSuccess: (_r, v) => { inv(); toast.success(v.m === "POST_COVERAGE" ? t("m.h1.47") : t("m.h1.48")); },
    onError: (e: any) => toast.error(e?.response?.data?.message || t("m.h1.49")),
  });

  // "Ko'rish": muassasani tanlab, tashkilot ko'rinishidagi Dashboard'ga o'tish
  const view = (h: any) => { setSelectedHospital(h); toast.success(`${h.name} tanlandi`); router.push("/dashboard"); };
  const askBlock = async (h: any) => {
    const on = !h.isBlocked;
    const ok = await confirm(on
      ? { title: t("m.h1.50"), description: t("m.h1.51", { name: h.name }), confirmLabel: t("m.h1.52"), tone: "danger" }
      : { title: t("m.h1.53"), description: t("m.h1.54", { name: h.name }), confirmLabel: t("m.h1.55") });
    if (ok) blk.mutate({ id: h.id, on });
  };
  const askMode = async (h: any, m: "STANDARD" | "POST_COVERAGE") => {
    if ((h.schedulePlanningMode || "STANDARD") === m) return;
    const ok = await confirm({
      title: m === "POST_COVERAGE" ? t("m.h1.56") : t("m.h1.57"),
      description: m === "POST_COVERAGE"
        ? t("m.h1.58", { name: h.name })
        : t("m.h1.59", { name: h.name }),
      confirmLabel: t("m.h1.60"), tone: "warning",
    });
    if (ok) mode.mutate({ id: h.id, m });
  };
  const askTg = async (h: any) => {
    const ok = await confirm({ title: t("m.h1.61"), description: t("m.h1.62", { name: h.name }), confirmLabel: t("m.h1.63"), tone: "danger" });
    if (!ok) return;
    try { const r = await hospitalsApi.resetTelegramSubs(h.id); toast.success(r?.message || t("m.h1.64")); inv(); qc.invalidateQueries({ queryKey: ["telegram-subscriptions"] }); } catch (e) { err(e); }
  };
  const askDel = async (h: any) => {
    const ok = await confirm({ title: t("m.h1.65"), description: t("m.h1.66", { name: h.name }), confirmLabel: t("m.h1.67"), tone: "danger" });
    if (ok) del.mutate(h.id);
  };
  const enroll = async (h: any) => {
    setDl(h.id);
    try { const r = await employeesApi.exportEnrollPic({ targetHospitalId: h.id }); downloadBlob(r.data, t("m.h1.68", { code: h.code, v1: new Date().toISOString().slice(0, 10) })); toast.success(t("m.h1.69")); }
    catch { toast.error(t("m.h1.70")); } finally { setDl(null); }
  };

  const ib = "grid h-9 w-9 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)] disabled:opacity-50";
  return (
    <DashboardFrame title={t("m.h1.71")} subtitle={t("m.h1.72")}>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([["", t("m.h1.73"), Building2], ["on", t("m.h1.74"), CircleCheck], ["blk", t("m.h1.75"), Ban], ["debt", t("m.h1.43"), CreditCard]] as const).map(([k, l, I], j) => (
          <button key={k} type="button" aria-pressed={st === k} onClick={() => setSt(k)} style={{ animationDelay: `${j * 40}ms` }}
            className={cn("card oc-row flex flex-col gap-2 px-4 py-3.5 text-left transition-shadow", st === k && "ring-2 ring-[var(--brand)]")}>
            <span className="flex items-center justify-between text-[12.5px] font-medium text-[var(--text-muted)]">{l}<I className="h-4 w-4" /></span>
            <b className="text-[26px] font-semibold leading-none tracking-[-.02em] tabular-nums">{isLoading ? "—" : cnt(k)}</b>
          </button>
        ))}
      </section>

      <section className="card oc-row flex flex-wrap items-center gap-2.5 px-3.5 py-3" style={{ animationDelay: "80ms" }}>
        <div className="relative min-w-[220px] max-w-[420px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("m.h1.76")} aria-label={t("m.h1.77")} className="input-field !pl-10" />
        </div>
        <span className="text-[13px] text-[var(--text-muted)]"><b className="text-[var(--text-primary)] tabular-nums">{list.length}</b> {t("m.h1.78")}</span>
        {sa && <button type="button" onClick={() => setForm({ h: null })} className="btn-primary ml-auto"><Plus className="h-4 w-4" />{t("m.h1.5")}</button>}
      </section>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="card h-[300px] animate-pulse" />)}</div>
      ) : list.length ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {list.map((h, k) => {
            const s = stOf(h), pay = payMap.get(h.id), tx = termMap.get(h.id), pm = h.schedulePlanningMode || "STANDARD";
            return (
              <article key={h.id} className={cn("card oc-row flex flex-col gap-3.5 p-[18px]", s === "blk" && "ring-1 ring-[var(--danger)]/40")} style={{ animationDelay: `${Math.min(k, 9) * 35}ms` }}>
                <div className="flex items-start gap-3">
                  <HospLogo code={h.code} size={44} />
                  <div className="min-w-0 flex-1">
                    <b className="block truncate text-[15px] font-semibold leading-tight">{h.name}</b>
                    <span className="font-mono text-xs text-[var(--text-muted)]">{h.code}</span>
                  </div>
                  <Pill className={s === "blk" ? "bg-[var(--danger-soft)] text-[var(--danger-strong)]" : h.isActive ? "bg-[var(--success-soft)] text-[var(--success-strong)]" : "bg-[var(--bg-soft)] text-[var(--text-muted)]"}>
                    {s === "blk" ? t("m.h1.75") : h.isActive ? t("m.h1.74") : t("m.h1.79")}
                  </Pill>
                </div>

                {(s === "blk" || s === "debt") && (
                  <div className="flex gap-2 rounded-[12px] bg-[var(--danger-soft)] px-3 py-2 text-[12px] leading-snug text-[var(--danger-strong)]">
                    <TriangleAlert className="mt-px h-3.5 w-3.5 flex-none" />
                    {s === "blk" ? t("m.h1.80") : t("m.h1.81")}
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {pay && PAY()[pay] && <Pill className={PAY()[pay][1]}><CreditCard className="mr-1 h-3 w-3" />{PAY()[pay][0]}</Pill>}
                  <Pill className={h.telegramLinked ? "bg-[oklch(93%_.04_235)] text-[oklch(45%_.1_235)] dark:bg-[oklch(30%_.05_235)] dark:text-[oklch(84%_.07_235)]" : h.directorHasPhone ? "bg-[var(--warning-soft)] text-[var(--warning-strong)]" : "bg-[var(--bg-soft)] text-[var(--text-muted)]"}>
                    <Send className="mr-1 h-3 w-3" />{h.telegramLinked ? t("m.h1.82") : h.directorHasPhone ? t("m.h1.83") : t("m.h1.84")}
                  </Pill>
                </div>

                {h._count && (
                  <div className="grid grid-cols-3 gap-2">
                    {([[t("m.h1.85"), h._count.employees], [t("m.h1.86"), h._count.departments], [t("m.h1.87"), h._count.users]] as const).map(([l, v]) => (
                      <div key={l} className="rounded-[12px] bg-[var(--bg-soft)] px-2 py-2 text-center">
                        <b className="block text-[17px] font-semibold tabular-nums">{v ?? 0}</b>
                        <span className="text-[11.5px] text-[var(--text-muted)]">{l}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-col gap-1.5 text-[12.5px]">
                  {h.directorName ? (
                    <div className="flex items-center gap-2"><Ava name={h.directorName} size={26} /><span className="min-w-0 flex-1 truncate font-semibold">{h.directorName}</span>{h.directorPhone && <span className="tabular-nums text-[var(--text-muted)]">{h.directorPhone}</span>}</div>
                  ) : <div className="flex items-center gap-2 font-semibold text-[var(--warning-strong)]"><TriangleAlert className="h-3.5 w-3.5" />{t("m.h1.88")}</div>}
                  {h.address && <div className="flex items-center gap-2 text-[var(--text-muted)]"><MapPin className="h-3.5 w-3.5 flex-none" /><span className="truncate">{h.address}</span></div>}
                  {h.phone && <div className="flex items-center gap-2 text-[var(--text-muted)]"><Phone className="h-3.5 w-3.5 flex-none" /><span className="tabular-nums">{h.phone}</span></div>}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => setTermFor(h)} aria-label={t("m.h1.89")}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border)] px-2.5 text-xs font-semibold hover:bg-[var(--bg-soft)]">
                    <i className={cn("h-2 w-2 rounded-full", !tx?.all ? "bg-[var(--border-strong)]" : tx.on < tx.all ? "bg-[var(--danger)]" : "bg-[var(--success)]")} />
                    {tx?.all ? t("m.lf24.1", { on: tx.on, all: tx.all }) : t("m.h1.90")}<Settings2 className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  </button>
                  {sa && (
                    <div role="radiogroup" aria-label={t("m.h1.91")} className="ml-auto flex gap-1 rounded-[10px] bg-[var(--bg-soft)] p-[3px]">
                      {([["STANDARD", t("m.h1.92")], ["POST_COVERAGE", t("m.h1.93")]] as const).map(([v, l]) => (
                        <button key={v} type="button" role="radio" aria-checked={pm === v} disabled={mode.isPending} onClick={() => askMode(h, v)}
                          className={cn("h-7 rounded-[8px] px-2.5 text-[11.5px] font-semibold", pm === v ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-card" : "text-[var(--text-muted)]")}>{l}</button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-auto flex items-center gap-1 border-t border-[var(--border)] pt-3">
                  <button type="button" onClick={() => view(h)} className="btn-primary !min-h-9 flex-1"><Eye className="h-4 w-4" />{t("m.h1.94")}</button>
                  <button type="button" onClick={() => setForm({ h })} className={ib} title={t("m.h1.95")} aria-label={t("m.h1.95")}><Pencil className="h-4 w-4" /></button>
                  {sa && <button type="button" onClick={() => setDirFor(h)} className={ib} title={h.directorId ? t("m.h1.23") : t("m.h1.24")} aria-label={h.directorId ? t("m.h1.23") : t("m.h1.24")}><UserPlus className="h-4 w-4" /></button>}
                  <button type="button" onClick={() => enroll(h)} disabled={dl === h.id} className={ib} title={t("m.h1.96")} aria-label={t("m.h1.97")}>
                    {dl === h.id ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--brand)]" /> : <Archive className="h-4 w-4" />}
                  </button>
                  {sa && (
                    <>
                      <button type="button" onClick={() => askTg(h)} className={ib} title={t("m.h1.98")} aria-label={t("m.h1.98")}><Unlink className="h-4 w-4" /></button>
                      <button type="button" onClick={() => askBlock(h)} disabled={blk.isPending} className={cn(ib, h.isBlocked ? "hover:!text-[var(--success-strong)]" : "hover:!bg-[var(--warning-soft)] hover:!text-[var(--warning-strong)]")}
                        title={h.isBlocked ? t("m.h1.55") : t("m.h1.52")} aria-label={h.isBlocked ? t("m.h1.55") : t("m.h1.52")}>{h.isBlocked ? <ShieldCheck className="h-4 w-4" /> : <ShieldOff className="h-4 w-4" />}</button>
                      <button type="button" onClick={() => askDel(h)} disabled={del.isPending} className={cn(ib, "hover:!bg-[var(--danger-soft)] hover:!text-[var(--danger-strong)]")} title={t("m.h1.99")} aria-label={t("m.h1.99")}><Trash2 className="h-4 w-4" /></button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <section className="card px-5 py-12 text-center">
          <span className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-[18px] bg-[var(--bg-soft)] text-[var(--text-muted)]"><Building2 className="h-6 w-6" /></span>
          <b className="block text-[15px]">{H.length ? t("m.h1.100") : t("m.h1.101")}</b>
          {sa && !H.length && <button type="button" onClick={() => setForm({ h: null })} className="btn-primary mx-auto mt-4"><Plus className="h-4 w-4" />{t("m.h1.102")}</button>}
        </section>
      )}

      {form && <HospitalModal hospital={form.h} onClose={() => setForm(null)} />}
      {dirFor && <DirectorModal hospital={dirFor} onClose={() => setDirFor(null)} />}
      <TerminalModal open={!!termFor} hospital={termFor} onClose={() => { setTermFor(null); qc.invalidateQueries({ queryKey: ["all-terminals"] }); }} />
    </DashboardFrame>
  );
}
