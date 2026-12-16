/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @next/next/no-img-element */
"use client";
import { t, useT } from "@/lib/i18n";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertCircle, Bell, BellOff, BellRing, Briefcase, Building, CircleDot, Cpu, ImageUp, Info, MapPin,
  Network, Pencil, Plus, ScanFace, Send, Trash2, Upload, UserRound,
} from "lucide-react";
import { authApi, departmentsApi, hikvisionApi, hospitalsApi, photoUrl, positionsApi } from "@/lib/api";
import { Topbar } from "@/components/layout/Topbar";
import { useAuthStore } from "@/stores/auth";
import { pushPermissionHelp, usePushNotification } from "@/hooks/usePushNotification";
import { cn, formatTerminalConnectivity, getInitials, isSuperLike } from "@/lib/utils";
import { useConfirmation } from "@/components/ui";
import { AccountPanel } from "@/components/account/AccountPanel";
import { TelegramBotAccessPanel } from "@/components/settings/TelegramBotAccessPanel";
import { GeofencePanel } from "@/components/settings/GeofencePanel";
import { WorkSitesPanel } from "@/components/settings/WorkSitesPanel";

const errText = (e: any, fb = t("m.s1.1")) => {
  const m = e?.response?.data?.message;
  return Array.isArray(m) ? m[0] : m || fb;
};

const SectionHead = ({ title, desc, right, icon: Icon, small }: { title: string; desc?: React.ReactNode; right?: React.ReactNode; icon?: React.ElementType; small?: boolean }) => (
  <div className="flex flex-wrap items-start justify-between gap-3">
    <div>
      <h2 className={cn("flex items-center gap-2 font-semibold tracking-[-.01em]", small ? "text-base" : "text-lg")}>{Icon && <Icon className="h-[18px] w-[18px]" />}{title}</h2>
      {desc && <p className="mt-[3px] text-[13px] text-[var(--text-muted)]">{desc}</p>}
    </div>
    {right}
  </div>
);

// ─── 1. Muassasa: nom + logotip ──────────────────────────────────────────────

