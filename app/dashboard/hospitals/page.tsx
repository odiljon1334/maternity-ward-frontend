/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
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

const err = (e: any) => toast.error(e?.response?.data?.message || "Xatolik");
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
  const qc = useQueryClient();
  const { register, handleSubmit, formState: { errors } } = useForm<HospForm>({
    defaultValues: { name: hospital?.name ?? "", code: hospital?.code ?? "", address: hospital?.address ?? "", phone: hospital?.phone ?? "" },
  });
  const m = useMutation({
    mutationFn: (d: HospForm) => (hospital ? hospitalsApi.update(hospital.id, d) : hospitalsApi.create(d)),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["hospitals"] }); toast.success(hospital ? "Yangilandi" : "Muassasa qo‘shildi"); onClose(); },
    onError: err,
  });
  return (
    <Modal title={hospital ? "Muassasani tahrirlash" : "Yangi muassasa"} sub={hospital ? `${hospital.name} · ${hospital.code}` : "Mijoz muassasasini tizimga qo‘shish"} onClose={onClose}
      footer={<><button type="button" className="btn-secondary" onClick={onClose}>Bekor qilish</button><button type="submit" form="hosp-f" className="btn-primary" disabled={m.isPending}>{m.isPending ? "Saqlanmoqda..." : hospital ? "Saqlash" : "Qo‘shish"}</button></>}>
      <form id="hosp-f" onSubmit={handleSubmit((d) => m.mutate(d))} className="flex flex-col gap-3.5">
        <Field label="Nomi *" error={errors.name?.message}><input {...register("name", { required: "Nom kiritish shart" })} className={cn("input-field font-normal", errors.name && "!border-[var(--danger)]")} placeholder="1-son Tug‘ruq majmuasi" /></Field>
        <Field label="Kod *" error={errors.code?.message} hint={hospital ? "Kod o‘zgartirib bo‘lmaydi" : undefined}><input {...register("code", { required: "Kod kiritish shart" })} disabled={!!hospital} className={cn("input-field font-mono font-normal", errors.code && "!border-[var(--danger)]")} placeholder="TUG-04" /></Field>
        <Field label="Manzil"><input {...register("address")} className="input-field font-normal" placeholder="Andijon sh., Bobur shoh ko‘chasi" /></Field>
        <Field label="Telefon"><input {...register("phone")} inputMode="tel" className="input-field font-normal" placeholder="+998711234567" /></Field>
      </form>
    </Modal>
  );
}

