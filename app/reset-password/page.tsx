/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { t, useT } from "@/lib/i18n";
import { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ArrowLeft, Eye, EyeOff, ShieldCheck, KeyRound, XCircle } from "lucide-react";
import { authApi } from "@/lib/api";
import { cn } from "@/lib/utils";

type FormData = {
  newPassword: string;
  confirmPassword: string;
};

function ResetPasswordForm() {
  useT();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [done, setDone] = useState(false);

  const { register, handleSubmit, watch, formState: { errors } } = useForm<FormData>();
  const newPw = watch("newPassword");
  const confirmPw = watch("confirmPassword");

  const onSubmit = async (data: FormData) => {
    if (data.newPassword !== data.confirmPassword) {
      toast.error(t("m.h26.1"));
      return;
    }
    setLoading(true);
    try {
      await authApi.resetPassword({ token, newPassword: data.newPassword });
      toast.success(t("m.h26.2"));
      setDone(true);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("m.h26.3"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
        <div className="oc-row flex flex-col">

          {!token && (
            <div className="text-center py-4">
              <div className="w-16 h-16 rounded-[18px] bg-[var(--danger-soft)] text-[var(--danger-strong)] border border-[var(--danger-soft)] flex items-center justify-center mx-auto mb-5">
                <XCircle className="w-7 h-7" />
              </div>
              <h1 className="text-xl font-bold text-[var(--text-primary)] mb-2">{t("m.h26.4")}</h1>
              <p className=" text-[var(--text-muted)] text-sm leading-relaxed mb-6">{t("m.h26.5")}</p>
              <Link href="/forgot-password" className="btn-primary !h-[50px] w-full justify-center !rounded-[14px] text-[15px] inline-flex items-center justify-center">{t("m.h26.6")}</Link>
            </div>
          )}

          {token && !done && (
            <>
              <div className="mb-7">
                <div className="w-11 h-11 rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-strong)] border border-[var(--brand-soft)] flex items-center justify-center mb-4">
                  <KeyRound className="w-5 h-5" />
                </div>
                <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-1">{t("m.h26.7")}</h1>
                <p className=" text-[var(--text-muted)] text-sm">{t("m.h26.8")}</p>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">{t("m.h26.9")}</label>
                  <div className="relative">
                    <input
                      {...register("newPassword", { required: t("m.h26.10"), minLength: { value: 6, message: t("m.h26.11") } })}
                      type={showPw ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="••••••••"
                      className={cn(
                        "input-field pr-10",
                        errors.newPassword && "border-[var(--danger)] focus:ring-[var(--danger)]"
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
                  {errors.newPassword && (
                    <p className="mt-1 text-xs text-[var(--danger-strong)]">{errors.newPassword.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">{t("m.h26.12")}</label>
                  <input
                    {...register("confirmPassword", { required: t("m.h26.13") })}
                    type={showPw ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    className={cn(
                      "input-field",
                      confirmPw && newPw !== confirmPw && "border-[var(--danger)] focus:ring-[var(--danger)]"
                    )}
                  />
                  {confirmPw && newPw !== confirmPw && (
                    <p className="mt-1 text-xs text-[var(--danger-strong)]">{t("m.h26.1")}</p>
                  )}
                </div>

                <button type="submit" disabled={loading} className="btn-primary !h-[50px] w-full justify-center !rounded-[14px] text-[15px] mt-2">
                  {loading ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      Saqlanmoqda...
                    </span>
                  ) : (
                    t("m.h26.14")
                  )}
                </button>

                <Link
                  href="/login"
                  className="flex items-center justify-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--brand-strong)]  transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> {t("m.h26.15")}</Link>
              </form>
            </>
          )}

          {done && (
            <div className="text-center py-4">
              <div className="w-16 h-16 rounded-[18px] bg-[var(--success-soft)] text-[var(--success-strong)] border border-[var(--success-soft)] flex items-center justify-center mx-auto mb-5">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h1 className="text-xl font-bold text-[var(--text-primary)] mb-2">{t("m.h26.2")}</h1>
              <p className=" text-[var(--text-muted)] text-sm leading-relaxed mb-6">{t("m.h26.16")}</p>
              <Link href="/login" className="btn-primary !h-[50px] w-full justify-center !rounded-[14px] text-[15px] inline-flex items-center justify-center">{t("m.h26.17")}</Link>
            </div>
          )}
        </div>
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  );
}
