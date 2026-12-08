/* eslint-disable @next/next/no-img-element */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { AlertCircle, BadgeCheck, Camera, Eye, EyeOff, Hourglass, IdCard, KeyRound, LogOut, Mail, Palette, Pencil } from "lucide-react";
import { authApi } from "@/lib/api";
import { meView } from "@/lib/me";
import { cn, getInitials } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import { EmployeeScreen } from "@/components/employee/EmployeeScreen";
import { ECard } from "@/components/employee/ui";
import { TelegramLinkCard } from "@/components/employee/TelegramLinkCard";
import { t, useT } from "@/lib/i18n";

const msg = (e: any, fb: string) => (e?.response?.status === 404 ? t("w.pr.notEnabled") : e?.response?.data?.message || fb);
const Head = ({ icon: I, title, sub, right }: { icon: React.ElementType; title: string; sub: string; right?: React.ReactNode }) => (
  <div className="mb-3 flex items-center gap-3">
    <span className="grid h-10 w-10 flex-none place-items-center rounded-[13px] bg-[var(--brand-soft)] text-[var(--brand-strong)]"><I className="h-[19px] w-[19px]" /></span>
    <div className="min-w-0 flex-1"><b className="block font-semibold">{title}</b><small className="text-[12.5px] text-[var(--text-muted)]">{sub}</small></div>{right}
  </div>
);
const Badge = ({ k }: { k: "ok" | "w" | "n" }) => (
  <span className={cn("inline-flex items-center gap-[5px] whitespace-nowrap rounded-full px-[9px] py-1 text-[11.5px] font-semibold",
    k === "ok" ? "bg-[var(--success-soft)] text-[var(--success-strong)]" : k === "w" ? "bg-[var(--warning-soft)] text-[var(--warning-strong)]" : "bg-[var(--bg-soft)] text-[var(--text-muted)]")}>
    {k === "ok" ? <><BadgeCheck className="h-[13px] w-[13px]" />{t("w.pr.verified")}</> : k === "w" ? <><Hourglass className="h-[13px] w-[13px]" />{t("status.pending")}</> : t("w.pr.notLinked")}
  </span>
);
const B2 = "flex h-[46px] items-center justify-center gap-[7px] whitespace-nowrap rounded-[14px] px-4 text-sm font-semibold disabled:opacity-50";

function Otp({ onDone, busy, bad }: { onDone: (c: string) => void; busy: boolean; bad: number }) {
  const [v, setV] = useState<string[]>(Array(6).fill(""));
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  useEffect(() => { refs.current[0]?.focus(); }, []);
  useEffect(() => { if (bad) { setV(Array(6).fill("")); refs.current[0]?.focus(); } }, [bad]);
  const set = (i: number, d: string) => { const n = [...v]; n[i] = d; setV(n); if (d && refs.current[i + 1]) refs.current[i + 1]!.focus(); if (n.every(Boolean)) onDone(n.join("")); };
  return (
    <div key={bad} role="group" aria-label={t("w.pr.otpA11y")} className={cn("grid grid-cols-6 gap-1.5", bad > 0 && "auth-shake")}>
      {v.map((d, i) => (
        <input key={i} ref={(el) => { refs.current[i] = el; }} value={d} disabled={busy} inputMode="numeric" maxLength={1} aria-label={t("w.pr.digit", { n: i + 1 })} autoComplete={i ? undefined : "one-time-code"}
          onChange={(e) => set(i, e.target.value.replace(/\D/g, "").slice(-1))}
          onKeyDown={(e) => { if (e.key === "Backspace" && !d && i) refs.current[i - 1]?.focus(); }}
          onPaste={(e) => { const s = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6); if (!s) return; e.preventDefault(); const n = Array(6).fill("").map((_, k) => s[k] ?? ""); setV(n); if (s.length === 6) onDone(s); }}
          className={cn("h-[50px] w-full min-w-0 rounded-[13px] border bg-[var(--bg-card)] text-center text-[20px] font-semibold tabular-nums focus:border-[var(--brand)] focus:shadow-[0_0_0_4px_var(--brand-soft)] focus:outline-none", bad ? "border-[var(--danger)]" : "border-[var(--border)]")} />
      ))}
    </div>
  );
}

