/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { t, useT } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { AlertCircle, ArrowBigUp, Building2, Eye, EyeOff, LockKeyhole, LogIn, Phone, Send, UserRound } from "lucide-react";
import { SUPPORT_OPERATOR_URL, SUPPORT_OPERATOR_USERNAME, SUPPORT_PHONE_LABEL } from "@/lib/contacts";
import { Dialog } from "@/components/ui/Dialog";
import { AuthShell } from "@/components/auth/AuthShell";
import { TotpStep, type TotpChallenge } from "@/components/auth/TotpStep";
import { authApi } from "@/lib/api";
import { useAuthStore } from "@/stores/auth";
import { cn } from "@/lib/utils";

type FormData = {
  username: string;
  password: string;
};

type BlockedContact = { telegram: string; phone: string };

const DEFAULT_BLOCKED_CONTACT: BlockedContact = {
  telegram: SUPPORT_OPERATOR_USERNAME,
  phone: SUPPORT_PHONE_LABEL,
};

/** Middleware qo'shgan ?redirect= manzili. Faqat shu domen ichida: begona havola foydalanuvchini tashqi saytga olib ketmasin. */
function redirectTarget(): string {
  const raw = new URLSearchParams(window.location.search).get("redirect");
  try {
    const url = new URL(raw ?? "", window.location.origin);
    // To'liq href qaytadi: "/.//evil.com" ning pathname'i "//evil.com" — yalang'och yo'l tashqi manzilga aylanardi
    if (raw?.startsWith("/") && url.origin === window.location.origin && url.pathname !== "/login") return url.href;
  } catch { /* buzuq manzil */ }
  return "/dashboard";
}