// hospitalId — SUPER/ASSISTANT admin tanlagan muassasa; berilmasa DIRECTOR/ADMIN o'zinikini tahrirlaydi
function GeneralPanel({ hospitalId }: { hospitalId?: string }) {
  useT();
  const qc = useQueryClient();
  const { confirm } = useConfirmation();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const { data: profile } = useQuery({ queryKey: ["auth-profile"], queryFn: () => authApi.profile(), enabled: !hospitalId });
  const { data: picked } = useQuery({ queryKey: ["hospital", hospitalId], queryFn: () => hospitalsApi.get(hospitalId!), enabled: !!hospitalId });
  const hospital = hospitalId ? (picked as any) : (profile as any)?.hospital;
  const refresh = () => { qc.invalidateQueries({ queryKey: ["auth-profile"] }); qc.invalidateQueries({ queryKey: ["hospital", hospitalId] }); qc.invalidateQueries({ queryKey: ["hospitals"] }); };
  const notYet = (e: any) => toast.error(e?.response?.status === 404 ? t("m.s1.2") : errText(e));
  useEffect(() => { if (hospital?.name) setName(hospital.name); }, [hospital?.name]);

  const nameMut = useMutation({
    mutationFn: () => (hospitalId ? hospitalsApi.update(hospitalId, { name: name.trim() }) : hospitalsApi.updateOwnInfo(name.trim())),
    onSuccess: () => { refresh(); toast.success(t("m.s1.3")); },
    onError: (e) => toast.error(errText(e)),
  });
  const logoMut = useMutation({
    mutationFn: (file: File) => (hospitalId ? hospitalsApi.updateLogo(hospitalId, file) : hospitalsApi.updateOwnLogo(file)),
    onSuccess: () => { refresh(); toast.success(t("m.s1.4")); setPreview(null); },
    onError: (e) => { notYet(e); setPreview(null); },
  });
  const removeMut = useMutation({
    mutationFn: () => (hospitalId ? hospitalsApi.removeLogo(hospitalId) : hospitalsApi.removeOwnLogo()),
    onSuccess: () => { refresh(); toast.success(t("m.s1.5")); },
    onError: notYet,
  });
  const take = (f?: File) => {
    if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { toast.error(t("m.s1.6")); return; }
    setPreview(URL.createObjectURL(f));
    logoMut.mutate(f);
  };
  const logo = preview || (hospital?.logoUrl ? photoUrl(hospital.logoUrl) : null);
  const dirty = !!hospital && name.trim() !== hospital.name;

  return (
    <>
      <div className="card flex flex-col gap-4 p-5">
        <SectionHead title={t("m.s1.7")} desc={t("m.s1.8")} />
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-5">
          <button type="button" aria-label={t("m.s1.9")} onClick={() => fileRef.current?.click()} disabled={logoMut.isPending}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); take(e.dataTransfer.files[0]); }}
            className={cn("grid h-28 w-28 place-items-center overflow-hidden rounded-[28px] border-2 border-dashed bg-[var(--bg-soft)] text-[var(--text-muted)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand-strong)]",
              drag ? "border-[var(--brand)] text-[var(--brand-strong)]" : "border-[var(--border)]", logoMut.isPending && "animate-pulse")}>
            {logo ? <img src={logo} alt={t("m.s1.10")} className="h-full w-full object-cover" /> : <span className="grid place-items-center gap-1 text-[11.5px] font-semibold"><ImageUp className="h-7 w-7" />{t("m.s1.10")}</span>}
          </button>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }} />
          <div className="flex flex-col gap-2.5">
            <b className="font-semibold">{t("m.s1.10")}</b>
            <span className="text-[13px] text-[var(--text-muted)]">{t("m.s1.11")}</span>
            <div className="flex flex-wrap gap-2"><button type="button" onClick={() => fileRef.current?.click()} disabled={logoMut.isPending} className="btn-secondary !min-h-9 !px-3 !text-[13px]"><Upload className="h-4 w-4" />{logoMut.isPending ? t("m.q12.1") : t("m.s1.9")}</button>
              {(
                <button type="button" disabled={!hospital?.logoUrl || !!preview || removeMut.isPending} title={hospital?.logoUrl ? undefined : t("m.s1.13")}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-semibold text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger-strong)] disabled:opacity-50"
                  onClick={() => void confirm({ title: t("m.s1.14"), description: t("m.s1.15"), confirmLabel: t("m.s1.12"), tone: "danger" }).then((ok) => ok && removeMut.mutate())}>
                  <Trash2 className="h-4 w-4" />{t("m.s1.12")}</button>
              )}
            </div>
          </div>
        </div>
        <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">{t("m.s1.16")}<input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className="input-field font-normal" />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-3">
          {dirty ? <span className="flex items-center gap-[5px] text-xs text-[var(--warning-strong)]"><CircleDot className="h-3.5 w-3.5" />{t("m.s1.17")}</span> : <span />}
          <button type="button" className="btn-primary" disabled={!dirty || !name.trim() || nameMut.isPending} onClick={() => nameMut.mutate()}>{nameMut.isPending ? t("m.q12.2") : t("m.s1.18")}</button>
        </div>
      </div>
      <div className="card flex flex-col gap-4 p-5">
        <SectionHead small title={t("m.s1.19")} desc={t("m.s1.20")} />
        <div className="flex max-w-[280px] items-center gap-2.5 rounded-[14px] bg-[oklch(20%_.018_245)] px-3.5 py-3 text-white">
          <span className="grid h-9 w-9 flex-shrink-0 place-items-center overflow-hidden rounded-[11px] bg-[var(--brand)] text-xs font-bold">
            {logo ? <img src={logo} alt="" className="h-full w-full object-cover" /> : getInitials(name || t("m.s1.21"))}
          </span>
          <div className="min-w-0"><b className="block truncate text-[13px] font-semibold">{name || "—"}</b><small className="text-[10px] uppercase tracking-[.08em] text-[oklch(78%_.07_200)]">{t("m.s1.22")}</small></div>
        </div>
      </div>
    </>
  );
}

