/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertCircle, Send } from "lucide-react";
import { myRequestsApi } from "@/lib/api";
import { t, useT, type PlainKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Sheet } from "@/components/employee/ui";

// Mobil ilova (features/requests/NoticeSheet) bilan bir xil sabab va muddatlar
const REASONS: [string, PlainKey, string][] = [
  ["TRAFFIC", "reason.traffic", "🚦"],
  ["TRANSPORT", "reason.transport", "🚕"],
  ["FAMILY", "reason.family", "🏠"],
  ["HEALTH", "reason.health", "🩺"],
  ["OTHER", "reason.other", "📝"],
];
const DELAYS = [15, 30, 45, 60, 90, 120, 180];
const delayLabel = (m: number) =>
  m < 60 ? t("fmt.minOnly", { m }) : m % 60 ? t("notice.halfHour", { n: Math.floor(m / 60) }) : t("fmt.hourOnly", { h: m / 60 });

const chip = (on: boolean) => cn(
  "relative flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-2 text-[13px] font-semibold transition active:scale-[.96] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--brand)]",
  on ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-strong)]" : "border-[var(--border)]",
);

/** "Kechikaman" — rahbariyatga tezkor xabar */
export function NoticeSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  useT();
  const qc = useQueryClient();
  const [reason, setReason] = useState<string | null>(null);
  const [delay, setDelay] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const m = useMutation({
    mutationFn: () => myRequestsApi.createNotice({ reason: reason!, delayMinutes: delay!, comment: comment.trim() || undefined }),
    onSuccess: () => {
      toast.success(t("home.noticeSent"), { description: t("home.noticeSentBody") });
      navigator.vibrate?.(12);
      setReason(null); setDelay(null); setComment(""); setErr(null);
      qc.invalidateQueries({ queryKey: ["my-requests"] });
      onClose();
    },
    onError: (e: any) => setErr(e?.response?.data?.message ?? t("common.sendFailed")),
  });

  return (
    <Sheet open={open} onClose={() => !m.isPending && onClose()} title={t("notice.title")}>
      <form className="flex flex-col gap-3.5" noValidate onSubmit={(e) => { e.preventDefault(); if (reason && delay && !m.isPending) { setErr(null); m.mutate(); } }}>
        <p className="text-[13px] leading-snug text-[var(--text-muted)]">{t("notice.subtitle")}</p>
        <fieldset>
          <legend className="mb-1.5 text-[12.5px] font-semibold">{t("notice.reasonLabel")}</legend>
          <div role="radiogroup" aria-label={t("notice.reasonLabel")} className="flex flex-wrap gap-1.5">
            {REASONS.map(([v, k, emoji]) => (
              <label key={v} className={chip(reason === v)}>
                <input type="radio" name="nr" value={v} checked={reason === v} onChange={() => setReason(v)} className="absolute opacity-0" />
                <span aria-hidden>{emoji}</span>{t(k)}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-1.5 text-[12.5px] font-semibold">{t("notice.delayLabel")}</legend>
          <div role="radiogroup" aria-label={t("notice.delayLabel")} className="flex flex-wrap gap-1.5">
            {DELAYS.map((v) => (
              <label key={v} className={chip(delay === v)}>
                <input type="radio" name="nd" value={v} checked={delay === v} onChange={() => setDelay(v)} className="absolute opacity-0" />{delayLabel(v)}
              </label>
            ))}
          </div>
        </fieldset>
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={300} placeholder={t("notice.noteHint")} aria-label={t("notice.noteHint")}
          className="input-field !h-[70px] resize-none py-2.5 text-sm font-normal" />
        {err && <p role="alert" className="flex items-center gap-1.5 text-[12.5px] text-[var(--danger-strong)]"><AlertCircle className="h-[15px] w-[15px]" />{err}</p>}
        <button type="submit" disabled={!reason || !delay || m.isPending} className="flex h-[52px] items-center justify-center gap-2 rounded-[16px] bg-[var(--brand)] text-[15px] font-semibold text-white disabled:opacity-60">
          {m.isPending ? <span className="h-[18px] w-[18px] animate-spin rounded-full border-[2.5px] border-white/35 border-t-white" /> : <Send className="h-[18px] w-[18px]" />}
          {t(m.isPending ? "w.sending" : "notice.submit")}
        </button>
      </form>
    </Sheet>
  );
}
