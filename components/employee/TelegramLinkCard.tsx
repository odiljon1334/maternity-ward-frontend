"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, Send } from "lucide-react";
import { telegramApi } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { t, useT } from "@/lib/i18n";

function errorMessage(error: unknown, fallback: string) {
  const message = (error as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  return Array.isArray(message) ? message.join(". ") : message || fallback;
}

/**
 * Xodimning shaxsiy Telegramini ulash (web va PWA).
 *
 * Ilgari bu faqat mobil ilovada bor edi — PWA orqali kirgan xodim
 * Telegram'ini ulay olmasdi va bo'sh smena takliflari, eslatmalar unga
 * kelmasdi. Bir martalik havola 15 daqiqa amal qiladi; bot ochilgach
 * "Start" bosiladi.
 *
 * `compact` — boshqa sahifalarda (masalan "Mening grafigim") faqat ulanmagan
 * xodimga qisqa eslatma sifatida.
 */
export function TelegramLinkCard({ compact = false }: { compact?: boolean }) {
  useT();
  const qc = useQueryClient();
  const { data, isError } = useQuery({
    queryKey: ["telegram-me"],
    queryFn: () => telegramApi.me(),
    retry: false,
    refetchOnWindowFocus: true,
  });

  const link = useMutation({
    mutationFn: () => telegramApi.createMyLink(),
    onSuccess: ({ url }) => {
      // So'rovdan keyin ochilgani uchun brauzer (ayniqsa iOS PWA) yangi
      // oynani bloklashi mumkin — unda shu oynaning o'zida ochiladi.
      const opened = window.open(url, "_blank");
      if (opened) opened.opener = null;
      else window.location.href = url;
      toast.success(t("w.tg.opened"));
    },
    onError: (error) => toast.error(errorMessage(error, t("telegram.linkFailed"))),
  });
  const unlink = useMutation({
    mutationFn: () => telegramApi.unlinkMe(),
    onSuccess: () => {
      toast.success(t("w.tg.unlinked"));
      qc.invalidateQueries({ queryKey: ["telegram-me"] });
    },
    onError: (error) => toast.error(errorMessage(error, t("common.failed"))),
  });

  // Xodim profili yo'q foydalanuvchi (masalan super admin) — ko'rsatilmaydi
  if (isError || !data) return null;
  if (compact && data.linked) return null;

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--brand-soft)] bg-[var(--brand-soft)] px-4 py-3 text-sm text-[var(--brand-strong)] ">
        <Send className="h-4 w-4 flex-shrink-0" />
        <span className="min-w-0 flex-1">{t("w.tg.compact")}</span>
        <Button size="sm" onClick={() => link.mutate()} loading={link.isPending} disabled={!data.botAvailable}>
          {t("more.link")}
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-[22px] bg-[var(--bg-card)] border border-[var(--border)] p-6 shadow-xl space-y-4">
      <div className="flex items-center gap-2 pb-3 border-b border-[var(--border)]">
        <div className="p-2 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-strong)] border border-[var(--brand-soft)]">
          <Send className="w-4 h-4" />
        </div>
        <span className="font-semibold text-sm text-[var(--text-primary)] uppercase tracking-wider">Telegram</span>
      </div>
      {data.linked ? (
        <div className="flex flex-wrap items-center gap-3">
          <CheckCircle2 className="h-5 w-5 text-[var(--success-strong)]" />
          <span className="flex-1 text-sm text-[var(--text-primary)]">
            {t("more.linked")}{data.botUsername ? ` — @${data.botUsername}` : ""}. {t("w.tg.linkedText")}
          </span>
          <Button size="sm" variant="ghost" onClick={() => unlink.mutate()} loading={unlink.isPending}>
            {t("telegram.unlinkAction")}
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-[var(--text-secondary)]">
            {t("w.tg.notLinkedText")}
          </p>
          <Button onClick={() => link.mutate()} loading={link.isPending} disabled={!data.botAvailable}>
            <Send className="h-4 w-4" /> {t("telegram.linkNow")}
          </Button>
          {!data.botAvailable && <p className="text-xs text-[var(--text-muted)]">{t("telegram.notConfigured")}</p>}
        </div>
      )}
    </div>
  );
}
