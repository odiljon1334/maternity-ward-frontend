/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @next/next/no-img-element */
"use client";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertCircle, Bell, BellOff, BellRing, Briefcase, Building, CircleDot, Cpu, ImageUp, Info, Lock, MapPin,
  Network, Pencil, Plus, ScanFace, Send, Trash2, Upload,
} from "lucide-react";
import { authApi, departmentsApi, hikvisionApi, hospitalsApi, photoUrl, positionsApi } from "@/lib/api";
import { Topbar } from "@/components/layout/Topbar";
import { useAuthStore } from "@/stores/auth";
import { usePushNotification } from "@/hooks/usePushNotification";
import { cn, formatTerminalConnectivity, getInitials, isSuperLike } from "@/lib/utils";
import { useConfirmation } from "@/components/ui";
import { TelegramBotAccessPanel } from "@/components/settings/TelegramBotAccessPanel";
import { GeofencePanel } from "@/components/settings/GeofencePanel";
import { WorkSitesPanel } from "@/components/settings/WorkSitesPanel";

const errText = (e: any, fb = "Xatolik yuz berdi") => {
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
  const notYet = (e: any) => toast.error(e?.response?.status === 404 ? "Bu amal hali serverda yoqilmagan" : errText(e));
  useEffect(() => { if (hospital?.name) setName(hospital.name); }, [hospital?.name]);

  const nameMut = useMutation({
    mutationFn: () => (hospitalId ? hospitalsApi.update(hospitalId, { name: name.trim() }) : hospitalsApi.updateOwnInfo(name.trim())),
    onSuccess: () => { refresh(); toast.success("Shifoxona nomi yangilandi"); },
    onError: (e) => toast.error(errText(e)),
  });
  const logoMut = useMutation({
    mutationFn: (file: File) => (hospitalId ? hospitalsApi.updateLogo(hospitalId, file) : hospitalsApi.updateOwnLogo(file)),
    onSuccess: () => { refresh(); toast.success("Logotip yangilandi"); setPreview(null); },
    onError: (e) => { notYet(e); setPreview(null); },
  });
  const removeMut = useMutation({
    mutationFn: () => (hospitalId ? hospitalsApi.removeLogo(hospitalId) : hospitalsApi.removeOwnLogo()),
    onSuccess: () => { refresh(); toast.success("Logotip o‘chirildi"); },
    onError: notYet,
  });
  const take = (f?: File) => {
    if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { toast.error("Faqat PNG, JPG yoki WEBP"); return; }
    setPreview(URL.createObjectURL(f));
    logoMut.mutate(f);
  };
  const logo = preview || (hospital?.logoUrl ? photoUrl(hospital.logoUrl) : null);
  const dirty = !!hospital && name.trim() !== hospital.name;

  return (
    <>
      <div className="card flex flex-col gap-4 p-5">
        <SectionHead title="Muassasa ma’lumotlari" desc="Nomi va logotipi tizimning chap menyusida va hisobotlarda chiqadi" />
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-5">
          <button type="button" aria-label="Logotip yuklash" onClick={() => fileRef.current?.click()} disabled={logoMut.isPending}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); take(e.dataTransfer.files[0]); }}
            className={cn("grid h-28 w-28 place-items-center overflow-hidden rounded-[28px] border-2 border-dashed bg-[var(--bg-soft)] text-[var(--text-muted)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand-strong)]",
              drag ? "border-[var(--brand)] text-[var(--brand-strong)]" : "border-[var(--border)]", logoMut.isPending && "animate-pulse")}>
            {logo ? <img src={logo} alt="Logotip" className="h-full w-full object-cover" /> : <span className="grid place-items-center gap-1 text-[11.5px] font-semibold"><ImageUp className="h-7 w-7" />Logotip</span>}
          </button>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }} />
          <div className="flex flex-col gap-2.5">
            <b className="font-semibold">Logotip</b>
            <span className="text-[13px] text-[var(--text-muted)]">PNG yoki JPG, tavsiya etilgan hajm — 512x512. Faylni shu yerga tashlashingiz mumkin.</span>
            <div className="flex flex-wrap gap-2"><button type="button" onClick={() => fileRef.current?.click()} disabled={logoMut.isPending} className="btn-secondary !min-h-9 !px-3 !text-[13px]"><Upload className="h-4 w-4" />{logoMut.isPending ? "Yuklanmoqda..." : "Logotip yuklash"}</button>
              {(
                <button type="button" disabled={!hospital?.logoUrl || !!preview || removeMut.isPending} title={hospital?.logoUrl ? undefined : "Logotip yuklanmagan"}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-semibold text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger-strong)] disabled:opacity-50"
                  onClick={() => void confirm({ title: "Logotip o‘chirilsinmi?", description: "Menyu va hisobotlarda logotip o‘rniga bosh harflar ko‘rinadi.", confirmLabel: "O‘chirish", tone: "danger" }).then((ok) => ok && removeMut.mutate())}>
                  <Trash2 className="h-4 w-4" />O‘chirish
                </button>
              )}
            </div>
          </div>
        </div>
        <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">Shifoxona nomi
          <input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className="input-field font-normal" />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-3">
          {dirty ? <span className="flex items-center gap-[5px] text-xs text-[var(--warning-strong)]"><CircleDot className="h-3.5 w-3.5" />Saqlanmagan o‘zgarish bor</span> : <span />}
          <button type="button" className="btn-primary" disabled={!dirty || !name.trim() || nameMut.isPending} onClick={() => nameMut.mutate()}>{nameMut.isPending ? "Saqlanmoqda..." : "Saqlash"}</button>
        </div>
      </div>
      <div className="card flex flex-col gap-4 p-5">
        <SectionHead small title="Menyuda shunday ko‘rinadi" desc="O‘zgarishlar darhol shu namunada aks etadi" />
        <div className="flex max-w-[280px] items-center gap-2.5 rounded-[14px] bg-[oklch(20%_.018_245)] px-3.5 py-3 text-white">
          <span className="grid h-9 w-9 flex-shrink-0 place-items-center overflow-hidden rounded-[11px] bg-[var(--brand)] text-xs font-bold">
            {logo ? <img src={logo} alt="" className="h-full w-full object-cover" /> : getInitials(name || "StaffPlus PRO")}
          </span>
          <div className="min-w-0"><b className="block truncate text-[13px] font-semibold">{name || "—"}</b><small className="text-[10px] uppercase tracking-[.08em] text-[oklch(78%_.07_200)]">Enterprise</small></div>
        </div>
      </div>
    </>
  );
}