// ─── 2. Bo'limlar va lavozimlar ───────────────────────────────────────────────

function ListBox({ kind, targetHospitalId }: { kind: "dep" | "pos"; targetHospitalId?: string }) {
  useT();
  const qc = useQueryClient();
  const { confirm } = useConfirmation();
  const api = kind === "dep" ? departmentsApi : positionsApi;
  const key = kind === "dep" ? "departments" : "positions";
  const params = targetHospitalId ? { targetHospitalId } : undefined;
  const [val, setVal] = useState("");
  const [edit, setEdit] = useState<{ id: string; v: string } | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const { data = [], isLoading } = useQuery({ queryKey: [key, targetHospitalId], queryFn: () => api.list(params) });
  const rows = data as any[];
  const cnt = (x: any) => x._count?.employees ?? 0;
  const inv = () => qc.invalidateQueries({ queryKey: [key] });

  const create = useMutation({
    mutationFn: (name: string) => {
      if (kind === "pos") return positionsApi.create({ name }, params);
      // Bo'lim kodi majburiy va muassasa ichida yagona — nomdan avtomatik yasaladi
      const base = name.split(/\s+/).map((w) => w[0]).join("").toUpperCase().replace(/[^A-ZА-ЯЎҚҒҲ0-9]/g, "").slice(0, 4) || "BLM";
      const used = new Set(rows.map((r) => r.code));
      let code = base, i = 2;
      while (used.has(code)) code = `${base}${i++}`;
      return departmentsApi.create({ name, code, description: "" }, params);
    },
    onSuccess: (r: any) => { inv(); setFresh(r?.id ?? r?.data?.id ?? null); setVal(""); toast.success(kind === "dep" ? t("m.s1.23") : t("m.s1.24")); },
    onError: (e) => toast.error(errText(e)),
  });
  const update = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => api.update(id, { name }),
    onSuccess: () => { inv(); toast.success(t("m.s1.25")); },
    onError: (e) => toast.error(errText(e, t("m.s1.26"))),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.delete(id),
    onSuccess: () => { inv(); toast.success(t("m.s1.27")); },
    onError: (e) => toast.error(errText(e, t("m.s1.28"))),
  });
  const saveEdit = (save: boolean) => {
    if (edit && save) {
      const x = rows.find((r) => r.id === edit.id);
      if (edit.v.trim() && edit.v.trim() !== x?.name) update.mutate({ id: edit.id, name: edit.v.trim() });
    }
    setEdit(null);
  };
  const title = kind === "dep" ? t("m.s1.29") : t("m.s1.30");
  const Icon = kind === "dep" ? Building : Briefcase;

  return (
    <div className="card flex flex-col gap-4 p-5">
      <SectionHead small icon={Icon} title={title} desc={t("m.s1.31", { length: rows.length, v1: rows.reduce((s, x) => s + cnt(x), 0) })} />
      <form className="flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        const v = val.trim();
        if (!v) return;
        if (rows.some((x) => x.name.toLowerCase() === v.toLowerCase())) { toast.error(t("m.s1.32")); return; }
        create.mutate(v);
      }}>
        <input value={val} onChange={(e) => setVal(e.target.value)} maxLength={80} className="input-field flex-1"
          placeholder={kind === "dep" ? t("m.s1.33") : t("m.s1.34")} aria-label={kind === "dep" ? t("m.s1.33") : t("m.s1.34")} />
        <button type="submit" className="btn-primary !px-3" disabled={create.isPending || !val.trim()} aria-label={t("m.s1.35")}><Plus className="h-4 w-4" /></button>
      </form>
      <div className="flex max-h-[460px] flex-col overflow-y-auto">
        {isLoading ? [0, 1, 2].map((i) => <div key={i} className="my-1 h-9 animate-pulse rounded-[10px] bg-[var(--bg-soft)]" />)
          : rows.length ? rows.map((x) => (
            <div key={x.id} className={cn("group flex items-center gap-2.5 rounded-[10px] border-t border-[var(--border)] px-1.5 py-[9px] transition-colors first:border-t-0 hover:bg-[var(--bg-soft)]", fresh === x.id && "oc-row bg-[var(--brand-soft)]")}>
              {edit?.id === x.id ? (
                <>
                  <input autoFocus value={edit?.v ?? ""} aria-label={t("m.s1.36")} onFocus={(e) => e.target.select()}
                    onChange={(e) => setEdit({ id: x.id, v: e.target.value })} onBlur={() => saveEdit(true)}
                    onKeyDown={(e) => { if (e.key === "Enter") saveEdit(true); if (e.key === "Escape") saveEdit(false); }}
                    className="h-[34px] min-w-0 flex-1 rounded-[9px] border border-[var(--brand)] bg-[var(--bg-card)] px-2.5 text-sm font-medium shadow-[0_0_0_3px_var(--brand-soft)] outline-none" />
                  <span className="hidden text-xs text-[var(--text-muted)] sm:inline">{t("m.s1.37")}</span>
                </>
              ) : (
                <>
                  <span className="min-w-0 flex-1 truncate font-medium">{x.name}</span>
                  <span className="text-xs tabular-nums text-[var(--text-muted)]">{t("m.lf22.1", { v1: cnt(x) })}</span>
                  <span className="flex gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 max-sm:opacity-100">
                    <button type="button" aria-label={t("m.s1.38")} onClick={() => setEdit({ id: x.id, v: x.name })} className="grid h-[30px] w-[30px] place-items-center rounded-[9px] text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"><Pencil className="h-[15px] w-[15px]" /></button>
                    <button type="button" aria-label={t("m.s1.12")} className="grid h-[30px] w-[30px] place-items-center rounded-[9px] text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--danger-strong)]"
                      onClick={() => void confirm({
                        title: kind === "dep" ? t("m.s1.39") : t("m.s1.40"),
                        description: cnt(x) ? t(kind === "dep" ? "m.s1.x.depBusy" : "m.s1.x.posBusy", { name: x.name, v1: cnt(x) }) : t("m.s1.42", { name: x.name }),
                        confirmLabel: t("m.s1.12"), tone: "danger",
                      }).then((ok) => ok && remove.mutate(x.id))}>
                      <Trash2 className="h-[15px] w-[15px]" />
                    </button>
                  </span>
                </>
              )}
            </div>
          )) : (
            <div className="flex flex-col items-center px-5 py-12 text-center text-[13px] text-[var(--text-muted)]"><Icon className="mb-2 h-8 w-8 opacity-60" />{kind === "dep" ? t("m.s1.43") : t("m.s1.44")}</div>
          )}
      </div>
    </div>
  );
}