// ── Direktor yaratish / tahrirlash / almashtirish ─
type DirCreate = { username: string; password: string; fullName: string; phone?: string };
type DirEdit = { fullName: string; phone?: string; password?: string };
function DirectorModal({ hospital, onClose }: { hospital: any; onClose: () => void }) {
  const qc = useQueryClient();
  const dir = hospital.directorId ? { name: hospital.directorName, username: hospital.directorUsername, phone: hospital.directorPhone } : null;
  const [replace, setReplace] = useState(false);
  const create = !dir || replace;
  const cf = useForm<DirCreate>({ defaultValues: { username: "", password: "", fullName: "", phone: "" } });
  const ef = useForm<DirEdit>({ defaultValues: { fullName: dir?.name ?? "", phone: dir?.phone ?? "", password: "" } });
  const done = (msg: string) => { qc.invalidateQueries({ queryKey: ["hospitals"] }); toast.success(msg); onClose(); };
  const cm = useMutation({ mutationFn: (d: DirCreate) => hospitalsApi.createDirector(hospital.id, d), onSuccess: () => done(replace ? "Direktor almashtirildi" : "Direktor yaratildi"), onError: err });
  const em = useMutation({
    mutationFn: (d: DirEdit) => hospitalsApi.updateDirector(hospital.id, { fullName: d.fullName, phone: d.phone || undefined, ...(d.password ? { password: d.password } : {}) }),
    onSuccess: () => done("Direktor yangilandi"), onError: err,
  });
  const pending = cm.isPending || em.isPending;
  const ce = cf.formState.errors, ee = ef.formState.errors;
  return (
    <Modal title={replace ? "Direktorni almashtirish" : dir ? "Direktorni tahrirlash" : "Direktor yaratish"} sub={hospital.name} onClose={onClose}
      footer={<><button type="button" className="btn-secondary" onClick={replace ? () => setReplace(false) : onClose}>{replace ? "Orqaga" : "Bekor qilish"}</button>
        <button type="submit" form="dir-f" className="btn-primary" disabled={pending}>{pending ? "Saqlanmoqda..." : replace ? "Almashtirish" : dir ? "Saqlash" : "Yaratish"}</button></>}>
      {create ? (
        <form id="dir-f" key="c" onSubmit={cf.handleSubmit((d) => cm.mutate(d))} className="flex flex-col gap-3.5">
          {replace && dir && (
            <div className="flex gap-2.5 rounded-[12px] bg-[var(--warning-soft)] px-3 py-2.5 text-[12.5px] text-[var(--warning-strong)]">
              <TriangleAlert className="mt-px h-4 w-4 flex-none" /><span><b>{dir.name}</b> ({dir.username}) — roli <b>EMPLOYEE</b> ga o‘zgartiriladi.</span>
            </div>
          )}
          <Field label="F.I.O *" error={ce.fullName?.message}><input {...cf.register("fullName", { required: "Ism shart" })} className="input-field font-normal" placeholder="Aziz Karimov" /></Field>
          <Field label="Login *" error={ce.username?.message}><input {...cf.register("username", { required: "Login shart", minLength: { value: 4, message: "Kamida 4 belgi" } })} autoComplete="off" className="input-field font-mono font-normal" placeholder="director4" /></Field>
          <Field label="Parol *" error={ce.password?.message}><input {...cf.register("password", { required: "Parol shart", minLength: { value: 6, message: "Kamida 6 belgi" } })} type="password" autoComplete="new-password" className="input-field font-normal" placeholder="••••••••" /></Field>
          <Field label="Telefon"><input {...cf.register("phone")} inputMode="tel" className="input-field font-normal" placeholder="+998901234567" /></Field>
        </form>
      ) : (
        <form id="dir-f" key="e" onSubmit={ef.handleSubmit((d) => em.mutate(d))} className="flex flex-col gap-3.5">
          <div className="flex items-center gap-3 rounded-[12px] bg-[var(--bg-soft)] px-3 py-2.5">
            <Ava name={dir!.name || "?"} size={34} />
            <div className="min-w-0 flex-1"><b className="block truncate text-[13.5px] font-semibold">{dir!.name}</b><span className="font-mono text-xs text-[var(--text-muted)]">@{dir!.username} · login o‘zgarmaydi</span></div>
            <button type="button" onClick={() => setReplace(true)} className="h-8 rounded-[10px] px-2.5 text-[12.5px] font-semibold text-[var(--warning-strong)] hover:bg-[var(--warning-soft)]">Almashtirish</button>
          </div>
          <Field label="F.I.O *" error={ee.fullName?.message}><input {...ef.register("fullName", { required: "Ism shart" })} className="input-field font-normal" /></Field>
          <Field label="Telefon"><input {...ef.register("phone")} inputMode="tel" className="input-field font-normal" placeholder="+998901234567" /></Field>
          <Field label="Yangi parol" error={ee.password?.message} hint="Bo‘sh qoldirilsa o‘zgarmaydi"><input {...ef.register("password", { minLength: { value: 6, message: "Kamida 6 belgi" } })} type="password" autoComplete="new-password" className="input-field font-normal" placeholder="••••••••" /></Field>
        </form>
      )}
    </Modal>
  );
}

type St = "" | "on" | "blk" | "debt";
const PAY: Record<string, [string, string]> = {
  PAID: ["To‘langan", "bg-[var(--success-soft)] text-[var(--success-strong)]"],
  PENDING: ["Kutilmoqda", "bg-[var(--warning-soft)] text-[var(--warning-strong)]"],
  OVERDUE: ["Qarzdor", "bg-[var(--danger-soft)] text-[var(--danger-strong)]"],
};