function EmailCard({ profile }: { profile: any }) {
  useT();
  const qc = useQueryClient();
  const email: string = profile?.email ?? "";
  const verified = !!profile?.emailVerifiedAt;
  const [edit, setEdit] = useState(false);
  const [val, setVal] = useState(email);
  const [err, setErr] = useState<string | null>(null);
  const [bad, setBad] = useState(0);
  const [cd, setCd] = useState(60);
  const st: "ok" | "w" | "n" = edit || !email ? "n" : verified ? "ok" : "w";
  useEffect(() => { if (st !== "w") return; setCd(60); const iv = setInterval(() => setCd((c) => Math.max(0, c - 1)), 1000); return () => clearInterval(iv); }, [st, email]);
  const refresh = () => qc.invalidateQueries({ queryKey: ["auth-profile"] });
  const send = useMutation({ mutationFn: () => authApi.updateEmail({ email: val.trim() }), onSuccess: () => { setEdit(false); refresh(); toast.success(t("w.pr.codeSent")); }, onError: (e) => setErr(msg(e, t("common.errorOccurred"))) });
  const resend = useMutation({ mutationFn: () => authApi.resendEmailOtp(), onSuccess: () => { setCd(60); toast.success(t("w.pr.codeResent")); }, onError: (e) => toast.error(msg(e, t("common.errorOccurred"))) });
  const verify = useMutation({ mutationFn: (code: string) => authApi.verifyEmailOtp({ code }), onSuccess: () => { refresh(); toast.success(t("w.pr.emailOk")); }, onError: () => { setErr(t("w.pr.badCode")); setBad((b) => b + 1); } });
  return (
    <ECard delay={120}>
      <Head icon={Mail} title={t("w.pr.emailTitle")} sub={t("w.pr.emailSub")} right={<Badge k={st} />} />
      {st === "ok" ? (
        <div className="emp-ddin flex flex-col gap-2.5">
          <div className="flex justify-between gap-3 text-[13.5px]"><span className="text-[var(--text-muted)]">{t("w.pr.emailLabel")}</span><b className="truncate font-semibold">{email}</b></div>
          <button type="button" onClick={() => { setVal(email); setEdit(true); setErr(null); }} className={cn(B2, "bg-[var(--bg-soft)]")}><Pencil className="h-4 w-4" />{t("w.pr.changeEmail")}</button>
        </div>
      ) : st === "w" ? (
        <div className="emp-ddin flex flex-col gap-2.5">
          <p className="text-[13px] text-[var(--text-muted)]">{t("w.pr.sentTo", { email })}</p>
          <span className="text-[12.5px] font-semibold">{t("w.pr.otpA11y")}</span>
          <Otp busy={verify.isPending} bad={bad} onDone={(c) => { setErr(null); verify.mutate(c); }} />
          {err && <p className="flex items-center gap-1.5 text-[12.5px] text-[var(--danger-strong)]"><AlertCircle className="h-[15px] w-[15px]" />{err}</p>}
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <button type="button" onClick={() => { setVal(email); setEdit(true); setErr(null); }} className="py-1 text-[12.5px] font-semibold text-[var(--brand-strong)]">{t("w.pr.changeEmail")}</button>
            <button type="button" disabled={cd > 0 || resend.isPending} onClick={() => resend.mutate()} className="py-1 text-[12.5px] font-semibold text-[var(--brand-strong)] disabled:text-[var(--text-muted)]">{t("w.pr.resend")}{cd > 0 ? ` (${cd})` : ""}</button>
          </div>
        </div>
      ) : (
        <form noValidate className="emp-ddin flex flex-col gap-2.5" onSubmit={(e) => { e.preventDefault(); if (!/^\S+@\S+\.\S+$/.test(val.trim())) { setErr(t("w.pr.badEmail")); return; } setErr(null); send.mutate(); }}>
          <label htmlFor="pe" className="text-[12.5px] font-semibold">{t("w.pr.emailLabel")}</label>
          <div className="flex gap-2">
            <input id="pe" type="email" value={val} onChange={(e) => setVal(e.target.value)} autoComplete="email" placeholder="email@masalan.com" className="input-field !h-[46px] flex-1 text-[14.5px]" />
            <button type="submit" disabled={send.isPending} className={cn(B2, "bg-[var(--brand)] text-white")}>{send.isPending ? <span className="h-4 w-4 animate-spin rounded-full border-[2.5px] border-white/35 border-t-white" /> : t("w.pr.sendCode")}</button>
          </div>
          {err && <p className="flex items-center gap-1.5 text-[12.5px] text-[var(--danger-strong)]"><AlertCircle className="h-[15px] w-[15px]" />{err}</p>}
          {edit && email && <button type="button" onClick={() => setEdit(false)} className="w-fit text-[12.5px] font-semibold text-[var(--text-muted)]">{t("common.cancel")}</button>}
        </form>
      )}
    </ECard>
  );
}

