/* eslint-disable @next/next/no-img-element */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { authApi, photoUrl } from "@/lib/api";
import { useAuthStore } from "@/stores/auth";
import { useTheme } from "next-themes";
import {
  User, Lock, Sun, Moon, Camera, Eye, EyeOff,
  Building2, Briefcase, Hash, AtSign, Sparkles, ShieldCheck,
  Mail, MailCheck, Send, Pencil
} from "lucide-react";
import { cn, getAvatarColor, getInitials } from "@/lib/utils";
import { EmployeeScreen } from "@/components/employee/EmployeeScreen";
import { TelegramLinkCard } from "@/components/employee/TelegramLinkCard";

export default function ProfilePage() {
  const { user } = useAuthStore();
  const router = useRouter();
  // Rahbar rollari o'z hisobini Sozlamalar → "Mening hisobim"da boshqaradi; bu mobil sahifa xodimlar uchun
  useEffect(() => { if (user && user.role !== "EMPLOYEE") router.replace("/dashboard/settings?tab=account"); }, [user, router]);
  const { theme, setTheme } = useTheme();

  // Password fields
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew,     setShowNew]     = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [currentPw,   setCurrentPw]   = useState("");
  const [newPw,       setNewPw]       = useState("");
  const [confirmPw,   setConfirmPw]   = useState("");

  const fileRef = useRef<HTMLInputElement>(null);

  // ── Profile query ─────────────────────────────────────────
  const { data: profile, refetch } = useQuery({
    queryKey: ["auth-profile"],
    queryFn:  () => authApi.profile(),
  });

  const emp = (profile as any)?.employee;
  
  // Ismni to'g'ri aniqlash (Avval employee.fullName, keyin ism/familiya, oxirida username)
  const fullName = emp?.fullName 
    ? emp.fullName 
    : emp && (emp.firstName || emp.lastName)
    ? `${emp.lastName || ""} ${emp.firstName || ""}`.trim()
    : (user?.username || "Foydalanuvchi");

  // ── Photo upload ──────────────────────────────────────────
  const photoMut = useMutation({
    // Profil rasmi — turniket (yuz tanish) rasmi emas, u o'zgarmaydi
    mutationFn: (file: File) => authApi.uploadAvatar(file),
    onSuccess: () => { toast.success("Rasm yangilandi"); refetch(); },
    onError:   (e: any) => toast.error(e?.response?.status === 404 ? "Bu amal serverda hali yoqilmagan" : "Rasmni yuklashda xatolik"),
  });

  // ── Password change ───────────────────────────────────────
  const passwordMut = useMutation({
    mutationFn: () =>
      authApi.changePassword({ currentPassword: currentPw, newPassword: newPw }),
    onSuccess: () => {
      toast.success("Parol muvaffaqiyatli o'zgartirildi!");
      setCurrentPw(""); setNewPw(""); setConfirmPw("");
    },
    onError: (e: any) =>
      toast.error(e?.response?.data?.message || "Xatolik yuz berdi"),
  });

  const pwValid =
    currentPw.length > 0 &&
    newPw.length >= 6 &&
    newPw === confirmPw;

  // ── Email tasdiqlash ──────────────────────────────────────
  const userEmail: string | undefined = (profile as any)?.email;
  const emailVerifiedAt: string | null = (profile as any)?.emailVerifiedAt ?? null;

  const [editingEmail, setEditingEmail] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [otpCode, setOtpCode] = useState("");

  const updateEmailMut = useMutation({
    mutationFn: (email: string) => authApi.updateEmail({ email }),
    onSuccess: () => {
      toast.success("Tasdiqlash kodi emailga yuborildi");
      setEditingEmail(false);
      setOtpCode("");
      refetch();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Xatolik yuz berdi"),
  });

  const resendOtpMut = useMutation({
    mutationFn: () => authApi.resendEmailOtp(),
    onSuccess: () => toast.success("Kod qayta yuborildi"),
    onError: (e: any) => toast.error(e?.response?.data?.message || "Xatolik yuz berdi"),
  });

  const verifyOtpMut = useMutation({
    mutationFn: (code: string) => authApi.verifyEmailOtp({ code }),
    onSuccess: () => {
      toast.success("Email muvaffaqiyatli tasdiqlandi!");
      setOtpCode("");
      refetch();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Kod noto'g'ri yoki muddati o'tgan"),
  });

  // ─────────────────────────────────────────────────────────
  return (
    <EmployeeScreen title="Profilim" subtitle="Shaxsiy ma'lumotlar va xavfsizlik" className="pb-24">

      <div className="px-4 pt-2 sm:p-6 max-w-lg mx-auto space-y-4 sm:space-y-6">

        {/* ── Kreativ Banner / Avatar Qismi ────────────────── */}
        <div className="ci-banner relative overflow-hidden rounded-[22px] bg-gradient-to-b from-[var(--brand-soft)] via-[var(--bg-card)] to-[var(--bg-card)] border border-[var(--brand-soft)] p-8 text-center">
          <div className="absolute top-0 right-0 p-6 opacity-10 pointer-events-none text-[var(--brand-strong)]">
            <Sparkles className="w-32 h-32" />
          </div>

          <div className="relative inline-block mx-auto mb-4">
            {(profile as any)?.avatarUrl || emp?.photoUrl ? (
              <img
                src={photoUrl((profile as any)?.avatarUrl || emp.photoUrl)}
                alt={fullName}
                className="w-24 h-24 rounded-[22px] object-cover border-2 border-[var(--brand-soft)] "
              />
            ) : (
              <div
                className={cn(
                  "w-24 h-24 rounded-[22px] flex items-center justify-center text-3xl font-semibold text-white ",
                  getAvatarColor(fullName)
                )}
              >
                {getInitials(fullName)}
              </div>
            )}

            {/* Photo update button */}
            {(
              <button
                onClick={() => fileRef.current?.click()}
                disabled={photoMut.isPending}
                className="absolute -bottom-2 -right-2 p-2.5 rounded-2xl bg-[var(--brand)] hover:bg-[var(--brand)] text-white shadow-lg transition-all border border-[var(--brand-soft)] disabled:opacity-50 cursor-pointer"
                title="Rasmni yangilash"
              >
                {photoMut.isPending
                  ? <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin block" />
                  : <Camera className="w-4 h-4" />
                }
              </button>
            )}
          </div>

          {/* Hidden file input */}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="user"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) { photoMut.mutate(f); e.target.value = ""; }
            }}
          />

          <div className="relative z-10 space-y-1">
            <h2 className="text-xl font-semibold text-[var(--text-primary)] tracking-tight">{fullName}</h2>
            <p className="text-xs font-bold text-[var(--brand-strong)] uppercase tracking-wider">
              {emp?.position?.name || user?.role}
            </p>
          </div>
        </div>

        {/* ── Ma'lumotlar (Readonly Grid) ──────────────────── */}
        <div className="rounded-[22px] bg-[var(--bg-card)] border border-[var(--border)] p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[var(--border)]">
            <div className="p-2 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-strong)] border border-[var(--brand-soft)]">
              <User className="w-4 h-4" />
            </div>
            <span className="font-semibold text-sm text-[var(--text-primary)] uppercase tracking-wider">Ma&apos;lumotlar</span>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {[
              { icon: Building2,  label: "Bo'lim",   value: emp?.department?.name || "—", color: "text-[var(--brand-strong)]",   bg: "bg-[var(--brand-soft)]"   },
              { icon: Briefcase,  label: "Lavozim",  value: emp?.position?.name   || "—", color: "text-[var(--success-strong)]", bg: "bg-[var(--success-soft)]" },
              { icon: Hash,       label: "Xodim №",  value: emp?.employeeNo       || "—", color: "text-[var(--warning-strong)]",   bg: "bg-[var(--warning-soft)]"   },
              { icon: AtSign,     label: "Login",    value: user?.username         || "—", color: "text-[var(--brand-strong)]", bg: "bg-[var(--brand-soft)]" },
            ].map(({ icon: Icon, label, value, color, bg }) => (
              <div key={label} className="flex items-center justify-between p-3.5 bg-[var(--bg-main)] rounded-2xl border border-[var(--border)]">
                <div className="flex items-center gap-3">
                  <div className={cn("p-2 rounded-xl border border-white/5", bg, color)}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-medium text-[var(--text-muted)]">{label}</span>
                </div>
                <span className="text-xs font-bold text-[var(--text-primary)] text-right max-w-[55%] truncate">
                  {value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* ── Telegram (shaxsiy) ───────────────────────────── */}
        <TelegramLinkCard />

        {/* ── Email tasdiqlash ──────────────────────────────── */}
        <div className="rounded-[22px] bg-[var(--bg-card)] border border-[var(--border)] p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[var(--border)]">
            <div className="p-2 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-strong)] border border-[var(--brand-soft)]">
              <Mail className="w-4 h-4" />
            </div>
            <span className="font-semibold text-sm text-[var(--text-primary)] uppercase tracking-wider">Email tasdiqlash</span>
          </div>

          {/* Holat: email umuman yo'q, yoki o'zgartirish rejimi */}
          {(!userEmail || editingEmail) && (
            <div className="space-y-3">
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Parolni unutgan holatda tiklash havolasi shu emailga yuboriladi. Avval kiritilgan kodni tasdiqlashingiz kerak bo&apos;ladi.
              </p>
              <div className="flex gap-2">
                <input
                  type="email"
                  placeholder="email@masalan.com"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="flex-1 bg-[var(--bg-main)] border border-[var(--border)] rounded-2xl px-4 py-3 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]"
                />
                <button
                  onClick={() => emailInput && updateEmailMut.mutate(emailInput)}
                  disabled={updateEmailMut.isPending || !emailInput}
                  className="px-4 py-3 rounded-2xl text-xs font-bold uppercase tracking-wider bg-[var(--brand)] hover:bg-[var(--brand)] text-white transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer flex-shrink-0"
                >
                  {updateEmailMut.isPending ? (
                    <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </button>
              </div>
              {userEmail && editingEmail && (
                <button
                  onClick={() => { setEditingEmail(false); setEmailInput(""); }}
                  className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                >
                  Bekor qilish
                </button>
              )}
            </div>
          )}

          {/* Holat: email bor, lekin hali tasdiqlanmagan — OTP kiritish */}
          {userEmail && !editingEmail && !emailVerifiedAt && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between p-3.5 bg-[var(--warning-soft)] rounded-2xl border border-[var(--warning-soft)]">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-xl bg-[var(--warning-soft)] text-[var(--warning-strong)] border border-[var(--warning-soft)] flex-shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold text-[var(--text-primary)] truncate">{userEmail}</span>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--warning-strong)] flex-shrink-0 ml-2">Kutilmoqda</span>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--text-muted)]">Emailga yuborilgan 6 xonali kod</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="000000"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                  className="w-full bg-[var(--bg-main)] border border-[var(--border)] rounded-2xl px-4 py-3 text-sm text-[var(--text-primary)] text-center tracking-[0.5em] font-bold text-lg focus:outline-none focus:ring-2 focus:ring-[var(--brand)]"
                />
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => otpCode.length === 6 && verifyOtpMut.mutate(otpCode)}
                  disabled={verifyOtpMut.isPending || otpCode.length !== 6}
                  className="flex-1 py-3 rounded-2xl text-xs font-bold uppercase tracking-wider bg-[var(--brand)] hover:bg-[var(--brand)] text-white transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {verifyOtpMut.isPending ? (
                    <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" /> Tasdiqlash
                    </>
                  )}
                </button>
                <button
                  onClick={() => resendOtpMut.mutate()}
                  disabled={resendOtpMut.isPending}
                  className="px-4 py-3 rounded-2xl text-xs font-bold uppercase tracking-wider bg-[var(--bg-main)] border border-[var(--border)] text-[var(--text-primary)] hover:bg-[var(--border)] transition-all disabled:opacity-50 cursor-pointer flex-shrink-0"
                  title="Kodni qayta yuborish"
                >
                  {resendOtpMut.isPending ? (
                    <span className="w-4 h-4 border-2 border-current/40 border-t-current rounded-full animate-spin block" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </button>
              </div>

              <button
                onClick={() => { setEditingEmail(true); setEmailInput(userEmail); }}
                className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              >
                <Pencil className="w-3 h-3" /> Boshqa email kiritish
              </button>
            </div>
          )}

          {/* Holat: email tasdiqlangan */}
          {userEmail && !editingEmail && emailVerifiedAt && (
            <div className="flex items-center justify-between p-3.5 bg-[var(--success-soft)] rounded-2xl border border-[var(--success-soft)]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 rounded-xl bg-[var(--success-soft)] text-[var(--success-strong)] border border-[var(--success-soft)] flex-shrink-0">
                  <MailCheck className="w-4 h-4" />
                </div>
                <span className="text-xs font-bold text-[var(--text-primary)] truncate">{userEmail}</span>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--success-strong)]">Tasdiqlangan</span>
                <button
                  onClick={() => { setEditingEmail(true); setEmailInput(userEmail); }}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                  title="Emailni o'zgartirish"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ── Parolni o'zgartirish ─────────────────────────── */}
        <div className="rounded-[22px] bg-[var(--bg-card)] border border-[var(--border)] p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[var(--border)]">
            <div className="p-2 rounded-xl bg-[var(--warning-soft)] text-[var(--warning-strong)] border border-[var(--warning-soft)]">
              <Lock className="w-4 h-4" />
            </div>
            <span className="font-semibold text-sm text-[var(--text-primary)] uppercase tracking-wider">Parolni o&apos;zgartirish</span>
          </div>

          <div className="space-y-3.5">
            {/* Joriy parol */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-muted)]">Joriy parol</label>
              <div className="relative">
                <input
                  type={showCurrent ? "text" : "password"}
                  placeholder="••••••••"
                  value={currentPw}
                  onChange={(e) => setCurrentPw(e.target.value)}
                  className="w-full bg-[var(--bg-main)] border border-[var(--border)] rounded-2xl px-4 py-3 text-sm text-[var(--text-primary)] pr-10 focus:outline-none focus:ring-2 focus:ring-[var(--brand)]"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                >
                  {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Yangi parol */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-muted)]">Yangi parol (kamida 6 ta belgi)</label>
              <div className="relative">
                <input
                  type={showNew ? "text" : "password"}
                  placeholder="••••••••"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  className="w-full bg-[var(--bg-main)] border border-[var(--border)] rounded-2xl px-4 py-3 text-sm text-[var(--text-primary)] pr-10 focus:outline-none focus:ring-2 focus:ring-[var(--brand)]"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Tasdiqlash */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-muted)]">Yangi parolni tasdiqlang</label>
              <div className="relative">
                <input
                  type={showConfirm ? "text" : "password"}
                  placeholder="••••••••"
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  className={cn(
                    "w-full bg-[var(--bg-main)] border rounded-2xl px-4 py-3 text-sm text-[var(--text-primary)] pr-10 focus:outline-none focus:ring-2 focus:ring-[var(--brand)] transition-colors",
                    confirmPw && newPw !== confirmPw ? "border-[var(--danger-soft)] focus:ring-[var(--danger)]" : "border-[var(--border)]"
                  )}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {confirmPw && newPw !== confirmPw && (
              <p className="text-xs text-[var(--danger-strong)] font-semibold flex items-center gap-1.5 px-1">
                ✕ Parollar mos kelmaydi
              </p>
            )}
            {confirmPw && newPw === confirmPw && newPw.length >= 6 && (
              <p className="text-xs text-[var(--success-strong)] font-semibold flex items-center gap-1.5 px-1">
                ✓ Parollar mos keladi
              </p>
            )}

            <button
              onClick={() => passwordMut.mutate()}
              disabled={passwordMut.isPending || !pwValid}
              className="w-full py-3.5 rounded-2xl text-xs font-bold uppercase tracking-wider bg-[var(--brand)] hover:bg-[var(--brand)] text-white transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer mt-2"
            >
              {passwordMut.isPending ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  Saqlanmoqda...
                </span>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" /> Parolni saqlash
                </>
              )}
            </button>
          </div>
        </div>

        {/* ── Mavzu (Dark/Light Toggle) ────────────────────── */}
        <div className="rounded-[22px] bg-[var(--bg-card)] border border-[var(--border)] p-5 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="p-2.5 rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-strong)] border border-[var(--brand-soft)]">
              {theme === "dark"
                ? <Moon className="w-5 h-5" />
                : <Sun  className="w-5 h-5 text-[var(--warning-strong)]" />
              }
            </div>
            <div>
              <p className="text-sm font-bold text-[var(--text-primary)]">
                {theme === "dark" ? "Qorong'u mavzu" : "Yorug' mavzu"}
              </p>
              <p className="text-xs text-[var(--text-muted)] font-medium">
                Ilova ko&apos;rinishini o&apos;zgartirish
              </p>
            </div>
          </div>

          <button
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className={cn(
              "w-14 h-8 rounded-full transition-colors relative p-1 border cursor-pointer",
              theme === "dark" ? "bg-[var(--brand)] border-[var(--brand-soft)]" : "bg-[var(--bg-soft)] border-[var(--border)]"
            )}
          >
            <div
              className={cn(
                "w-6 h-6 rounded-full bg-white shadow-md transition-transform flex items-center justify-center text-[var(--text-primary)]",
                theme === "dark" ? "translate-x-6" : "translate-x-0"
              )}
            >
              {theme === "dark" ? <Moon className="w-3 h-3 text-[var(--brand-strong)]" /> : <Sun className="w-3 h-3 text-[var(--warning-strong)]" />}
            </div>
          </button>
        </div>

      </div>
    </EmployeeScreen>
  );
}