// ─── 4. Terminallar: DIRECTOR/ADMIN faqat holatni ko'radi ──────────────────────
// Ulash, sinxronlash, o'chirish — Superadmin → Muassasalar (terminal kartochkasi)

const termState = (tx: any): "on" | "off" | "dis" => (!tx.isActive ? "dis" : tx.onlineStatus === "online" ? "on" : "off");

function useTerminals(hospitalId?: string) {
  return useQuery({
    queryKey: ["settings-terminals", hospitalId],
    queryFn: () => hikvisionApi.getTerminals(hospitalId as string).then((r: any) => (Array.isArray(r.data) ? r.data : Array.isArray(r.data?.data) ? r.data.data : [])),
    enabled: !!hospitalId,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

function TerminalsPanel({ hospitalId }: { hospitalId?: string }) {
  useT();
  const { data = [], isLoading, isError, refetch } = useTerminals(hospitalId);
  const T = data as any[];
  const c = (s: string) => T.filter((tx) => termState(tx) === s).length;
  const ST = {
    on: { dot: "bg-[var(--success)] animate-pulse", txt: "text-[var(--success-strong)]", pill: "bg-[var(--success-soft)] text-[var(--success-strong)]", label: t("m.s1.45") },
    off: { dot: "bg-[var(--danger)]", txt: "text-[var(--danger-strong)]", pill: "bg-[var(--danger-soft)] text-[var(--danger-strong)]", label: t("m.s1.46") },
    dis: { dot: "bg-[var(--border-strong)]", txt: "text-[var(--text-muted)]", pill: "bg-[var(--bg-soft)] text-[var(--text-muted)]", label: t("m.s1.47") },
  };
  return (
    <div className="card flex flex-col gap-4 p-5">
      <SectionHead title={t("m.s1.48")} desc={t("m.s1.49")} />
      <div className="flex flex-wrap gap-x-[18px] gap-y-2 text-[13px] text-[var(--text-muted)]">
        {([["on", t("m.r3.1"), "bg-[var(--success)]"], ["off", t("m.s1.50"), "bg-[var(--danger)]"], ["dis", t("m.r3.2"), "bg-[var(--border-strong)]"]] as const).map(([k, l, d]) => (
          <span key={k}><i className={cn("mr-1.5 inline-block h-2 w-2 rounded-full align-[1px]", d)} /><b className="font-semibold tabular-nums text-[var(--text-primary)]">{c(k)}</b> {l}</span>
        ))}
      </div>
      {isError ? (
        <div className="flex items-center gap-2.5 rounded-[12px] bg-[var(--danger-soft)] px-3.5 py-2.5 text-[13px] text-[var(--danger-strong)]"><AlertCircle className="h-4 w-4" />{t("m.s1.51")}<button type="button" className="ml-auto font-semibold underline" onClick={() => void refetch()}>{t("m.s1.52")}</button></div>
      ) : isLoading ? (
        [0, 1].map((i) => <div key={i} className="h-[74px] animate-pulse rounded-2xl bg-[var(--bg-soft)]" />)
      ) : T.length ? (
        <div className="flex flex-col gap-2.5">
          {T.map((tx) => {
            const s = termState(tx), st = ST[s];
            return (
              <div key={tx.id} className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3.5 rounded-2xl border border-[var(--border)] p-3.5">
                <span className="relative grid h-11 w-11 place-items-center rounded-[14px] bg-[var(--bg-soft)]">
                  <ScanFace className="h-5 w-5" />
                  <i className={cn("absolute -bottom-[3px] -right-[3px] h-3 w-3 rounded-full shadow-[0_0_0_3px_var(--bg-card)]", st.dot)} />
                </span>
                <div className="min-w-0">
                  <b className="block truncate font-semibold">{tx.name}</b>
                  <div className={cn("mt-0.5 truncate text-xs", st.txt)}>{s === "dis" ? "—" : formatTerminalConnectivity(tx)}</div>
                </div>
                <span className={cn("whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-semibold", st.pill)}>{st.label}</span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center px-5 py-10 text-center text-[13px] text-[var(--text-muted)]"><Cpu className="mb-2 h-8 w-8 opacity-60" />{t("m.s1.53")}</div>
      )}
      {c("off") > 0 && (
        <div className="flex items-center gap-2.5 rounded-[12px] bg-[var(--danger-soft)] px-3.5 py-2.5 text-[13px] text-[var(--danger-strong)]">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          <span>{t("m.s1.54")} <a href="https://t.me/staffpluse_support" target="_blank" rel="noopener noreferrer" className="font-semibold underline">@staffpluse_support</a></span>
        </div>
      )}
      <p className="m-0 flex items-center gap-1.5 text-[13px] text-[var(--text-muted)]"><Info className="h-4 w-4 flex-shrink-0" />{t("m.s1.55")}</p>
    </div>
  );
}

// ─── 6. Push xabarnomalar ──────────────────────────────────────────────────────

function PushPanel() {
  useT();
  const { supported, permission, subscribed, loading, lastError, subscribe, unsubscribe } = usePushNotification();
  const denied = permission === "denied";
  const toggle = async () => {
    if (subscribed) { await unsubscribe(); return; }
    const { ok, error } = await subscribe();
    if (ok) toast.success(t("m.s1.56"));
    else toast.error(error || t("m.s1.57"));
  };
  const BellI = subscribed ? BellRing : denied ? BellOff : Bell;
  return (
    <div className="card flex flex-col gap-4 p-5">
      <SectionHead title={t("m.s1.58")} desc={t("m.s1.59")} />
      {!supported ? (
        <p className="py-4 text-center text-sm text-[var(--text-muted)]">{t("m.s1.60")}</p>
      ) : (
        <div className="flex items-center gap-4 rounded-[18px] border border-[var(--border)] p-[18px]">
          <span className={cn("grid h-[54px] w-[54px] flex-shrink-0 place-items-center rounded-[18px]", subscribed ? "bg-[var(--brand-soft)] text-[var(--brand-strong)]" : "bg-[var(--bg-soft)] text-[var(--text-muted)]")}>
            <BellI className={cn("h-6 w-6", subscribed && "origin-top animate-[bell-ring_.8s_ease_1]")} />
          </span>
          <div className="min-w-0 flex-1">
            <b className="block text-[15px] font-semibold">{subscribed ? t("m.s1.61") : denied ? t("m.s1.62") : t("m.s1.63")}</b>
            <small className="text-[13px] text-[var(--text-muted)]">{denied ? pushPermissionHelp(true) : lastError || t("m.s1.65")}</small>
          </div>
          {!denied && (
            <button type="button" role="switch" aria-checked={subscribed} aria-label={t("m.s1.58")} disabled={loading} onClick={() => void toggle()}
              className={cn("relative h-6 w-10 flex-shrink-0 rounded-full transition-colors disabled:opacity-50", subscribed ? "bg-[var(--success)]" : "bg-[var(--border-strong)]")}>
              <span className={cn("absolute left-[3px] top-[3px] h-[18px] w-[18px] rounded-full bg-white shadow transition-transform duration-200", subscribed && "translate-x-4")} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ─── SAHIFA ────────────────────────────────────────────────────────────────────

type TabKey = "account" | "general" | "structure" | "location" | "terminals" | "telegram" | "notifications";

export default function SettingsPage() {
  useT();
  const { user, selectedHospital } = useAuthStore();
  const superLike = isSuperLike(user?.role);
  const targetHospitalId = superLike ? selectedHospital?.id || undefined : undefined;
  const own = user?.role === "DIRECTOR" || user?.role === "ADMIN";
  const botHospitalId = superLike ? targetHospitalId : own ? user?.hospitalId || undefined : undefined;
  const canLocation = own || (superLike && !!targetHospitalId);
  const termHospitalId = own ? user?.hospitalId || undefined : undefined;
  const { data: terms = [] } = useTerminals(termHospitalId);
  const offTerms = (terms as any[]).filter((tx) => termState(tx) === "off").length;

  const tabs: { key: TabKey; label: string; icon: React.ElementType; badge?: number }[] = [
    { key: "account", label: t("m.s1.66"), icon: UserRound },
    ...(own || (superLike && targetHospitalId) ? [{ key: "general" as const, label: t("m.s1.67"), icon: ImageUp }] : []),
    { key: "structure", label: t("m.s1.68"), icon: Network },
    ...(canLocation ? [{ key: "location" as const, label: t("m.s1.69"), icon: MapPin }] : []),
    ...(own ? [{ key: "terminals" as const, label: t("m.s1.48"), icon: Cpu, badge: offTerms }] : []),
    ...(botHospitalId ? [{ key: "telegram" as const, label: t("m.s1.70"), icon: Send }] : []),
    { key: "notifications", label: t("m.s1.71"), icon: Bell },
  ];
  const [active, setActive] = useState<TabKey | null>(null);
  // ?tab= orqali to'g'ridan ochiladi (masalan xodim sahifasidan "Yangi ish joyi qo'shish")
  useEffect(() => {
    const tx = new URLSearchParams(window.location.search).get("tab") as TabKey | null;
    if (tx) setActive(tx);
  }, []);
  const current = tabs.find((tx) => tx.key === active)?.key ?? tabs[0].key;
  const navRef = useRef<HTMLElement>(null);
  // Tor ekranda menyu gorizontal: faol bo'limni faqat menyu ichida ko'rinadigan joyga suramiz
  // (scrollIntoView butun sahifani ham surib yuborardi)
  useEffect(() => {
    const container = navRef.current;
    const el = container?.querySelector<HTMLElement>(`[data-tab="${current}"]`);
    if (!container || !el || container.scrollWidth <= container.clientWidth) return;
    const dx = el.getBoundingClientRect().left - container.getBoundingClientRect().left;
    container.scrollTo({ left: container.scrollLeft + dx - (container.clientWidth - el.offsetWidth) / 2, behavior: "smooth" });
  }, [current]);
  const select = (k: TabKey) => {
    setActive(k);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", k);
    window.history.replaceState(null, "", url.toString());
  };

  // Vazirlik muassasa sozlamalarini ko'rmaydi — faqat o'z hisobi
  if (user?.role === "MINISTRY") {
    return (
      <div className="min-h-screen">
        <Topbar title={t("m.s1.66")} subtitle={t("m.s1.72")} />
        <div className="mx-auto max-w-[1600px] p-4 lg:p-6"><AccountPanel /></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Topbar title={t("m.s1.73")} subtitle={t("m.s1.74")} />
      <div className="mx-auto grid max-w-[1600px] grid-cols-1 items-start gap-4 p-4 lg:p-6 min-[1100px]:grid-cols-[230px_minmax(0,1fr)]">
        <nav ref={navRef} role="tablist" aria-label={t("m.s1.75")}
          className="card oc-row flex gap-0.5 overflow-x-auto p-2 [scrollbar-width:none] min-[1100px]:sticky min-[1100px]:top-4 min-[1100px]:flex-col">
          {tabs.map(({ key, label, icon: Icon, badge }) => (
            <button key={key} type="button" role="tab" aria-selected={current === key} data-tab={key} onClick={() => select(key)}
              className={cn("flex flex-shrink-0 items-center gap-2.5 whitespace-nowrap rounded-[12px] px-3 py-2.5 text-left text-[13.5px] font-semibold transition-colors",
                current === key ? "bg-[var(--brand-soft)] text-[var(--brand-strong)]" : "text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]")}>
              <Icon className="h-[17px] w-[17px]" />{label}
              {!!badge && <em className="ml-auto rounded-full bg-[var(--danger)] px-[7px] py-px text-[11px] font-bold not-italic text-white" title={t("m.s1.46")}>{badge}</em>}
            </button>
          ))}
        </nav>
        <section key={current} role="tabpanel" className="oc-row flex min-w-0 flex-col gap-4">
          {current === "account" && <AccountPanel />}
          {current === "general" && <GeneralPanel hospitalId={superLike ? targetHospitalId : undefined} />}
          {current === "structure" && (
            <div className="grid grid-cols-1 gap-4 min-[1100px]:grid-cols-2">
              <ListBox kind="dep" targetHospitalId={targetHospitalId} />
              <ListBox kind="pos" targetHospitalId={targetHospitalId} />
            </div>
          )}
          {current === "location" && (
            <>
              <GeofencePanel hospitalId={superLike ? targetHospitalId : undefined} />
              <WorkSitesPanel targetHospitalId={superLike ? targetHospitalId : undefined} />
            </>
          )}
          {current === "terminals" && <TerminalsPanel hospitalId={termHospitalId} />}
          {current === "telegram" && botHospitalId && <TelegramBotAccessPanel hospitalId={botHospitalId} sendHospitalId={superLike} />}
          {current === "notifications" && <PushPanel />}
        </section>
      </div>
    </div>
  );
}