function Pw({ id, label, v, set }: { id: string; label: string; v: string; set: (s: string) => void }) {
  useT();
  const [show, setShow] = useState(false);
  return (
    <div><label htmlFor={id} className="mb-[5px] block text-[12.5px] font-semibold">{label}</label>
      <div className="relative">
        <input id={id} type={show ? "text" : "password"} value={v} onChange={(e) => set(e.target.value)} autoComplete={id === "p0" ? "current-password" : "new-password"} placeholder="••••••••" className="input-field !h-[46px] !pr-[46px] text-[14.5px]" />
        <button type="button" onClick={() => setShow(!show)} aria-label={t(show ? "profile.hidePassword" : "profile.showPassword")} className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center text-[var(--text-muted)]">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
      </div>
    </div>
  );
}

function PasswordCard() {
  useT();
  const [a, setA] = useState(""), [b, setB] = useState(""), [c, setC] = useState(""), [err, setErr] = useState<string | null>(null);
  const s = b.length < 6 ? (b ? 1 : 0) : 1 + Number(/[A-Z]/.test(b) && /[a-z]/.test(b)) + Number(/\d/.test(b)) + Number(/[^A-Za-z0-9]/.test(b) || b.length >= 10);
  const m = useMutation({
    mutationFn: () => authApi.changePassword({ currentPassword: a, newPassword: b }),
    onSuccess: () => { setA(""); setB(""); setC(""); toast.success(t("w.pr.pwChanged")); },
    onError: (e: any) => setErr(e?.response?.data?.message || t("w.pr.pwWrong")),
  });
  return (
    <ECard delay={200}>
      <Head icon={KeyRound} title={t("profile.changePassword")} sub={t("w.pr.pwSub")} />
      <form noValidate className="flex flex-col gap-2.5" onSubmit={(e) => { e.preventDefault(); const x = !a ? t("w.pr.enterCurrent") : b.length < 6 ? t("profile.passwordTooShort") : b !== c ? t("profile.passwordMismatch") : ""; setErr(x || null); if (!x) m.mutate(); }}>
        <Pw id="p0" label={t("profile.currentPassword")} v={a} set={setA} />
        <div>
          <Pw id="p1" label={t("w.pr.newMin")} v={b} set={setB} />
          {b && <div className="mt-1.5"><div className="flex gap-1">{[1, 2, 3, 4].map((i) => <i key={i} className={cn("h-1 flex-1 rounded-full transition-colors", i <= s ? (s === 1 ? "bg-[var(--danger)]" : s === 2 ? "bg-[var(--warning)]" : "bg-[var(--success)]") : "bg-[var(--border)]")} />)}</div>
            <div className="mt-[5px] flex justify-between text-xs text-[var(--text-muted)]"><span>{["", t("w.pr.weak"), t("w.pr.medium"), t("w.pr.good"), t("w.pr.strong")][s]}</span><span>{t("w.pr.chars", { n: b.length })}</span></div></div>}
        </div>
        <Pw id="p2" label={t("profile.repeatPassword")} v={c} set={setC} />
        {err && <p className="flex items-center gap-1.5 text-[12.5px] text-[var(--danger-strong)]"><AlertCircle className="h-[15px] w-[15px]" />{err}</p>}
        <button type="submit" disabled={m.isPending} className={cn(B2, "bg-[var(--text-primary)] text-[var(--bg-card)]")}>
          {m.isPending ? <><span className="h-4 w-4 animate-spin rounded-full border-[2.5px] border-white/35 border-t-white" />{t("w.saving")}</> : t("profile.changePassword")}
        </button>
      </form>
    </ECard>
  );
}

