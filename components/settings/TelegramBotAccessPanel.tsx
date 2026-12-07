"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronRight, Search, Send, UserMinus } from "lucide-react";
import { cn, getAvatarColor, getInitials } from "@/lib/utils";
import { employeesApi, telegramApi } from "@/lib/api";
import { useConfirmation } from "@/components/ui";

/**
 * HR Telegram botga kim ulana olishini boshqarish (2026-09-23).
 *
 * Ulanish endi faqat Telegram tasdiqlagan raqam ("📱 Raqamni ulashish")
 * orqali va faqat shu ro'yxatdagi xodimlar uchun ishlaydi.
 *
 * - DIRECTOR/ADMIN: `hospitalId` yuborilmaydi — backend JWT'dan oladi.
 * - SUPER_ADMIN/ASSISTANT_ADMIN: tanlangan muassasa `hospitalId` sifatida.
 */
interface EmployeeHit {
  id: string;
  fullName: string;
  phone: string | null;
  position?: { name: string } | null;
}

type ApiError = { response?: { data?: { message?: string } } };

export function TelegramBotAccessPanel({
  hospitalId,
  sendHospitalId,
  bare = false,
}: {
  hospitalId?: string;
  sendHospitalId: boolean;
  // bare — kartasiz, sarlavhasiz (Telegram sahifasidagi muassasa qatori ichida)
  bare?: boolean;
}) {
  const qc = useQueryClient();
  const { confirm } = useConfirmation();
  const [search, setSearch] = useState("");
  const scopeId = sendHospitalId ? hospitalId : undefined;
  const queryKey = ["telegram-bot-access", hospitalId];

  const { data, isLoading } = useQuery({
    queryKey,
    queryFn: () => telegramApi.botAccess(scopeId),
    enabled: !!hospitalId,
    staleTime: 30_000,
  });

  const term = search.trim();
  const { data: found = [], isFetching: searching } = useQuery({
    queryKey: ["telegram-bot-access-search", hospitalId, term],
    queryFn: () =>
      employeesApi
        .list({ search: term, limit: 8, ...(scopeId ? { targetHospitalId: scopeId } : {}) })
        .then((r: { data?: unknown }) =>
          Array.isArray(r?.data) ? (r.data as EmployeeHit[]) : [],
        ),
    enabled: !!hospitalId && term.length >= 2,
    staleTime: 15_000,
  });

  const onError = (e: ApiError) =>
    toast.error(e?.response?.data?.message || "Xatolik yuz berdi");

  const setMut = useMutation({
    mutationFn: ({ employeeId, enabled }: { employeeId: string; enabled: boolean }) =>
      telegramApi.setBotAccess(employeeId, enabled, scopeId),
    onSuccess: (_r, v) => {
      qc.invalidateQueries({ queryKey });
      qc.invalidateQueries({ queryKey: ["telegram-subscriptions"] });
      toast.success(v.enabled ? "Ruxsat berildi" : "Ruxsat olib tashlandi");
      if (v.enabled) setSearch("");
    },
    onError,
  });

  const revokeMut = useMutation({
    mutationFn: (subscriptionId: string) => telegramApi.revokeBotChat(subscriptionId, scopeId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey });
      qc.invalidateQueries({ queryKey: ["telegram-subscriptions"] });
      toast.success("Chat uzildi");
    },
    onError,
  });

  if (!hospitalId) return null;

  const granted = data?.granted ?? [];
  const activeCount = granted.filter((g) => !g.isFired).length;
  const limit = data?.limit ?? 5;
  const full = activeCount >= limit;
  const grantedIds = new Set(granted.map((g) => g.employeeId));
  const legacyChats = data?.legacyChats ?? [];

  const ava = (n: string) => (
    <span className={cn("grid h-[34px] w-[34px] flex-shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white", getAvatarColor(n))}>{getInitials(n)}</span>
  );

  return (
    <div className={bare ? "flex flex-col gap-3" : "card flex flex-col gap-4 p-5"}>
      {!bare && <div>
        <h2 className="text-lg font-semibold tracking-[-.01em]">Telegram bot ruxsati</h2>
        <p className="mt-[3px] text-[13px] text-[var(--text-muted)]">Ruxsat berilgan rahbarlar botda davomat xabarlari va hisobotlarini oladi. Telegram akkauntidagi raqam xodim kartasidagi raqam bilan bir xil bo‘lishi kerak.</p>
      </div>}
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        {["/start", "Tizimga ulanish", "📱 Raqamni ulashish"].map((x, i) => (
          <span key={x} className="flex items-center gap-2">
            {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />}
            <span className="rounded-[10px] bg-[var(--bg-soft)] px-2.5 py-1.5 font-semibold">{x}</span>
          </span>
        ))}
      </div>
      <div className="flex items-center gap-2.5 text-[12.5px] text-[var(--text-muted)]">
        <span className="tabular-nums">{activeCount} / {limit} o‘rin band</span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-soft)]">
          <i className={cn("block h-full rounded-full transition-[width] duration-500", full ? "bg-[var(--warning)]" : "bg-[var(--brand)]")} style={{ width: `${Math.min(100, (activeCount / limit) * 100)}%` }} />
        </div>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} disabled={full} autoComplete="off" className="input-field !pl-10"
          placeholder={full ? `Limit to‘lgan (${limit} kishi)` : "Xodim ismi yoki telefoni bo‘yicha qidiring"} aria-label="Xodim qidirish" />
        {term.length >= 2 && !full && (
          <div className={cn("max-h-[260px] overflow-auto rounded-[14px] border border-[var(--border)] bg-[var(--bg-card)] p-1.5 shadow-lg", bare ? "mt-1.5" : "absolute inset-x-0 top-[calc(100%+6px)] z-10")}>
            {searching && found.length === 0 ? <p className="p-2 text-[13px] text-[var(--text-muted)]">Qidirilmoqda...</p>
              : found.length === 0 ? <p className="p-2 text-[13px] text-[var(--text-muted)]">Xodim topilmadi</p>
              : found.map((e) => {
                const already = grantedIds.has(e.id);
                const noPhone = (e.phone ?? "").replace(/\D/g, "").length < 9;
                return (
                  <button key={e.id} type="button" disabled={already || noPhone || setMut.isPending} onClick={() => setMut.mutate({ employeeId: e.id, enabled: true })}
                    title={noPhone ? "Avval xodim kartasida telefon raqamini kiriting" : undefined}
                    className="grid w-full grid-cols-[34px_1fr_auto] items-center gap-2.5 rounded-[10px] p-2 text-left hover:bg-[var(--bg-soft)] disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent">
                    {ava(e.fullName)}
                    <span className="min-w-0"><span className="block truncate text-sm">{e.fullName}</span><small className="block truncate text-xs text-[var(--text-muted)]">{e.position?.name ?? "—"} · {e.phone || "telefon kiritilmagan"}</small></span>
                    <small className="text-xs font-semibold text-[var(--text-muted)]">{already ? "Qo‘shilgan" : noPhone ? "Telefon yo‘q" : "Qo‘shish"}</small>
                  </button>
                );
              })}
          </div>
        )}
      </div>

      {isLoading ? (
        [1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-[12px] bg-[var(--bg-soft)]" />)
      ) : granted.length === 0 ? (
        <div className="flex flex-col items-center px-5 py-10 text-center text-[13px] text-[var(--text-muted)]"><Send className="mb-2 h-8 w-8 opacity-60" />Hali hech kimga ruxsat berilmagan</div>
      ) : (
        <div className="flex flex-col">
          {granted.map((g) => {
            const linked = g.linkedChats.length > 0;
            const pill = g.isFired ? ["Ishdan bo‘shagan", "bg-[var(--danger-soft)] text-[var(--danger-strong)]"]
              : !g.hasValidPhone ? ["Raqam noto‘g‘ri", "bg-[var(--warning-soft)] text-[var(--warning-strong)]"]
              : linked ? [`Ulangan${g.linkedChats[0].username ? ` · @${g.linkedChats[0].username}` : ""}`, "bg-[var(--success-soft)] text-[var(--success-strong)]"]
              : ["Hali ulanmagan", "bg-[var(--warning-soft)] text-[var(--warning-strong)]"];
            return (
              <div key={g.employeeId} className="grid grid-cols-[34px_minmax(0,1fr)_auto_auto] items-center gap-3 border-t border-[var(--border)] px-1 py-2.5 first:border-t-0">
                {ava(g.fullName)}
                <div className="min-w-0">
                  <b className="block truncate text-[13.5px] font-semibold">{g.fullName}{g.position && <span className="font-normal text-[var(--text-muted)]"> · {g.position}</span>}</b>
                  <small className="block truncate text-xs text-[var(--text-muted)]">{g.hasValidPhone ? g.phone : "Xodim kartasida telefon raqamini to‘g‘rilang"}</small>
                </div>
                <span className={cn("max-w-[180px] truncate whitespace-nowrap rounded-full px-[9px] py-[3px] text-[11.5px] font-semibold", pill[1])}>{pill[0]}</span>
                <button type="button" disabled={setMut.isPending} title="Ruxsatni olib tashlash" aria-label={`${g.fullName} ruxsatini olib tashlash`}
                  className="grid h-8 w-8 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger-strong)]"
                  onClick={() => void confirm({ title: "Ruxsat olib tashlansinmi?", description: `${g.fullName} botdan uziladi va qayta ulana olmaydi.`, confirmLabel: "Olib tashlash", tone: "danger" })
                    .then((ok) => ok && setMut.mutate({ employeeId: g.employeeId, enabled: false }))}>
                  <UserMinus className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {legacyChats.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-[var(--border)] pt-4">
          <p className="text-[13px] font-semibold">Eski usulda ulangan chatlar ({legacyChats.length})</p>
          <p className="text-xs text-[var(--text-muted)]">Bular raqam tasdiqlanmasdan ulangan, kimga tegishli ekani noma’lum. Tanimagan chatni uzing.</p>
          {legacyChats.map((c) => (
            <div key={c.id} className="flex items-center gap-3 rounded-[14px] border border-[var(--border)] px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{c.username ? `@${c.username}` : "Nomsiz chat"}</p>
                <p className="text-xs text-[var(--text-muted)]">{new Date(c.createdAt).toLocaleDateString("uz-UZ")} dan beri</p>
              </div>
              <button type="button" disabled={revokeMut.isPending} className="btn-secondary !min-h-8 !px-2.5 !text-xs"
                onClick={() => void confirm({ title: "Chat uzilsinmi?", description: "Bu chat davomat xabarlarini olishni to‘xtatadi.", confirmLabel: "Uzish", tone: "danger" }).then((ok) => ok && revokeMut.mutate(c.id))}>
                Uzish
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
