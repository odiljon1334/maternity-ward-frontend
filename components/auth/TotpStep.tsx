/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useState } from "react";
import { AlertCircle, ArrowLeft, Check, Copy, ShieldCheck } from "lucide-react";
import { t, useT } from "@/lib/i18n";
import { authApi } from "@/lib/api";
import { cn } from "@/lib/utils";

export type TotpChallenge = {
  challengeToken: string;
  setup: { secret: string; otpauthUrl: string; qrSvg: string } | null;
};

/**
 * SUPER_ADMIN 2-qadami: Authenticator kodi. Birinchi marta — QR va kalit.
 * Kod 6 raqamga yetganda o'zi yuboriladi.
 */
export function TotpStep({ challenge, onDone, onRestart }: {
  challenge: TotpChallenge;
  onDone: (user: any) => void;
  /** Challenge muddati tugagan yoki boshqa hisob — parol bosqichiga */
  onRestart: (message?: string) => void;
}) {
  useT();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const setup = challenge.setup;

  const submit = async (value = code) => {
    if (busy || !/^\d{6}$/.test(value)) return;
    setBusy(true);
    setErr(null);
    try {
      onDone((await authApi.verifyTotp({ challengeToken: challenge.challengeToken, code: value })).user);
    } catch (e: any) {
      const body = e?.response?.data;
      if (body?.code === "TOTP_CHALLENGE_EXPIRED") return onRestart(body.message);
      setErr(body?.message || t("m.h24.2"));
      setCode("");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    await navigator.clipboard?.writeText(setup!.secret).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="oc-row flex flex-col gap-4">
      <div>
        <span className="mb-3 grid h-11 w-11 place-items-center rounded-[14px] bg-[var(--brand-soft)] text-[var(--brand-strong)]"><ShieldCheck className="h-[22px] w-[22px]" /></span>
        <h1 className="text-[26px] font-semibold tracking-[-.02em]">{t("m.tf.title")}</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">{t(setup ? "m.tf.setupSub" : "m.tf.sub")}</p>
      </div>

      {setup && (
        <div className="flex flex-col gap-3 rounded-[18px] border border-[var(--border)] bg-[var(--bg-card)] p-4">
          <ol className="flex list-decimal flex-col gap-1 pl-5 text-[13px] leading-snug">
            <li>{t("m.tf.step1")}</li>
            <li>{t("m.tf.step2")}</li>
            <li>{t("m.tf.step3")}</li>
          </ol>
          {/* <img> ichidagi SVG skript bajara olmaydi — innerHTML'dan xavfsizroq; next/image data URL'ni optimallashtirmaydi */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`data:image/svg+xml;utf8,${encodeURIComponent(setup.qrSvg)}`} alt={t("m.tf.qrAlt")} width={184} height={184}
            className="mx-auto rounded-[12px] bg-white p-1.5" />
          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] text-[var(--text-muted)]">{t("m.tf.manual")}</span>
            <div className="flex items-center gap-2 rounded-[12px] bg-[var(--bg-soft)] py-1.5 pl-3 pr-1.5">
              <code className="min-w-0 flex-1 break-all font-mono text-[13px] tracking-[.06em]">{setup.secret.match(/.{1,4}/g)?.join(" ")}</code>
              <button type="button" onClick={copy} aria-label={t("m.tf.copy")} className="grid h-8 w-8 flex-none place-items-center rounded-[9px] text-[var(--text-muted)] hover:bg-[var(--bg-card)]">
                {copied ? <Check className="h-4 w-4 text-[var(--success-strong)]" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <p className="text-[12px] leading-snug text-[var(--warning-strong)]">{t("m.tf.warn")}</p>
        </div>
      )}

      <form onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate className="flex flex-col gap-3.5">
        {err && (
          <div role="alert" className="flex items-start gap-2.5 rounded-[14px] bg-[var(--danger-soft)] px-3.5 py-3 text-[13px] font-medium text-[var(--danger-strong)]">
            <AlertCircle className="mt-px h-[17px] w-[17px] flex-none" />{err}
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="totp" className="text-[13px] font-semibold">{t("m.tf.code")}</label>
          <input id="totp" value={code} autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="\d{6}" placeholder="000000" disabled={busy}
            onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 6); setCode(v); if (v.length === 6) void submit(v); }}
            className={cn("input-field !h-14 text-center font-mono text-[24px] tracking-[.4em]", err && "!border-[var(--danger)]")} />
        </div>
        <button type="submit" disabled={busy || code.length !== 6} className="btn-primary !h-[50px] w-full justify-center !rounded-[14px] text-[15px]">
          {busy ? <span className="h-[18px] w-[18px] animate-spin rounded-full border-[2.5px] border-white/35 border-t-white" /> : <ShieldCheck className="h-[18px] w-[18px]" />}
          {t("m.tf.submit")}
        </button>
        <button type="button" onClick={() => onRestart()} className="mx-auto flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]">
          <ArrowLeft className="h-4 w-4" />{t("m.tf.back")}
        </button>
      </form>
    </div>
  );
}