export default function ProfilePage() {
  useT();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const router = useRouter();
  const qc = useQueryClient();
  const { theme, setTheme } = useTheme();
  const fileRef = useRef<HTMLInputElement>(null);
  // Rahbar rollari o'z hisobini Sozlamalar → "Mening hisobim"da boshqaradi; bu sahifa xodimlar uchun
  useEffect(() => { if (user && user.role !== "EMPLOYEE") router.replace("/dashboard/settings?tab=account"); }, [user, router]);
  const { data: profile } = useQuery({ queryKey: ["auth-profile"], queryFn: () => authApi.profile() });
  const p = profile as any, emp = p?.employee;
  const me = meView(p, user?.username, user?.role);
  const [prog, setProg] = useState<number | null>(null);
  const up = useMutation({
    // Profil rasmi — turniket (yuz tanish) rasmi emas, u o'zgarmaydi
    mutationFn: (f: File) => authApi.uploadAvatar(f),
    onMutate: () => setProg(15),
    onSuccess: () => { setProg(100); qc.invalidateQueries({ queryKey: ["auth-profile"] }); toast.success(t("w.pr.photoOk")); },
    onError: (e) => toast.error(msg(e, t("w.pr.photoFail"))),
    onSettled: () => setTimeout(() => setProg(null), 400),
  });
  useEffect(() => { if (prog === null || prog >= 90) return; const tm = setTimeout(() => setProg((x) => (x === null ? x : Math.min(90, x + 12))), 150); return () => clearTimeout(tm); }, [prog]);
  const pick = (f?: File) => { if (!f) return; if (!f.type.startsWith("image/")) return toast.error(t("w.pr.onlyImage")); if (f.size > 5 * 1024 * 1024) return toast.error(t("w.pr.max5")); up.mutate(f); };
  const dark = theme === "dark";
  const facts = [[t("profile.username"), user?.username], [t("w.pr.empNo"), emp?.employeeNo], [t("profile.position"), emp?.position?.name], [t("profile.department"), emp?.department?.name], [t("profile.hospital"), p?.hospital?.name]].filter(([, v]) => v) as [string, string][];

  return (
    <EmployeeScreen title={t("profile.title")} subtitle={t("profile.subtitle")} backHref="/dashboard/more">
      <ECard delay={40} className="relative flex flex-col items-center gap-1 overflow-hidden pt-[22px] text-center before:absolute before:inset-x-0 before:top-0 before:h-[74px] before:bg-[linear-gradient(135deg,var(--brand),oklch(48%_.08_215))]">
        <div className="relative mb-2 h-24 w-24">
          <div className="grid h-24 w-24 place-items-center overflow-hidden rounded-[30px] bg-[var(--brand)] text-[30px] font-bold text-white shadow-[0_0_0_4px_var(--bg-card)]">
            {me.photo ? <img src={me.photo} alt="" className="h-full w-full object-cover" /> : getInitials(me.name)}
          </div>
          {prog !== null && (
            <svg viewBox="0 0 106 106" className="pointer-events-none absolute -inset-[5px] h-[106px] w-[106px] -rotate-90">
              <rect x="2" y="2" width="102" height="102" rx="34" pathLength={100} strokeDasharray="100" strokeDashoffset={100 - prog} className="fill-none stroke-[var(--brand)] [stroke-linecap:round] [stroke-width:4] transition-[stroke-dashoffset] duration-200" />
            </svg>
          )}
          <button type="button" onClick={() => fileRef.current?.click()} disabled={up.isPending} aria-label={t("w.pr.updatePhoto")}
            className="absolute -bottom-1.5 -right-1.5 grid h-9 w-9 place-items-center rounded-[12px] border-[3px] border-[var(--bg-card)] bg-[var(--text-primary)] text-[var(--bg-card)]"><Camera className="h-4 w-4" /></button>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
        <h2 className="text-[19px] font-semibold tracking-[-.01em]">{me.name}</h2>
        <p className="text-[13px] text-[var(--text-muted)]">{[emp?.position?.name, emp?.department?.name].filter(Boolean).join(" · ")}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-1.5">
          {emp?.employeeNo && <span className="rounded-full bg-[var(--bg-soft)] px-2.5 py-1 text-xs font-semibold">{t("w.pr.empNo")} {emp.employeeNo}</span>}
          {p?.hospital?.name && <span className="rounded-full bg-[var(--bg-soft)] px-2.5 py-1 text-xs font-semibold">{p.hospital.name.split(" ").slice(0, 2).join(" ")}</span>}
        </div>
        <p className="mt-1.5 text-xs text-[var(--text-muted)]">{t("w.pr.photoNote")}</p>
      </ECard>

      <ECard delay={80}>
        <Head icon={IdCard} title={t("w.pr.info")} sub={t("w.pr.infoSub")} />
        <div className="flex flex-col">
          {facts.map(([k, v], i) => <div key={k} className={cn("flex justify-between gap-3 py-[11px] text-[13.5px]", i ? "border-t border-[var(--border)]" : "pt-0.5")}><span className="text-[var(--text-muted)]">{k}</span><b className="text-right font-semibold">{v}</b></div>)}
        </div>
      </ECard>

      <EmailCard profile={p} />
      <TelegramLinkCard />
      <PasswordCard />

      <ECard delay={240}>
        <Head icon={Palette} title={t("more.appearance")} sub={t("w.pr.themeSub")} />
        <div className="grid grid-cols-2 gap-2">
          {([["light", t("more.themeLight"), "oklch(97% .005 240)", "#fff", "oklch(55% .085 200)"], ["dark", t("more.themeDark"), "oklch(20% .015 245)", "oklch(26% .015 245)", "oklch(60% .085 200)"]] as const).map(([k, l, bg, a, b]) => (
            <button key={k} type="button" onClick={() => setTheme(k)} aria-pressed={(k === "dark") === dark}
              className={cn("flex flex-col items-start gap-2 rounded-[16px] border bg-[var(--bg-card)] p-3 text-[13px] font-semibold transition", (k === "dark") === dark ? "border-[var(--brand)] shadow-[0_0_0_3px_var(--brand-soft)]" : "border-[var(--border)]")}>
              <span className="flex h-[46px] w-full gap-1 rounded-[10px] p-1.5" style={{ background: bg }}><i className="flex-1 rounded-[5px]" style={{ background: a }} /><i className="flex-1 rounded-[5px]" style={{ background: b }} /></span>{l}
            </button>
          ))}
        </div>
      </ECard>

      <button type="button" onClick={() => { logout(); router.push("/login"); }} className="oc-row flex h-[50px] w-full items-center justify-center gap-2 rounded-[16px] border border-[var(--border)] bg-[var(--bg-card)] text-[14.5px] font-semibold text-[var(--danger-strong)]" style={{ animationDelay: "280ms" }}>
        <LogOut className="h-[17px] w-[17px]" />{t("w.pr.signOut")}
      </button>
    </EmployeeScreen>
  );
}
