/* eslint-disable @next/next/no-img-element */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import {
  AtSign, BadgeCheck, Briefcase, Building2, Camera, Check, Eye, EyeOff, Hash, Info, KeyRound,
  Laptop, Lock, Mail, Moon, Pencil, RefreshCw, Save, ShieldCheck, Sun, Trash2, UserRound,
} from "lucide-react";
import { authApi } from "@/lib/api";
import { meView, roleUz } from "@/lib/me";
import { cn, getAvatarColor, getInitials } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import { useConfirmation } from "@/components/ui";

const msg = (e: any, fb: string) =>
  e?.response?.status === 404 ? "Bu amal serverda hali yoqilmagan" : e?.response?.data?.message || fb;

function Card({ icon: I, tone, title, sub, children, className }: { icon: React.ElementType; tone: string; title: string; sub?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("card flex flex-col gap-4 p-5", className)}>
      <div className="flex items-start gap-3">
        <span className={cn("grid h-10 w-10 flex-none place-items-center rounded-[13px]", tone)}><I className="h-[19px] w-[19px]" /></span>
        <div className="min-w-0"><h2 className="text-[16px] font-semibold tracking-[-.01em]">{title}</h2>{sub && <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">{sub}</p>}</div>
      </div>
      {children}
    </section>
  );
}

function PwInput({ id, label, value, onChange, auto, invalid, hint }: { id: string; label: string; value: string; onChange: (v: string) => void; auto: string; invalid?: boolean; hint?: string }) {
  const [show, setShow] = useState(false);
  return (
    <label htmlFor={id} className="flex flex-col gap-1.5 text-[12.5px] font-semibold">
      {label}
      <span className="relative">
        <input id={id} type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={auto}
          className={cn("input-field !pr-11 font-normal", invalid && "!border-[var(--danger)]")} placeholder="••••••••" />
        <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Parolni yashirish" : "Parolni ko‘rsatish"}
          className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-[9px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)]">
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </span>
      {hint && <span className={cn("text-xs font-normal", invalid ? "text-[var(--danger-strong)]" : "text-[var(--text-muted)]")}>{hint}</span>}
    </label>
  );
}

const strength = (p: string) => {
  let s = 0;
  if (p.length >= 8) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  return p.length < 6 ? 0 : Math.max(1, s);
};
const ST = [["", ""], ["Zaif", "bg-[var(--danger)]"], ["O‘rtacha", "bg-[var(--warning)]"], ["Yaxshi", "bg-[var(--brand)]"], ["Kuchli", "bg-[var(--success)]"]] as const;

