/* eslint-disable @next/next/no-img-element */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { t, useT } from "@/lib/i18n";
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
  e?.response?.status === 404 ? t("m.s2.1") : e?.response?.data?.message || fb;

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
  useT();
  const [show, setShow] = useState(false);
  return (
    <label htmlFor={id} className="flex flex-col gap-1.5 text-[12.5px] font-semibold">
      {label}
      <span className="relative">
        <input id={id} type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={auto}
          className={cn("input-field !pr-11 font-normal", invalid && "!border-[var(--danger)]")} placeholder="••••••••" />
        <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? t("m.s2.2") : t("m.s2.3")}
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
const ST = [["m.ac.pw0", ""], ["m.ac.pw1", "bg-[var(--danger)]"], ["m.ac.pw2", "bg-[var(--warning)]"], ["m.ac.pw3", "bg-[var(--brand)]"], ["m.ac.pw4", "bg-[var(--success)]"]] as const;

/** "Mening hisobim": har qanday rol o'z ma'lumotlari, navbar rasmi, email va parolini boshqaradi. */
export function AccountPanel() {
  useT();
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
    onSuccess: () => { refresh(); toast.success(t("m.s2.4")); },
    onError: (e) => toast.error(msg(e, t("m.s2.5"))),
  });

  // ── Navbar rasmi (turniket rasmi emas)
  const up = useMutation({
    mutationFn: (f: File) => authApi.uploadAvatar(f),
    onSuccess: () => { refresh(); toast.success(t("m.s2.6")); },
    onError: (e) => toast.error(msg(e, t("m.s2.7"))),
  });
  const rm = useMutation({
    mutationFn: () => authApi.removeAvatar(),
    onSuccess: () => { refresh(); toast.success(t("m.s2.8")); },
    onError: (e) => toast.error(msg(e, t("m.s2.9"))),
  });
  const pick = (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return toast.error(t("m.s2.10"));
    if (f.size > 5 * 1024 * 1024) return toast.error(t("m.s2.11"));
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
    onSuccess: () => { setEditEmail(false); setCode(""); refresh(); toast.success(t("m.s2.12")); },
    onError: (e) => toast.error(msg(e, t("m.s2.13"))),
  });
  const resend = useMutation({ mutationFn: () => authApi.resendEmailOtp(), onSuccess: () => toast.success(t("m.s2.14")), onError: (e) => toast.error(msg(e, t("m.s2.13"))) });
  const verify = useMutation({
    mutationFn: () => authApi.verifyEmailOtp({ code }),
    onSuccess: () => { setCode(""); refresh(); toast.success(t("m.s2.15")); },
    onError: (e) => toast.error(msg(e, t("m.s2.16"))),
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
    onSuccess: () => { setCur(""); setN1(""); setN2(""); setTried(false); toast.success(t("m.s2.17")); },
    onError: (e) => toast.error(msg(e, t("m.s2.18"))),
  });
  const submitPw = () => { setTried(true); if (!pwErr.cur && !pwErr.n1 && !pwErr.n2 && !pwErr.same) pw.mutate(); };

  if (isLoading) return <div className="grid gap-4 min-[1100px]:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="card h-56 animate-pulse" />)}</div>;

  const facts: [React.ElementType, string, string][] = [
    [AtSign, t("m.s2.19"), user?.username ? `@${user.username}` : "—"],
    [ShieldCheck, t("m.s2.20"), roleUz(user?.role)],
    ...(profile?.hospital?.name ? [[Building2, t("m.s2.21"), profile.hospital.name] as [React.ElementType, string, string]] : []),
    ...(emp ? [[Building2, t("m.s2.22"), emp.department?.name || "—"], [Briefcase, t("m.s2.23"), emp.position?.name || "—"], [Hash, t("m.s2.24"), emp.employeeNo || "—"]] as [React.ElementType, string, string][] : []),
  ];

  return (
    <div className="grid grid-cols-1 items-start gap-4 min-[1100px]:grid-cols-2">
      {/* Profil + ma'lumotlar */}
      <section className="card flex flex-col gap-5 p-5 min-[1100px]:row-span-2">
        <div className="flex flex-wrap items-center gap-4">
          <div className="relative">
            {me.photo ? <img src={me.photo} alt="" className="h-[88px] w-[88px] rounded-[26px] object-cover" />
              : <span className={cn("grid h-[88px] w-[88px] place-items-center rounded-[26px] text-[30px] font-semibold text-white", getAvatarColor(me.name))}>{getInitials(me.name)}</span>}
            <button type="button" onClick={() => fileRef.current?.click()} disabled={up.isPending} aria-label={t("m.s2.25")}
              className="absolute -bottom-1.5 -right-1.5 grid h-9 w-9 place-items-center rounded-full border-[3px] border-[var(--bg-card)] bg-[var(--brand)] text-white hover:bg-[var(--brand-strong)]">
              {up.isPending ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Camera className="h-4 w-4" />}
            </button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[20px] font-semibold tracking-[-.015em]">{me.name}</h2>
            <p className="text-[13px] text-[var(--text-muted)]">{me.roleLabel}{profile?.hospital?.name ? ` · ${profile.hospital.name}` : ""}</p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <button type="button" onClick={() => fileRef.current?.click()} disabled={up.isPending} className="btn-secondary !min-h-8 gap-1.5 !px-3 text-[12.5px]"><Camera className="h-3.5 w-3.5" />{t("m.s2.25")}</button>
              {profile?.avatarUrl && (
                <button type="button" disabled={rm.isPending}
                  onClick={() => void confirm({ title: t("m.s2.27"), description: t("m.s2.28"), confirmLabel: t("m.s2.26"), tone: "danger" }).then((ok) => ok && rm.mutate())}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[10px] px-2.5 text-[12.5px] font-semibold text-[var(--danger-strong)] hover:bg-[var(--danger-soft)]"><Trash2 className="h-3.5 w-3.5" />{t("m.s2.26")}</button>
              )}
            </div>
          </div>
        </div>
        <p className="flex gap-2 rounded-[12px] bg-[var(--bg-soft)] px-3 py-2.5 text-[12.5px] leading-snug text-[var(--text-muted)]">
          <Info className="mt-px h-4 w-4 flex-none" />{t("m.s2.29")}</p>

        <div className="flex flex-col gap-3.5 border-t border-[var(--border)] pt-4">
          <h3 className="flex items-center gap-2 text-[14px] font-semibold"><UserRound className="h-4 w-4 text-[var(--brand-strong)]" />{t("m.s2.30")}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">Ism-familiya
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className={cn("input-field font-normal", !name.trim() && "!border-[var(--danger)]")} placeholder={t("m.s2.31")} />
            </label>
            <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">{t("m.s2.32")}<input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" className="input-field font-normal tabular-nums" placeholder="+998 90 123 45 67" />
            </label>
          </div>
          <div className="flex justify-end">
            <button type="button" className="btn-primary" disabled={!dirty || !name.trim() || save.isPending} onClick={() => save.mutate()}><Save className="h-4 w-4" />{save.isPending ? "Saqlanmoqda..." : t("m.s2.33")}</button>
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
      <Card icon={Mail} tone="bg-[var(--brand-soft)] text-[var(--brand-strong)]" title={t("m.s2.34")} sub={t("m.s2.35")}>
        {emailMode === "done" && (
          <div className="flex flex-wrap items-center gap-3 rounded-[14px] bg-[var(--success-soft)] px-3.5 py-3 text-[var(--success-strong)]">
            <BadgeCheck className="h-5 w-5 flex-none" />
            <div className="min-w-0 flex-1"><b className="block truncate text-[13.5px] font-semibold">{email}</b><span className="text-xs">{t("m.s2.36")}</span></div>
            <button type="button" onClick={() => { setEmailIn(email ?? ""); setEditEmail(true); }} className="inline-flex h-8 items-center gap-1.5 rounded-[10px] px-2.5 text-[12.5px] font-semibold hover:bg-white/40 dark:hover:bg-black/20"><Pencil className="h-3.5 w-3.5" />{t("m.s2.37")}</button>
          </div>
        )}
        {emailMode === "verify" && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2 rounded-[14px] bg-[var(--warning-soft)] px-3.5 py-3 text-[13px] text-[var(--warning-strong)]">
              <Mail className="h-4 w-4 flex-none" /><span className="min-w-0 flex-1"><b className="font-semibold">{email}</b> {t("m.s2.38")}</span>
              <button type="button" onClick={() => { setEmailIn(email ?? ""); setEditEmail(true); }} className="text-[12.5px] font-semibold underline underline-offset-2">{t("m.s2.37")}</button>
            </div>
            <div className="flex gap-2">
              <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" aria-label={t("m.s2.39")}
                className="input-field flex-1 text-center font-mono text-[18px] tracking-[.4em]" placeholder="••••••" />
              <button type="button" className="btn-primary" disabled={code.length !== 6 || verify.isPending} onClick={() => verify.mutate()}><Check className="h-4 w-4" />{t("m.s2.40")}</button>
            </div>
            <button type="button" disabled={resend.isPending} onClick={() => resend.mutate()} className="inline-flex w-fit items-center gap-1.5 text-[12.5px] font-semibold text-[var(--brand-strong)] hover:underline">
              <RefreshCw className={cn("h-3.5 w-3.5", resend.isPending && "animate-spin")} />{t("m.s2.41")}</button>
          </div>
        )}
        {emailMode === "add" && (
          <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); if (emailOk) setEmail.mutate(); }}>
            <div className="flex gap-2">
              <input type="email" value={emailIn} onChange={(e) => setEmailIn(e.target.value)} autoComplete="email" aria-label={t("m.s2.42")} className="input-field flex-1" placeholder="email@masalan.uz" />
              <button type="submit" className="btn-primary" disabled={!emailOk || setEmail.isPending}><Mail className="h-4 w-4" />{setEmail.isPending ? "Yuborilmoqda..." : t("m.s2.43")}</button>
            </div>
            {editEmail && email && <button type="button" onClick={() => setEditEmail(false)} className="w-fit text-[12.5px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]">{t("m.s2.44")}</button>}
            <p className="text-xs text-[var(--text-muted)]">{t("m.s2.45")}</p>
          </form>
        )}
      </Card>

      {/* Parol */}
      <Card icon={Lock} tone="bg-[var(--warning-soft)] text-[var(--warning-strong)]" title={t("m.s2.46")} sub={t("m.s2.47")}>
        <form className="flex flex-col gap-3.5" onSubmit={(e) => { e.preventDefault(); submitPw(); }}>
          <PwInput id="pw-cur" label={t("m.s2.48")} value={cur} onChange={setCur} auto="current-password" invalid={tried && pwErr.cur} hint={tried && pwErr.cur ? t("m.s2.49") : undefined} />
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <PwInput id="pw-n1" label={t("m.s2.50")} value={n1} onChange={setN1} auto="new-password" invalid={tried && (pwErr.n1 || pwErr.same)}
                hint={tried && pwErr.n1 ? t("m.s2.51") : tried && pwErr.same ? t("m.s2.52") : undefined} />
              {n1 && (
                <div className="flex items-center gap-2">
                  <div className="grid flex-1 grid-cols-4 gap-1">{[1, 2, 3, 4].map((i) => <i key={i} className={cn("h-1 rounded-full", i <= sc ? ST[sc][1] : "bg-[var(--bg-soft)]")} />)}</div>
                  <span className="w-16 text-right text-[11.5px] font-semibold text-[var(--text-muted)]">{t(ST[sc][0])}</span>
                </div>
              )}
            </div>
            <PwInput id="pw-n2" label={t("m.s2.53")} value={n2} onChange={setN2} auto="new-password" invalid={(tried || n2.length >= n1.length) && !!n2 && pwErr.n2}
              hint={n2 && pwErr.n2 && (tried || n2.length >= n1.length) ? t("m.s2.54") : undefined} />
          </div>
          <div className="flex justify-end"><button type="submit" className="btn-primary" disabled={pw.isPending}><KeyRound className="h-4 w-4" />{pw.isPending ? "Saqlanmoqda..." : t("m.s2.55")}</button></div>
        </form>
      </Card>

      {/* Mavzu */}
      <section className="card flex flex-wrap items-center gap-3 px-5 py-4 min-[1100px]:col-span-2">
        <span className="grid h-10 w-10 place-items-center rounded-[13px] bg-[var(--bg-soft)]"><Moon className="h-[18px] w-[18px]" /></span>
        <div className="min-w-0 flex-1"><b className="block text-[14px] font-semibold">{t("m.s2.56")}</b><span className="text-[12.5px] text-[var(--text-muted)]">{t("m.s2.57")}</span></div>
        <div role="radiogroup" aria-label={t("m.s2.58")} className="flex gap-1 rounded-[12px] bg-[var(--bg-soft)] p-1">
          {([["light", t("m.s2.59"), Sun], ["dark", t("m.s2.60"), Moon], ["system", t("m.s2.61"), Laptop]] as const).map(([v, l, I]) => (
            <button key={v} type="button" role="radio" aria-checked={theme === v} onClick={() => setTheme(v)}
              className={cn("flex h-8 items-center gap-1.5 rounded-[9px] px-3 text-[12.5px] font-semibold", theme === v ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-card" : "text-[var(--text-muted)]")}><I className="h-3.5 w-3.5" />{l}</button>
          ))}
        </div>
      </section>
    </div>
  );
}