// ─── 2. Bo'limlar va lavozimlar ───────────────────────────────────────────────

function ListBox({ kind, targetHospitalId }: { kind: "dep" | "pos"; targetHospitalId?: string }) {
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
    onSuccess: (r: any) => { inv(); setFresh(r?.id ?? r?.data?.id ?? null); setVal(""); toast.success(kind === "dep" ? "Bo‘lim qo‘shildi" : "Lavozim qo‘shildi"); },
    onError: (e) => toast.error(errText(e)),
  });
  const update = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => api.update(id, { name }),
    onSuccess: () => { inv(); toast.success("Yangilandi"); },
    onError: (e) => toast.error(errText(e, "Yangilashda xatolik")),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.delete(id),
    onSuccess: () => { inv(); toast.success("O‘chirildi"); },
    onError: (e) => toast.error(errText(e, "O‘chirishda xatolik")),
  });
  const saveEdit = (save: boolean) => {
    if (edit && save) {
      const x = rows.find((r) => r.id === edit.id);
      if (edit.v.trim() && edit.v.trim() !== x?.name) update.mutate({ id: edit.id, name: edit.v.trim() });
    }
    setEdit(null);
  };
  const title = kind === "dep" ? "Bo‘limlar" : "Lavozimlar";
  const Icon = kind === "dep" ? Building : Briefcase;

  return (
    <div className="card flex flex-col gap-4 p-5">
      <SectionHead small icon={Icon} title={title} desc={`${rows.length} ta · ${rows.reduce((s, x) => s + cnt(x), 0)} xodim`} />
      <form className="flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        const v = val.trim();
        if (!v) return;
        if (rows.some((x) => x.name.toLowerCase() === v.toLowerCase())) { toast.error("Bu nom allaqachon bor"); return; }
        create.mutate(v);
      }}>
        <input value={val} onChange={(e) => setVal(e.target.value)} maxLength={80} className="input-field flex-1"
          placeholder={kind === "dep" ? "Yangi bo‘lim nomi" : "Yangi lavozim nomi"} aria-label={kind === "dep" ? "Yangi bo‘lim nomi" : "Yangi lavozim nomi"} />
        <button type="submit" className="btn-primary !px-3" disabled={create.isPending || !val.trim()} aria-label="Qo‘shish"><Plus className="h-4 w-4" /></button>
      </form>
      <div className="flex max-h-[460px] flex-col overflow-y-auto">
        {isLoading ? [0, 1, 2].map((i) => <div key={i} className="my-1 h-9 animate-pulse rounded-[10px] bg-[var(--bg-soft)]" />)
          : rows.length ? rows.map((x) => (
            <div key={x.id} className={cn("group flex items-center gap-2.5 rounded-[10px] border-t border-[var(--border)] px-1.5 py-[9px] transition-colors first:border-t-0 hover:bg-[var(--bg-soft)]", fresh === x.id && "oc-row bg-[var(--brand-soft)]")}>
              {edit?.id === x.id ? (
                <>
                  <input autoFocus value={edit?.v ?? ""} aria-label="Nomi" onFocus={(e) => e.target.select()}
                    onChange={(e) => setEdit({ id: x.id, v: e.target.value })} onBlur={() => saveEdit(true)}
                    onKeyDown={(e) => { if (e.key === "Enter") saveEdit(true); if (e.key === "Escape") saveEdit(false); }}
                    className="h-[34px] min-w-0 flex-1 rounded-[9px] border border-[var(--brand)] bg-[var(--bg-card)] px-2.5 text-sm font-medium shadow-[0_0_0_3px_var(--brand-soft)] outline-none" />
                  <span className="hidden text-xs text-[var(--text-muted)] sm:inline">Enter — saqlash · Esc — bekor</span>
                </>
              ) : (
                <>
                  <span className="min-w-0 flex-1 truncate font-medium">{x.name}</span>
                  <span className="text-xs tabular-nums text-[var(--text-muted)]">{cnt(x)} xodim</span>
                  <span className="flex gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 max-sm:opacity-100">
                    <button type="button" aria-label="Tahrirlash" onClick={() => setEdit({ id: x.id, v: x.name })} className="grid h-[30px] w-[30px] place-items-center rounded-[9px] text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"><Pencil className="h-[15px] w-[15px]" /></button>
                    <button type="button" aria-label="O‘chirish" className="grid h-[30px] w-[30px] place-items-center rounded-[9px] text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--danger-strong)]"
                      onClick={() => void confirm({
                        title: kind === "dep" ? "Bo‘lim o‘chirilsinmi?" : "Lavozim o‘chirilsinmi?",
                        description: cnt(x) ? `«${x.name}»da ${cnt(x)} ta xodim bor. Avval ularni boshqa ${kind === "dep" ? "bo‘limga" : "lavozimga"} o‘tkazing — aks holda server o‘chirishga ruxsat bermaydi.` : `«${x.name}» butunlay o‘chiriladi.`,
                        confirmLabel: "O‘chirish", tone: "danger",
                      }).then((ok) => ok && remove.mutate(x.id))}>
                      <Trash2 className="h-[15px] w-[15px]" />
                    </button>
                  </span>
                </>
              )}
            </div>
          )) : (
            <div className="flex flex-col items-center px-5 py-12 text-center text-[13px] text-[var(--text-muted)]"><Icon className="mb-2 h-8 w-8 opacity-60" />{kind === "dep" ? "Bo‘limlar yo‘q" : "Lavozimlar yo‘q"}</div>
          )}
      </div>
    </div>
  );
}