export default function HospitalsPage() {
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
    (terms as any[]).forEach((t) => { const x = m.get(t.hospitalId) ?? { all: 0, on: 0 }; x.all++; if (t.onlineStatus === "online") x.on++; m.set(t.hospitalId, x); });
    return m;
  }, [terms]);
  const payMap = useMemo(() => new Map((pays as any[]).map((p) => [p.hospitalId, p.status as string])), [pays]);

  const H = hospitals as any[];
  const stOf = (h: any): St => (h.isBlocked ? "blk" : payMap.get(h.id) === "OVERDUE" ? "debt" : "on");
  const cnt = (s: St) => H.filter((h) => !s || stOf(h) === s).length;
  const list = H.filter((h) => (!st || stOf(h) === st) && (!q || `${h.name} ${h.code} ${h.directorName ?? ""}`.toLowerCase().includes(q.toLowerCase())));

  const inv = () => qc.invalidateQueries({ queryKey: ["hospitals"] });
  const del = useMutation({ mutationFn: (id: string) => hospitalsApi.delete(id), onSuccess: () => { inv(); toast.success("Muassasa o‘chirildi"); }, onError: err });
  const blk = useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => (on ? hospitalsApi.block(id) : hospitalsApi.unblock(id)),
    onSuccess: (_r, v) => { inv(); toast.success(v.on ? "Muassasa bloklandi" : "Blok olib tashlandi"); }, onError: err,
  });
  const mode = useMutation({
    mutationFn: ({ id, m }: { id: string; m: "STANDARD" | "POST_COVERAGE" }) => hospitalsApi.setSchedulePlanningMode(id, m),
    onSuccess: (_r, v) => { inv(); toast.success(v.m === "POST_COVERAGE" ? "Post bo‘yicha oylik grafik yoqildi" : "Oddiy grafik rejimi tiklandi"); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Grafik rejimini o‘zgartirib bo‘lmadi"),
  });

  // "Ko'rish": muassasani tanlab, tashkilot ko'rinishidagi Dashboard'ga o'tish
  const view = (h: any) => { setSelectedHospital(h); toast.success(`${h.name} tanlandi`); router.push("/dashboard"); };
  const askBlock = async (h: any) => {
    const on = !h.isBlocked;
    const ok = await confirm(on
      ? { title: "Muassasa bloklansinmi?", description: `“${h.name}” muassasasining barcha foydalanuvchilari — direktor, adminlar, bo‘lim boshliqlari va xodimlar — tizimdan darhol chiqariladi va login-parol bilan kira olmaydi. Telegram xabarlari yuborilmaydi. Terminal orqali davomat yozilishda davom etadi.`, confirmLabel: "Bloklash", tone: "danger" }
      : { title: "Blok ochilsinmi?", description: `“${h.name}” foydalanuvchilari yana tizimga kira oladi va Telegram xabarlari qayta yuboriladi.`, confirmLabel: "Blokni ochish" });
    if (ok) blk.mutate({ id: h.id, on });
  };
  const askMode = async (h: any, m: "STANDARD" | "POST_COVERAGE") => {
    if ((h.schedulePlanningMode || "STANDARD") === m) return;
    const ok = await confirm({
      title: m === "POST_COVERAGE" ? "24/7 post grafigi yoqilsinmi?" : "Oddiy grafik rejimiga qaytilsinmi?",
      description: m === "POST_COVERAGE"
        ? `“${h.name}” uchun post bo‘yicha oylik rejalashtirish ochiladi. Bu rejim tug‘ruqxona va uzluksiz postlar uchun mo‘ljallangan.`
        : `“${h.name}” uchun oddiy grafik rejimi tiklanadi. Mavjud post rejalari o‘chmaydi, faqat post moduli yashiriladi.`,
      confirmLabel: "Rejimni o‘zgartirish", tone: "warning",
    });
    if (ok) mode.mutate({ id: h.id, m });
  };
  const askTg = async (h: any) => {
    const ok = await confirm({ title: "Telegram obunalari uzilsinmi?", description: `“${h.name}” muassasasiga tegishli Telegram obunalari bekor qilinadi. Foydalanuvchilar qayta ulanishi kerak bo‘ladi.`, confirmLabel: "Obunalarni uzish", tone: "danger" });
    if (!ok) return;
    try { const r = await hospitalsApi.resetTelegramSubs(h.id); toast.success(r?.message || "Telegram obunalar o‘chirildi"); inv(); qc.invalidateQueries({ queryKey: ["telegram-subscriptions"] }); } catch (e) { err(e); }
  };
  const askDel = async (h: any) => {
    const ok = await confirm({ title: "Muassasa butunlay o‘chirilsinmi?", description: `“${h.name}” bilan birga uning barcha xodimlari, grafiklari va maosh ma’lumotlari o‘chadi. Bu amalni ortga qaytarib bo‘lmaydi.`, confirmLabel: "Butunlay o‘chirish", tone: "danger" });
    if (ok) del.mutate(h.id);
  };
  const enroll = async (h: any) => {
    setDl(h.id);
    try { const r = await employeesApi.exportEnrollPic({ targetHospitalId: h.id }); downloadBlob(r.data, `enroll_pic_${h.code}_${new Date().toISOString().slice(0, 10)}.zip`); toast.success("Enroll rasmlar yuklab olindi"); }
    catch { toast.error("Yuklab olishda xatolik"); } finally { setDl(null); }
  };

  const ib = "grid h-9 w-9 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)] disabled:opacity-50";
  return (
    <DashboardFrame title="Muassasalar" subtitle="Barcha mijoz muassasalarini boshqarish">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([["", "Jami", Building2], ["on", "Faol", CircleCheck], ["blk", "Bloklangan", Ban], ["debt", "Qarzdor", CreditCard]] as const).map(([k, l, I], j) => (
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
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nomi, kodi yoki direktor..." aria-label="Qidirish" className="input-field !pl-10" />
        </div>
        <span className="text-[13px] text-[var(--text-muted)]"><b className="text-[var(--text-primary)] tabular-nums">{list.length}</b> ta muassasa</span>
        {sa && <button type="button" onClick={() => setForm({ h: null })} className="btn-primary ml-auto"><Plus className="h-4 w-4" />Yangi muassasa</button>}
      </section>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="card h-[300px] animate-pulse" />)}</div>
      ) : list.length ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {list.map((h, k) => {
            const s = stOf(h), pay = payMap.get(h.id), t = termMap.get(h.id), pm = h.schedulePlanningMode || "STANDARD";
            return (
              <article key={h.id} className={cn("card oc-row flex flex-col gap-3.5 p-[18px]", s === "blk" && "ring-1 ring-[var(--danger)]/40")} style={{ animationDelay: `${Math.min(k, 9) * 35}ms` }}>
                <div className="flex items-start gap-3">
                  <HospLogo code={h.code} size={44} />
                  <div className="min-w-0 flex-1">
                    <b className="block truncate text-[15px] font-semibold leading-tight">{h.name}</b>
                    <span className="font-mono text-xs text-[var(--text-muted)]">{h.code}</span>
                  </div>
                  <Pill className={s === "blk" ? "bg-[var(--danger-soft)] text-[var(--danger-strong)]" : h.isActive ? "bg-[var(--success-soft)] text-[var(--success-strong)]" : "bg-[var(--bg-soft)] text-[var(--text-muted)]"}>
                    {s === "blk" ? "Bloklangan" : h.isActive ? "Faol" : "Nofaol"}
                  </Pill>
                </div>

                {(s === "blk" || s === "debt") && (
                  <div className="flex gap-2 rounded-[12px] bg-[var(--danger-soft)] px-3 py-2 text-[12px] leading-snug text-[var(--danger-strong)]">
                    <TriangleAlert className="mt-px h-3.5 w-3.5 flex-none" />
                    {s === "blk" ? "Admin tomonidan bloklangan — kirish va Telegram yopiq, terminal davomati yozilmoqda" : "To‘lov kechikkan — muddatni tekshiring"}
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {pay && PAY[pay] && <Pill className={PAY[pay][1]}><CreditCard className="mr-1 h-3 w-3" />{PAY[pay][0]}</Pill>}
                  <Pill className={h.telegramLinked ? "bg-[oklch(93%_.04_235)] text-[oklch(45%_.1_235)] dark:bg-[oklch(30%_.05_235)] dark:text-[oklch(84%_.07_235)]" : h.directorHasPhone ? "bg-[var(--warning-soft)] text-[var(--warning-strong)]" : "bg-[var(--bg-soft)] text-[var(--text-muted)]"}>
                    <Send className="mr-1 h-3 w-3" />{h.telegramLinked ? "Telegram ulangan" : h.directorHasPhone ? "Telegram ulanmagan" : "Direktor telefoni yo‘q"}
                  </Pill>
                </div>

                {h._count && (
                  <div className="grid grid-cols-3 gap-2">
                    {([["Xodim", h._count.employees], ["Bo‘lim", h._count.departments], ["Foydalanuvchi", h._count.users]] as const).map(([l, v]) => (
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
                  ) : <div className="flex items-center gap-2 font-semibold text-[var(--warning-strong)]"><TriangleAlert className="h-3.5 w-3.5" />Direktor biriktirilmagan</div>}
                  {h.address && <div className="flex items-center gap-2 text-[var(--text-muted)]"><MapPin className="h-3.5 w-3.5 flex-none" /><span className="truncate">{h.address}</span></div>}
                  {h.phone && <div className="flex items-center gap-2 text-[var(--text-muted)]"><Phone className="h-3.5 w-3.5 flex-none" /><span className="tabular-nums">{h.phone}</span></div>}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => setTermFor(h)} aria-label="Terminallarni boshqarish"
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border)] px-2.5 text-xs font-semibold hover:bg-[var(--bg-soft)]">
                    <i className={cn("h-2 w-2 rounded-full", !t?.all ? "bg-[var(--border-strong)]" : t.on < t.all ? "bg-[var(--danger)]" : "bg-[var(--success)]")} />
                    {t?.all ? `${t.on}/${t.all} terminal onlayn` : "Terminal ulanmagan"}<Settings2 className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  </button>
                  {sa && (
                    <div role="radiogroup" aria-label="Grafik rejimi" className="ml-auto flex gap-1 rounded-[10px] bg-[var(--bg-soft)] p-[3px]">
                      {([["STANDARD", "Oddiy grafik"], ["POST_COVERAGE", "24/7 post"]] as const).map(([v, l]) => (
                        <button key={v} type="button" role="radio" aria-checked={pm === v} disabled={mode.isPending} onClick={() => askMode(h, v)}
                          className={cn("h-7 rounded-[8px] px-2.5 text-[11.5px] font-semibold", pm === v ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-card" : "text-[var(--text-muted)]")}>{l}</button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-auto flex items-center gap-1 border-t border-[var(--border)] pt-3">
                  <button type="button" onClick={() => view(h)} className="btn-primary !min-h-9 flex-1"><Eye className="h-4 w-4" />Ko‘rish</button>
                  <button type="button" onClick={() => setForm({ h })} className={ib} title="Tahrirlash" aria-label="Tahrirlash"><Pencil className="h-4 w-4" /></button>
                  {sa && <button type="button" onClick={() => setDirFor(h)} className={ib} title={h.directorId ? "Direktorni tahrirlash" : "Direktor yaratish"} aria-label={h.directorId ? "Direktorni tahrirlash" : "Direktor yaratish"}><UserPlus className="h-4 w-4" /></button>}
                  <button type="button" onClick={() => enroll(h)} disabled={dl === h.id} className={ib} title="Enroll rasmlar (Hikvision zip)" aria-label="Enroll rasmlarni yuklab olish">
                    {dl === h.id ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--brand)]" /> : <Archive className="h-4 w-4" />}
                  </button>
                  {sa && (
                    <>
                      <button type="button" onClick={() => askTg(h)} className={ib} title="Telegram obunalarini uzish" aria-label="Telegram obunalarini uzish"><Unlink className="h-4 w-4" /></button>
                      <button type="button" onClick={() => askBlock(h)} disabled={blk.isPending} className={cn(ib, h.isBlocked ? "hover:!text-[var(--success-strong)]" : "hover:!bg-[var(--warning-soft)] hover:!text-[var(--warning-strong)]")}
                        title={h.isBlocked ? "Blokni ochish" : "Bloklash"} aria-label={h.isBlocked ? "Blokni ochish" : "Bloklash"}>{h.isBlocked ? <ShieldCheck className="h-4 w-4" /> : <ShieldOff className="h-4 w-4" />}</button>
                      <button type="button" onClick={() => askDel(h)} disabled={del.isPending} className={cn(ib, "hover:!bg-[var(--danger-soft)] hover:!text-[var(--danger-strong)]")} title="O‘chirish" aria-label="O‘chirish"><Trash2 className="h-4 w-4" /></button>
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
          <b className="block text-[15px]">{H.length ? "Hech qanday muassasa topilmadi" : "Hali muassasa qo‘shilmagan"}</b>
          {sa && !H.length && <button type="button" onClick={() => setForm({ h: null })} className="btn-primary mx-auto mt-4"><Plus className="h-4 w-4" />Birinchi muassasani qo‘shing</button>}
        </section>
      )}

      {form && <HospitalModal hospital={form.h} onClose={() => setForm(null)} />}
      {dirFor && <DirectorModal hospital={dirFor} onClose={() => setDirFor(null)} />}
      <TerminalModal open={!!termFor} hospital={termFor} onClose={() => { setTermFor(null); qc.invalidateQueries({ queryKey: ["all-terminals"] }); }} />
    </DashboardFrame>
  );
}