export default function LoginPage() {
  useT();
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [caps, setCaps] = useState(false);
  // Muassasa admin tomonidan bloklangan: oddiy toast emas, aniq sabab va
  // bog'lanish yo'li ko'rsatilgan modal oyna ochiladi.
  const [blockedContact, setBlockedContact] = useState<BlockedContact | null>(null);
  // SUPER_ADMIN: parol to'g'ri — endi Authenticator kodi kutiladi
  const [totp, setTotp] = useState<TotpChallenge | null>(null);

  const closeBlocked = () => {
    setBlockedContact(null);
    if (window.location.search.includes("blocked=")) {
      window.history.replaceState(null, "", "/login");
    }
  };

  // Ochiq sessiya blok sababli yopilganda /login?blocked=1 ga qaytariladi.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("blocked") === "1") {
      setBlockedContact(DEFAULT_BLOCKED_CONTACT);
    }
  }, []);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>();

  const enter = (user: any) => {
    const target = redirectTarget();
    setAuth(user);
    toast.success(t("m.h24.1"));
    // Hard reload Zustand sessiyasi browser storage'dan qayta tiklanishidan
    // oldin dashboard guardini ishga tushirar edi. Client navigation joriy
    // setAuth holatini saqlaydi va login sahifasiga qayta qaytishni oldini oladi.
    router.replace(target);
    // Ayrim mobil WebView/PWA holatlarida App Router navigatsiyasi sessiya
    // cookie'si yangilangan zahoti yutilib qolishi mumkin. Client o'tishiga
    // vaqt beramiz; faqat login sahifasida qolib ketgan bo'lsa hard fallback
    // ishlaydi. Zustand persist localStorage'ga sinxron yozadi, dashboard esa
    // hydration tugaguncha render qilmaydi.
    window.setTimeout(() => {
      if (window.location.pathname === "/login") {
        window.location.replace(target);
      }
    }, 800);
  };

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    setFormErr(null);
    try {
      const res = await authApi.login(data);
      if (res.totp) return setTotp(res.totp);
      enter(res.user);
    } catch (err: any) {
      const body = err?.response?.data;
      if (body?.code === "HOSPITAL_BLOCKED") {
        setBlockedContact({
          telegram: String(body.contact?.telegram || DEFAULT_BLOCKED_CONTACT.telegram).replace(/^@/, ""),
          phone: body.contact?.phone || DEFAULT_BLOCKED_CONTACT.phone,
        });
        return;
      }
      setFormErr(body?.message || t("m.h24.2"));
      setShake((k) => k + 1);
    } finally {
      setLoading(false);
    }
  };

  const field = (bad: boolean) => cn("input-field !h-12 !pl-11 text-[15px]", bad && "!border-[var(--danger)]");
  return (
    <AuthShell>
      {totp ? <TotpStep challenge={totp} onDone={enter} onRestart={(msg) => { setTotp(null); setFormErr(msg ?? null); }} /> : <>
      <div className="oc-row">
        <h1 className="text-[26px] font-semibold tracking-[-.02em]">{t("m.h24.3")}</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">{t("m.h24.4")}</p>
      </div>

      <form key={shake} method="post" onSubmit={handleSubmit(onSubmit)} noValidate className={cn("oc-row flex flex-col gap-3.5", shake > 0 && "auth-shake")} style={{ animationDelay: "60ms" }}>
        {formErr && (
          <div role="alert" className="flex items-start gap-2.5 rounded-[14px] bg-[var(--danger-soft)] px-3.5 py-3 text-[13px] font-medium text-[var(--danger-strong)]">
            <AlertCircle className="mt-px h-[17px] w-[17px] flex-none" />{formErr}
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="username" className="text-[13px] font-semibold">{t("m.h24.5")}</label>
          <div className="relative">
            <UserRound className="pointer-events-none absolute left-[15px] top-1/2 z-[1] h-[18px] w-[18px] -translate-y-1/2 text-[var(--text-muted)]" />
            <input id="username" {...register("username", { required: t("m.h24.6") })} type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus
              placeholder="username" className={field(!!errors.username)} />
          </div>
          {errors.username && <span className="text-xs text-[var(--danger-strong)]">{errors.username.message}</span>}
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[13px]">
            <label htmlFor="password" className="font-semibold">{t("m.h24.7")}</label>
            <Link href="/forgot-password" className="font-semibold text-[var(--brand-strong)] hover:underline">{t("m.h24.8")}</Link>
          </div>
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-[15px] top-1/2 z-[1] h-[18px] w-[18px] -translate-y-1/2 text-[var(--text-muted)]" />
            <input id="password" {...register("password", { required: t("m.h24.9") })} type={showPass ? "text" : "password"} autoComplete="current-password"
              placeholder="••••••••" onKeyUp={(e) => setCaps(e.getModifierState?.("CapsLock") ?? false)} className={cn(field(!!errors.password), "!pr-12")} />
            <button type="button" onClick={() => setShowPass(!showPass)} aria-label={showPass ? t("m.h24.10") : t("m.h24.11")}
              className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)]">
              {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {caps && <span className="flex items-center gap-1.5 text-xs text-[var(--warning-strong)]"><ArrowBigUp className="h-3.5 w-3.5" />{t("m.h24.12")}</span>}
          {errors.password && <span className="text-xs text-[var(--danger-strong)]">{errors.password.message}</span>}
        </div>
        <button type="submit" disabled={loading} className="btn-primary !h-[50px] w-full justify-center !rounded-[14px] text-[15px]">
          {loading ? <span className="h-[18px] w-[18px] animate-spin rounded-full border-[2.5px] border-white/35 border-t-white" /> : <LogIn className="h-[18px] w-[18px]" />}
          {loading ? t("m.q15.1") : t("m.h24.13")}
        </button>
      </form>
      </>}

      <p className="oc-row text-center text-[12.5px] leading-relaxed text-[var(--text-muted)]" style={{ animationDelay: "120ms" }}>{t("m.h24.14")}<br />{t("m.h24.15")} <a href={SUPPORT_OPERATOR_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-[var(--brand-strong)]">@{SUPPORT_OPERATOR_USERNAME}</a>
      </p>

      <Dialog
        open={!!blockedContact}
        onClose={closeBlocked}
        title={t("m.h24.16")}
        description={t("m.h24.17")}
        footer={<button type="button" onClick={closeBlocked} className="btn-secondary justify-center px-4">{t("m.h24.18")}</button>}
      >
        {blockedContact && (
          <div className="flex flex-col gap-2.5">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-[18px] bg-[var(--danger-soft)] text-[var(--danger-strong)]"><Building2 className="h-[26px] w-[26px]" /></span>
            <a href={`https://t.me/${blockedContact.telegram}`} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-[16px] border border-[var(--border)] p-3.5 transition hover:border-[var(--brand)] hover:bg-[var(--bg-soft)]">
              <span className="grid h-10 w-10 flex-none place-items-center rounded-[12px] bg-[var(--brand-soft)] text-[var(--brand-strong)]"><Send className="h-[18px] w-[18px]" /></span>
              <span><b className="block font-semibold">@{blockedContact.telegram}</b><span className="text-[12.5px] text-[var(--text-muted)]">{t("m.h24.19")}</span></span>
            </a>
            <a href={`tel:${blockedContact.phone.replace(/[^+\d]/g, "")}`}
              className="flex items-center gap-3 rounded-[16px] border border-[var(--border)] p-3.5 transition hover:border-[var(--brand)] hover:bg-[var(--bg-soft)]">
              <span className="grid h-10 w-10 flex-none place-items-center rounded-[12px] bg-[var(--brand-soft)] text-[var(--brand-strong)]"><Phone className="h-[18px] w-[18px]" /></span>
              <span><b className="block font-semibold">{blockedContact.phone}</b><span className="text-[12.5px] text-[var(--text-muted)]">{t("m.h24.20")}</span></span>
            </a>
          </div>
        )}
      </Dialog>
    </AuthShell>
  );
}
