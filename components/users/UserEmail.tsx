"use client";
import { t, useT } from "@/lib/i18n";
import { useState } from "react";
import { toast } from "sonner";
import { BadgeCheck, Copy, MailWarning } from "lucide-react";
import { usersApi } from "@/lib/api";

export const EMAIL_FILTER_LABELS: Record<string, string> = {
  get true() { return t("m.h21.1"); },
  get false() { return t("m.h21.2"); },
};

/** Jadval katagi: email va tasdiqlanganlik belgisi */
export function UserEmailCell({ email, verifiedAt }: { email?: string | null; verifiedAt?: string | null }) {
  useT();
  if (!email) return <span className="text-xs text-[var(--text-muted)]">—</span>;
  return (
    <div className="flex items-center gap-1.5">
      {verifiedAt ? (
        <BadgeCheck className="h-4 w-4 shrink-0 text-[var(--success-strong)]" aria-label={t("m.h21.3")} />
      ) : (
        <MailWarning className="h-4 w-4 shrink-0 text-[var(--warning-strong)]" aria-label={t("m.h21.4")} />
      )}
      <span className="break-all text-[var(--text-primary)]">{email}</span>
    </div>
  );
}

/**
 * Joriy filtrlar bo'yicha email'i tasdiqlangan foydalanuvchilar manzillarini
 * vergul bilan nusxalaydi (masalan, Google Play testerlari ro'yxati uchun).
 */
export function CopyVerifiedEmailsButton({ filters }: { filters: { search?: string; role?: string; status?: string } }) {
  useT();
  const [busy, setBusy] = useState(false);
  const copy = async () => {
    setBusy(true);
    try {
      const res = await usersApi.list({ ...filters, emailVerified: "true", page: 1, limit: 500 });
      const emails = Array.from(
        new Set(((res?.data ?? []) as { email?: string | null }[]).map((u) => u.email).filter(Boolean)),
      ) as string[];
      if (!emails.length) {
        toast.info(t("m.h21.5"));
        return;
      }
      await navigator.clipboard.writeText(emails.join(", "));
      const more = (res?.meta?.total ?? 0) > emails.length ? t("m.h21.6", { length: emails.length }) : "";
      toast.success(t("m.h21.7", { length: emails.length, more }));
    } catch {
      toast.error(t("m.h21.8"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <button onClick={copy} disabled={busy} className="btn-ghost flex items-center gap-1.5 px-3 py-2 text-xs disabled:opacity-50">
      <Copy className="h-3.5 w-3.5" />{t("m.h21.9")}</button>
  );
}