// ─── 4. Terminallar: DIRECTOR/ADMIN faqat holatni ko'radi ──────────────────────
// Ulash, sinxronlash, o'chirish — Superadmin → Muassasalar (terminal kartochkasi)

const termState = (t: any): "on" | "off" | "dis" => (!t.isActive ? "dis" : t.onlineStatus === "online" ? "on" : "off");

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
  const { data = [], isLoading, isError, refetch } = useTerminals(hospitalId);
  const T = data as any[];
  const c = (s: string) => T.filter((t) => termState(t) === s).length;
  const ST = {
    on: { dot: "bg-[var(--success)] animate-pulse", txt: "text-[var(--success-strong)]", pill: "bg-[var(--success-soft)] text-[var(--success-strong)]", label: "Onlayn" },
    off: { dot: "bg-[var(--danger)]", txt: "text-[var(--danger-strong)]", pill: "bg-[var(--danger-soft)] text-[var(--danger-strong)]", label: "Aloqa yo‘q" },
    dis: { dot: "bg-[var(--border-strong)]", txt: "text-[var(--text-muted)]", pill: "bg-[var(--bg-soft)] text-[var(--text-muted)]", label: "Nofaol" },
  };
  return (
    <div className="card flex flex-col gap-4 p-5">
      <SectionHead title="Terminallar" desc="Muassasangizga ulangan Face ID terminallarining holati" />
      <div className="flex flex-wrap gap-x-[18px] gap-y-2 text-[13px] text-[var(--text-muted)]">
        {([["on", "onlayn", "bg-[var(--success)]"], ["off", "aloqa yo‘q", "bg-[var(--danger)]"], ["dis", "nofaol", "bg-[var(--border-strong)]"]] as const).map(([k, l, d]) => (
          <span key={k}><i className={cn("mr-1.5 inline-block h-2 w-2 rounded-full align-[1px]", d)} /><b className="font-semibold tabular-nums text-[var(--text-primary)]">{c(k)}</b> {l}</span>
        ))}
      </div>
      {isError ? (
        <div className="flex items-center gap-2.5 rounded-[12px] bg-[var(--danger-soft)] px-3.5 py-2.5 text-[13px] text-[var(--danger-strong)]"><AlertCircle className="h-4 w-4" />Terminallar ro‘yxatini yuklab bo‘lmadi.<button type="button" className="ml-auto font-semibold underline" onClick={() => void refetch()}>Qayta urinish</button></div>
      ) : isLoading ? (
        [0, 1].map((i) => <div key={i} className="h-[74px] animate-pulse rounded-2xl bg-[var(--bg-soft)]" />)
      ) : T.length ? (
        <div className="flex flex-col gap-2.5">
          {T.map((t) => {
            const s = termState(t), st = ST[s];
            return (
              <div key={t.id} className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3.5 rounded-2xl border border-[var(--border)] p-3.5">
                <span className="relative grid h-11 w-11 place-items-center rounded-[14px] bg-[var(--bg-soft)]">
                  <ScanFace className="h-5 w-5" />
                  <i className={cn("absolute -bottom-[3px] -right-[3px] h-3 w-3 rounded-full shadow-[0_0_0_3px_var(--bg-card)]", st.dot)} />
                </span>
                <div className="min-w-0">
                  <b className="block truncate font-semibold">{t.name}</b>
                  <div className={cn("mt-0.5 truncate text-xs", st.txt)}>{s === "dis" ? "—" : formatTerminalConnectivity(t)}</div>
                </div>
                <span className={cn("whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-semibold", st.pill)}>{st.label}</span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center px-5 py-10 text-center text-[13px] text-[var(--text-muted)]"><Cpu className="mb-2 h-8 w-8 opacity-60" />Hali terminal ulanmagan</div>
      )}
      {c("off") > 0 && (
        <div className="flex items-center gap-2.5 rounded-[12px] bg-[var(--danger-soft)] px-3.5 py-2.5 text-[13px] text-[var(--danger-strong)]">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          <span>Terminal bilan aloqa yo‘q. Quvvat va tarmoq kabelini tekshiring — muammo davom etsa, qo‘llab-quvvatlashga yozing: <a href="https://t.me/staffpluse_support" target="_blank" rel="noopener noreferrer" className="font-semibold underline">@staffpluse_support</a></span>
        </div>
      )}
      <p className="m-0 flex items-center gap-1.5 text-[13px] text-[var(--text-muted)]"><Info className="h-4 w-4 flex-shrink-0" />Terminal ulash, sinxronlash va sozlash StaffPlusPRO jamoasi tomonidan amalga oshiriladi.</p>
    </div>
  );
}

// ─── 6. Push xabarnomalar ──────────────────────────────────────────────────────

function PushPanel() {
  const { supported, permission, subscribed, loading, lastError, subscribe, unsubscribe } = usePushNotification();
  const denied = permission === "denied";
  const toggle = async () => {
    if (subscribed) { await unsubscribe(); return; }
    const ok = await subscribe();
    if (ok) toast.success("Push xabarnomalar yoqildi! 🔔");
    else toast.error(lastError || "Push xabarnomani yoqib bo‘lmadi. Qayta urinib ko‘ring.");
  };
  const BellI = subscribed ? BellRing : denied ? BellOff : Bell;
  return (
    <div className="card flex flex-col gap-4 p-5">
      <SectionHead title="Push xabarnomalar" desc="Tizim xabarlari shu qurilma brauzeriga keladi" />
      {!supported ? (
        <p className="py-4 text-center text-sm text-[var(--text-muted)]">Bu brauzer push xabarnomalarni qo‘llab-quvvatlamaydi</p>
      ) : (
        <div className="flex items-center gap-4 rounded-[18px] border border-[var(--border)] p-[18px]">
          <span className={cn("grid h-[54px] w-[54px] flex-shrink-0 place-items-center rounded-[18px]", subscribed ? "bg-[var(--brand-soft)] text-[var(--brand-strong)]" : "bg-[var(--bg-soft)] text-[var(--text-muted)]")}>
            <BellI className={cn("h-6 w-6", subscribed && "origin-top animate-[bell-ring_.8s_ease_1]")} />
          </span>
          <div className="min-w-0 flex-1">
            <b className="block text-[15px] font-semibold">{subscribed ? "Push xabarnomalar yoqilgan" : denied ? "Brauzer ruxsat bermagan" : "Push xabarnomalar o‘chirilgan"}</b>
            <small className="text-[13px] text-[var(--text-muted)]">{denied ? "Manzil satridagi qulf belgisi → Bildirishnomalar → Ruxsat berish" : lastError || "Ta’til tasdiqlanganda, maosh hisoblanganda darhol xabar oling · faqat shu qurilma uchun"}</small>
          </div>
          {!denied && (
            <button type="button" role="switch" aria-checked={subscribed} aria-label="Push xabarnomalar" disabled={loading} onClick={() => void toggle()}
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

type TabKey = "general" | "structure" | "location" | "terminals" | "telegram" | "notifications";

export default function SettingsPage() {
  const { user, selectedHospital } = useAuthStore();
  const superLike = isSuperLike(user?.role);
  const targetHospitalId = superLike ? selectedHospital?.id || undefined : undefined;
  const own = user?.role === "DIRECTOR" || user?.role === "ADMIN";
  const botHospitalId = superLike ? targetHospitalId : own ? user?.hospitalId || undefined : undefined;
  const canLocation = own || (superLike && !!targetHospitalId);
  const termHospitalId = own ? user?.hospitalId || undefined : undefined;
  const { data: terms = [] } = useTerminals(termHospitalId);
  const offTerms = (terms as any[]).filter((t) => termState(t) === "off").length;

  const tabs: { key: TabKey; label: string; icon: React.ElementType; badge?: number }[] = [
    ...(own || (superLike && targetHospitalId) ? [{ key: "general" as const, label: "Muassasa", icon: ImageUp }] : []),
    { key: "structure", label: "Bo‘limlar va lavozimlar", icon: Network },
    ...(canLocation ? [{ key: "location" as const, label: "Joylashuv (GPS)", icon: MapPin }] : []),
    ...(own ? [{ key: "terminals" as const, label: "Terminallar", icon: Cpu, badge: offTerms }] : []),
    ...(botHospitalId ? [{ key: "telegram" as const, label: "Telegram bot", icon: Send }] : []),
    { key: "notifications", label: "Bildirishnomalar", icon: Bell },
  ];
  const [active, setActive] = useState<TabKey | null>(null);
  // ?tab= orqali to'g'ridan ochiladi (masalan xodim sahifasidan "Yangi ish joyi qo'shish")
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab") as TabKey | null;
    if (t) setActive(t);
  }, []);
  const current = tabs.find((t) => t.key === active)?.key ?? tabs[0].key;
  const select = (k: TabKey) => {
    setActive(k);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", k);
    window.history.replaceState(null, "", url.toString());
  };

  if (user?.role === "MINISTRY") {
    return (
      <div className="min-h-screen">
        <Topbar title="Sozlamalar" />
        <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
          <span className="mb-4 grid h-14 w-14 place-items-center rounded-[18px] bg-[var(--bg-soft)] text-[var(--text-muted)]"><Lock className="h-6 w-6" /></span>
          <p className="mb-1 text-lg font-semibold">Kirish taqiqlangan</p>
          <p className="text-sm text-[var(--text-muted)]">Sozlamalar sahifasi faqat muassasa administratorlari uchun.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Topbar title="Sozlamalar" subtitle="Muassasa, tuzilma, joylashuv, terminallar va bildirishnomalar" />
      <div className="mx-auto grid max-w-[1600px] grid-cols-1 items-start gap-4 p-4 lg:p-6 min-[1100px]:grid-cols-[230px_minmax(0,1fr)]">
        <nav role="tablist" aria-label="Sozlamalar bo‘limlari"
          className="card oc-row flex gap-0.5 overflow-x-auto p-2 [scrollbar-width:none] min-[1100px]:sticky min-[1100px]:top-4 min-[1100px]:flex-col">
          {tabs.map(({ key, label, icon: Icon, badge }) => (
            <button key={key} type="button" role="tab" aria-selected={current === key} onClick={() => select(key)}
              className={cn("flex flex-shrink-0 items-center gap-2.5 whitespace-nowrap rounded-[12px] px-3 py-2.5 text-left text-[13.5px] font-semibold transition-colors",
                current === key ? "bg-[var(--brand-soft)] text-[var(--brand-strong)]" : "text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]")}>
              <Icon className="h-[17px] w-[17px]" />{label}
              {!!badge && <em className="ml-auto rounded-full bg-[var(--danger)] px-[7px] py-px text-[11px] font-bold not-italic text-white" title="Aloqa yo‘q">{badge}</em>}
            </button>
          ))}
        </nav>
        <section key={current} role="tabpanel" className="oc-row flex min-w-0 flex-col gap-4">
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