/** "Mening hisobim": har qanday rol o'z ma'lumotlari, navbar rasmi, email va parolini boshqaradi. */
export function AccountPanel() {
  const qc = useQueryClient();
  const { confirm } = useConfirmation();
  const user = useAuthStore((s) => s.user);
  const { theme, setTheme } = useTheme();
  const fileRef = useRef<HTMLInputElement>(null);
  const { data: p, isLoading } = useQuery({ queryKey: ["auth-profile"], queryFn: () => authApi.profile() });
  const profile = p as any;
  const emp = profile?.employee;
  const me = meView(profile, user?.username, user?.role);
  const refresh = () => qc.invalidateQueries({ queryKey: ["auth-profile"] });

  // ── Shaxsiy ma'lumotlar
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  useEffect(() => { if (profile) { setName(profile.fullName || me.name || ""); setPhone(profile.phone || emp?.phone || ""); } }, [profile]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = !!profile && (name.trim() !== (profile.fullName || me.name || "") || phone.trim() !== (profile.phone || emp?.phone || ""));
  const save = useMutation({
    mutationFn: () => authApi.updateProfile({ fullName: name.trim(), phone: phone.trim() || undefined }),
    onSuccess: () => { refresh(); toast.success("Ma’lumotlar saqlandi"); },
    onError: (e) => toast.error(msg(e, "Saqlab bo‘lmadi")),
  });

  // ── Navbar rasmi (turniket rasmi emas)
  const up = useMutation({
    mutationFn: (f: File) => authApi.uploadAvatar(f),
    onSuccess: () => { refresh(); toast.success("Rasm yangilandi"); },
    onError: (e) => toast.error(msg(e, "Rasmni yuklab bo‘lmadi")),
  });
  const rm = useMutation({
    mutationFn: () => authApi.removeAvatar(),
    onSuccess: () => { refresh(); toast.success("Rasm olib tashlandi"); },
    onError: (e) => toast.error(msg(e, "Rasmni o‘chirib bo‘lmadi")),
  });
  const pick = (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return toast.error("Faqat rasm fayli (JPG, PNG, WEBP)");
    if (f.size > 5 * 1024 * 1024) return toast.error("Rasm 5 MB dan oshmasin");
    up.mutate(f);
  };

  // ── Email
  const email: string | undefined = profile?.email;
  const verified = !!profile?.emailVerifiedAt;
  const [editEmail, setEditEmail] = useState(false);
  const [emailIn, setEmailIn] = useState("");
  const [code, setCode] = useState("");
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailIn.trim());
  const setEmail = useMutation({
    mutationFn: () => authApi.updateEmail({ email: emailIn.trim() }),
    onSuccess: () => { setEditEmail(false); setCode(""); refresh(); toast.success("Tasdiqlash kodi emailga yuborildi"); },
    onError: (e) => toast.error(msg(e, "Xatolik yuz berdi")),
  });
  const resend = useMutation({ mutationFn: () => authApi.resendEmailOtp(), onSuccess: () => toast.success("Kod qayta yuborildi"), onError: (e) => toast.error(msg(e, "Xatolik yuz berdi")) });
  const verify = useMutation({
    mutationFn: () => authApi.verifyEmailOtp({ code }),
    onSuccess: () => { setCode(""); refresh(); toast.success("Email tasdiqlandi"); },
    onError: (e) => toast.error(msg(e, "Kod noto‘g‘ri yoki muddati o‘tgan")),
  });
  const emailMode: "add" | "verify" | "done" = editEmail || !email ? "add" : verified ? "done" : "verify";

  // ── Parol
  const [cur, setCur] = useState("");
  const [n1, setN1] = useState("");
  const [n2, setN2] = useState("");
  const [tried, setTried] = useState(false);
  const sc = strength(n1);
  const pwErr = { cur: !cur, n1: n1.length < 6, n2: n2 !== n1 || !n2, same: !!cur && cur === n1 };
  const pw = useMutation({
    mutationFn: () => authApi.changePassword({ currentPassword: cur, newPassword: n1 }),
    onSuccess: () => { setCur(""); setN1(""); setN2(""); setTried(false); toast.success("Parol o‘zgartirildi"); },
    onError: (e) => toast.error(msg(e, "Joriy parol noto‘g‘ri bo‘lishi mumkin")),
  });
  const submitPw = () => { setTried(true); if (!pwErr.cur && !pwErr.n1 && !pwErr.n2 && !pwErr.same) pw.mutate(); };

  if (isLoading) return <div className="grid gap-4 min-[1100px]:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="card h-56 animate-pulse" />)}</div>;

  const facts: [React.ElementType, string, string][] = [
    [AtSign, "Login", user?.username ? `@${user.username}` : "—"],
    [ShieldCheck, "Rol", roleUz(user?.role)],
    ...(profile?.hospital?.name ? [[Building2, "Muassasa", profile.hospital.name] as [React.ElementType, string, string]] : []),
    ...(emp ? [[Building2, "Bo‘lim", emp.department?.name || "—"], [Briefcase, "Lavozim", emp.position?.name || "—"], [Hash, "Xodim №", emp.employeeNo || "—"]] as [React.ElementType, string, string][] : []),
  ];

  return (
    <div className="grid grid-cols-1 items-start gap-4 min-[1100px]:grid-cols-2">
      {/* Profil + ma'lumotlar */}
      <section className="card flex flex-col gap-5 p-5 min-[1100px]:row-span-2">
        <div className="flex flex-wrap items-center gap-4">
          <div className="relative">
            {me.photo ? <img src={me.photo} alt="" className="h-[88px] w-[88px] rounded-[26px] object-cover" />
              : <span className={cn("grid h-[88px] w-[88px] place-items-center rounded-[26px] text-[30px] font-semibold text-white", getAvatarColor(me.name))}>{getInitials(me.name)}</span>}
            <button type="button" onClick={() => fileRef.current?.click()} disabled={up.isPending} aria-label="Rasm yuklash"
              className="absolute -bottom-1.5 -right-1.5 grid h-9 w-9 place-items-center rounded-full border-[3px] border-[var(--bg-card)] bg-[var(--brand)] text-white hover:bg-[var(--brand-strong)]">
              {up.isPending ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Camera className="h-4 w-4" />}
            </button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[20px] font-semibold tracking-[-.015em]">{me.name}</h2>
            <p className="text-[13px] text-[var(--text-muted)]">{me.roleLabel}{profile?.hospital?.name ? ` · ${profile.hospital.name}` : ""}</p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <button type="button" onClick={() => fileRef.current?.click()} disabled={up.isPending} className="btn-secondary !min-h-8 gap-1.5 !px-3 text-[12.5px]"><Camera className="h-3.5 w-3.5" />Rasm yuklash</button>
              {profile?.avatarUrl && (
                <button type="button" disabled={rm.isPending}
                  onClick={() => void confirm({ title: "Rasm olib tashlansinmi?", description: "Navbarda bosh harflar ko‘rinadi. Turniket rasmi o‘zgarmaydi.", confirmLabel: "Olib tashlash", tone: "danger" }).then((ok) => ok && rm.mutate())}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[10px] px-2.5 text-[12.5px] font-semibold text-[var(--danger-strong)] hover:bg-[var(--danger-soft)]"><Trash2 className="h-3.5 w-3.5" />Olib tashlash</button>
              )}
            </div>
          </div>
        </div>
        <p className="flex gap-2 rounded-[12px] bg-[var(--bg-soft)] px-3 py-2.5 text-[12.5px] leading-snug text-[var(--text-muted)]">
          <Info className="mt-px h-4 w-4 flex-none" />Bu rasm faqat navbar va profilda ko‘rinadi. Turniket (yuz tanish) uchun yuklangan rasm o‘zgarmaydi.
        </p>

        <div className="flex flex-col gap-3.5 border-t border-[var(--border)] pt-4">
          <h3 className="flex items-center gap-2 text-[14px] font-semibold"><UserRound className="h-4 w-4 text-[var(--brand-strong)]" />Shaxsiy ma’lumotlar</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">Ism-familiya
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className={cn("input-field font-normal", !name.trim() && "!border-[var(--danger)]")} placeholder="Familiya Ism" />
            </label>
            <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">Telefon
              <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" className="input-field font-normal tabular-nums" placeholder="+998 90 123 45 67" />
            </label>
          </div>
          <div className="flex justify-end">
            <button type="button" className="btn-primary" disabled={!dirty || !name.trim() || save.isPending} onClick={() => save.mutate()}><Save className="h-4 w-4" />{save.isPending ? "Saqlanmoqda..." : "Saqlash"}</button>
          </div>
        </div>

        <dl className="grid gap-2 border-t border-[var(--border)] pt-4 sm:grid-cols-2">
          {facts.map(([I, l, v]) => (
            <div key={l} className="flex items-center gap-3 rounded-[12px] bg-[var(--bg-soft)] px-3 py-2.5">
              <I className="h-4 w-4 flex-none text-[var(--text-muted)]" />
              <dt className="text-[12.5px] text-[var(--text-muted)]">{l}</dt>
              <dd className="ml-auto truncate text-[13px] font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Email */}
      <Card icon={Mail} tone="bg-[var(--brand-soft)] text-[var(--brand-strong)]" title="Email tasdiqlash" sub="Parolni unutsangiz, tiklash havolasi shu emailga yuboriladi">
        {emailMode === "done" && (
          <div className="flex flex-wrap items-center gap-3 rounded-[14px] bg-[var(--success-soft)] px-3.5 py-3 text-[var(--success-strong)]">
            <BadgeCheck className="h-5 w-5 flex-none" />
            <div className="min-w-0 flex-1"><b className="block truncate text-[13.5px] font-semibold">{email}</b><span className="text-xs">Tasdiqlangan</span></div>
            <button type="button" onClick={() => { setEmailIn(email ?? ""); setEditEmail(true); }} className="inline-flex h-8 items-center gap-1.5 rounded-[10px] px-2.5 text-[12.5px] font-semibold hover:bg-white/40 dark:hover:bg-black/20"><Pencil className="h-3.5 w-3.5" />O‘zgartirish</button>
          </div>
        )}
        {emailMode === "verify" && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2 rounded-[14px] bg-[var(--warning-soft)] px-3.5 py-3 text-[13px] text-[var(--warning-strong)]">
              <Mail className="h-4 w-4 flex-none" /><span className="min-w-0 flex-1"><b className="font-semibold">{email}</b> — 6 xonali kod yuborildi</span>
              <button type="button" onClick={() => { setEmailIn(email ?? ""); setEditEmail(true); }} className="text-[12.5px] font-semibold underline underline-offset-2">O‘zgartirish</button>
            </div>
            <div className="flex gap-2">
              <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" aria-label="Tasdiqlash kodi"
                className="input-field flex-1 text-center font-mono text-[18px] tracking-[.4em]" placeholder="••••••" />
              <button type="button" className="btn-primary" disabled={code.length !== 6 || verify.isPending} onClick={() => verify.mutate()}><Check className="h-4 w-4" />Tasdiqlash</button>
            </div>
            <button type="button" disabled={resend.isPending} onClick={() => resend.mutate()} className="inline-flex w-fit items-center gap-1.5 text-[12.5px] font-semibold text-[var(--brand-strong)] hover:underline">
              <RefreshCw className={cn("h-3.5 w-3.5", resend.isPending && "animate-spin")} />Kodni qayta yuborish
            </button>
          </div>
        )}
        {emailMode === "add" && (
          <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); if (emailOk) setEmail.mutate(); }}>
            <div className="flex gap-2">
              <input type="email" value={emailIn} onChange={(e) => setEmailIn(e.target.value)} autoComplete="email" aria-label="Email" className="input-field flex-1" placeholder="email@masalan.uz" />
              <button type="submit" className="btn-primary" disabled={!emailOk || setEmail.isPending}><Mail className="h-4 w-4" />{setEmail.isPending ? "Yuborilmoqda..." : "Kod yuborish"}</button>
            </div>
            {editEmail && email && <button type="button" onClick={() => setEditEmail(false)} className="w-fit text-[12.5px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]">Bekor qilish</button>}
            <p className="text-xs text-[var(--text-muted)]">Kod kiritilgach email tasdiqlanadi. Email o‘zgarsa, qayta tasdiqlash kerak bo‘ladi.</p>
          </form>
        )}
      </Card>

      {/* Parol */}
      <Card icon={Lock} tone="bg-[var(--warning-soft)] text-[var(--warning-strong)]" title="Parolni o‘zgartirish" sub="O‘zgargach boshqa qurilmalardagi sessiyalar yopiladi">
        <form className="flex flex-col gap-3.5" onSubmit={(e) => { e.preventDefault(); submitPw(); }}>
          <PwInput id="pw-cur" label="Joriy parol" value={cur} onChange={setCur} auto="current-password" invalid={tried && pwErr.cur} hint={tried && pwErr.cur ? "Joriy parolni kiriting" : undefined} />
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <PwInput id="pw-n1" label="Yangi parol" value={n1} onChange={setN1} auto="new-password" invalid={tried && (pwErr.n1 || pwErr.same)}
                hint={tried && pwErr.n1 ? "Kamida 6 ta belgi" : tried && pwErr.same ? "Joriy paroldan farq qilsin" : undefined} />
              {n1 && (
                <div className="flex items-center gap-2">
                  <div className="grid flex-1 grid-cols-4 gap-1">{[1, 2, 3, 4].map((i) => <i key={i} className={cn("h-1 rounded-full", i <= sc ? ST[sc][1] : "bg-[var(--bg-soft)]")} />)}</div>
                  <span className="w-16 text-right text-[11.5px] font-semibold text-[var(--text-muted)]">{sc ? ST[sc][0] : "Juda qisqa"}</span>
                </div>
              )}
            </div>
            <PwInput id="pw-n2" label="Yangi parolni tasdiqlang" value={n2} onChange={setN2} auto="new-password" invalid={(tried || n2.length >= n1.length) && !!n2 && pwErr.n2}
              hint={n2 && pwErr.n2 && (tried || n2.length >= n1.length) ? "Parollar mos emas" : undefined} />
          </div>
          <div className="flex justify-end"><button type="submit" className="btn-primary" disabled={pw.isPending}><KeyRound className="h-4 w-4" />{pw.isPending ? "Saqlanmoqda..." : "Parolni saqlash"}</button></div>
        </form>
      </Card>

      {/* Mavzu */}
      <section className="card flex flex-wrap items-center gap-3 px-5 py-4 min-[1100px]:col-span-2">
        <span className="grid h-10 w-10 place-items-center rounded-[13px] bg-[var(--bg-soft)]"><Moon className="h-[18px] w-[18px]" /></span>
        <div className="min-w-0 flex-1"><b className="block text-[14px] font-semibold">Ko‘rinish</b><span className="text-[12.5px] text-[var(--text-muted)]">Faqat shu brauzerda saqlanadi</span></div>
        <div role="radiogroup" aria-label="Mavzu" className="flex gap-1 rounded-[12px] bg-[var(--bg-soft)] p-1">
          {([["light", "Yorug‘", Sun], ["dark", "Qorong‘i", Moon], ["system", "Tizim", Laptop]] as const).map(([v, l, I]) => (
            <button key={v} type="button" role="radio" aria-checked={theme === v} onClick={() => setTheme(v)}
              className={cn("flex h-8 items-center gap-1.5 rounded-[9px] px-3 text-[12.5px] font-semibold", theme === v ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-card" : "text-[var(--text-muted)]")}><I className="h-3.5 w-3.5" />{l}</button>
          ))}
        </div>
      </section>
    </div>
  );
}
