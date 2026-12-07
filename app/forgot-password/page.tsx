/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useState } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  ArrowLeft, KeyRound, Send, MailCheck, Eye, EyeOff, ShieldCheck,
} from "lucide-react";
import { authApi } from "@/lib/api";
import { cn } from "@/lib/utils";

type UsernameForm = { username: string };
type OtpForm = { code: string; newPassword: string; confirmPassword: string };

type Step = "username" | "sent-generic" | "sent-telegram" | "done";

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<Step>("username");
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);

  const usernameForm = useForm<UsernameForm>();
  const otpForm = useForm<OtpForm>();
  const newPw = otpForm.watch("newPassword");
  const confirmPw = otpForm.watch("confirmPassword");

  const onSubmitUsername = async (data: UsernameForm) => {
    setLoading(true);
    try {
      const res = await authApi.forgotPassword({ username: data.username });
      setUsername(data.username);
      if (res?.channel === "TELEGRAM") {
        setStep("sent-telegram");
      } else {
        setStep("sent-generic");
      }
    } catch {
      // Hisob mavjudligini oshkor qilmaslik uchun har doim generic xabar
      setUsername(data.username);
      setStep("sent-generic");
    } finally {
      setLoading(false);
    }
  };

  const onSubmitOtp = async (data: OtpForm) => {
    if (data.newPassword !== data.confirmPassword) {
      toast.error("Parollar mos kelmaydi");
      return;
    }
    setLoading(true);
    try {
      await authApi.verifyResetOtp({
        username,
        code: data.code,
        newPassword: data.newPassword,
      });
      toast.success("Parol muvaffaqiyatli o'zgartirildi!");
      setStep("done");
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Kod noto'g'ri yoki muddati o'tgan");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
        <div className="oc-row flex flex-col">

            {/* ── Step 1: username ── */}
            {step === "username" && (
              <>
                <div className="mb-7">
                  <div className="w-11 h-11 rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-strong)] border border-[var(--brand-soft)] flex items-center justify-center mb-4">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-1">
                    Parolni unutdingizmi?
                  </h1>
                  <p className=" text-[var(--text-muted)] text-sm">
                    Foydalanuvchi nomingizni kiriting, biz tiklash bo&apos;yicha ko&apos;rsatma yuboramiz
                  </p>
                </div>

                <form onSubmit={usernameForm.handleSubmit(onSubmitUsername)} className="space-y-5">
                  <div>
                    <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
                      Foydalanuvchi nomi
                    </label>
                    <input
                      {...usernameForm.register("username", { required: "Login kiritish shart" })}
                      type="text"
                      autoComplete="username"
                      placeholder="username"
                      className={cn(
                        "input-field",
                        usernameForm.formState.errors.username && "border-[var(--danger)] focus:ring-[var(--danger)]"
                      )}
                    />
                    {usernameForm.formState.errors.username && (
                      <p className="mt-1 text-xs text-[var(--danger-strong)]">{usernameForm.formState.errors.username.message}</p>
                    )}
                  </div>

                  <button type="submit" disabled={loading} className="btn-primary !h-[50px] w-full justify-center !rounded-[14px] text-[15px] mt-2">
                    {loading ? (
                      <span className="flex items-center justify-center gap-2">
                        <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        Yuborilmoqda...
                      </span>
                    ) : (
                      <span className="flex items-center justify-center gap-2">
                        <Send className="w-4 h-4" /> Yuborish
                      </span>
                    )}
                  </button>
                </form>
              </>
            )}

            {/* ── Step 2a: generic (email or unknown) ── */}
            {step === "sent-generic" && (
              <div className="text-center py-4">
                <div className="w-16 h-16 rounded-[18px] bg-[var(--success-soft)] text-[var(--success-strong)] border border-[var(--success-soft)] flex items-center justify-center mx-auto mb-5">
                  <MailCheck className="w-7 h-7" />
                </div>
                <h1 className="text-xl font-bold text-[var(--text-primary)] mb-2">
                  Ko&apos;rsatma yuborildi
                </h1>
                <p className=" text-[var(--text-muted)] text-sm leading-relaxed">
                  Agar hisob mavjud bo&apos;lsa, parolni tiklash bo&apos;yicha ko&apos;rsatma emailingizga yoki Telegramingizga yuborildi. Iltimos, xabarlaringizni tekshiring.
                </p>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-strong)] hover:text-[var(--brand-strong)] transition-colors mt-6"
                >
                  <ArrowLeft className="w-4 h-4" /> Kirish sahifasiga qaytish
                </Link>
              </div>
            )}

            {/* ── Step 2b: telegram OTP + new password ── */}
            {step === "sent-telegram" && (
              <>
                <div className="mb-7">
                  <div className="w-11 h-11 rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-strong)] border border-[var(--brand-soft)] flex items-center justify-center mb-4">
                    <Send className="w-5 h-5" />
                  </div>
                  <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-1">
                    Telegramga kod yuborildi
                  </h1>
                  <p className=" text-[var(--text-muted)] text-sm">
                    Telegram botdan kelgan 6 xonali kodni va yangi parolingizni kiriting
                  </p>
                </div>

                <form onSubmit={otpForm.handleSubmit(onSubmitOtp)} className="space-y-5">
                  <div>
                    <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
                      Tasdiqlash kodi
                    </label>
                    <input
                      {...otpForm.register("code", { required: "Kod kiritish shart", minLength: 6, maxLength: 6 })}
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="000000"
                      className={cn(
                        "input-field text-center tracking-[0.5em] font-bold text-lg",
                        otpForm.formState.errors.code && "border-[var(--danger)] focus:ring-[var(--danger)]"
                      )}
                    />
                    {otpForm.formState.errors.code && (
                      <p className="mt-1 text-xs text-[var(--danger-strong)]">Kod 6 ta raqamdan iborat bo&apos;lishi kerak</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
                      Yangi parol
                    </label>
                    <div className="relative">
                      <input
                        {...otpForm.register("newPassword", { required: "Parol kiritish shart", minLength: { value: 6, message: "Kamida 6 ta belgi" } })}
                        type={showPw ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="••••••••"
                        className={cn(
                          "input-field pr-10",
                          otpForm.formState.errors.newPassword && "border-[var(--danger)] focus:ring-[var(--danger)]"
                        )}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw(!showPw)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]  hover:text-[var(--text-muted)] transition-colors"
                      >
                        {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {otpForm.formState.errors.newPassword && (
                      <p className="mt-1 text-xs text-[var(--danger-strong)]">{otpForm.formState.errors.newPassword.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
                      Yangi parolni tasdiqlang
                    </label>
                    <input
                      {...otpForm.register("confirmPassword", { required: "Tasdiqlash shart" })}
                      type={showPw ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="••••••••"
                      className={cn(
                        "input-field",
                        confirmPw && newPw !== confirmPw && "border-[var(--danger)] focus:ring-[var(--danger)]"
                      )}
                    />
                    {confirmPw && newPw !== confirmPw && (
                      <p className="mt-1 text-xs text-[var(--danger-strong)]">Parollar mos kelmaydi</p>
                    )}
                  </div>

                  <button type="submit" disabled={loading} className="btn-primary !h-[50px] w-full justify-center !rounded-[14px] text-[15px] mt-2">
                    {loading ? (
                      <span className="flex items-center justify-center gap-2">
                        <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        Tekshirilmoqda...
                      </span>
                    ) : (
                      "Parolni o'rnatish"
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setStep("username")}
                    className="w-full text-center text-xs font-medium text-[var(--text-muted)] hover:text-[var(--brand-strong)]  transition-colors"
                  >
                    Boshqa login bilan urinib ko&apos;rish
                  </button>
                </form>
              </>
            )}

            {/* ── Step 3: done ── */}
            {step === "done" && (
              <div className="text-center py-4">
                <div className="w-16 h-16 rounded-[18px] bg-[var(--success-soft)] text-[var(--success-strong)] border border-[var(--success-soft)] flex items-center justify-center mx-auto mb-5">
                  <ShieldCheck className="w-7 h-7" />
                </div>
                <h1 className="text-xl font-bold text-[var(--text-primary)] mb-2">
                  Parol muvaffaqiyatli o&apos;zgartirildi!
                </h1>
                <p className=" text-[var(--text-muted)] text-sm leading-relaxed mb-6">
                  Endi yangi parolingiz bilan tizimga kirishingiz mumkin.
                </p>
                <Link href="/login" className="btn-primary !h-[50px] w-full justify-center !rounded-[14px] text-[15px] inline-flex items-center justify-center">
                  Kirish sahifasiga o&apos;tish
                </Link>
              </div>
            )}
        </div>
    </AuthShell>
  );
}
