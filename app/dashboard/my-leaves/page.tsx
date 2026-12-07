/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState, useRef, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import {
  Plus, CalendarDays, Clock, CheckCircle2, XCircle,
  Loader2, ChevronDown, X, Sparkles, Umbrella,
  Calendar as CalendarIcon,
} from "lucide-react";
import { leaveApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import dayjs from "dayjs";
import "dayjs/locale/uz-latn";
import { useAuthStore } from "@/stores/auth";
import { EmployeeScreen } from "@/components/employee/EmployeeScreen";
dayjs.locale("uz-latn");

// ─── Konstantalar ─────────────────────────────────────────────────────────────

const LEAVE_TYPES = [
  { value: "VACATION",  label: "Yillik ta'til",     emoji: "🏖", color: "text-[var(--brand-strong)] bg-[var(--brand-soft)] border-[var(--brand-soft)]" },
  { value: "SICK",      label: "Kasallik",           emoji: "🤒", color: "text-[var(--danger-strong)] bg-[var(--danger-soft)] border-[var(--danger-soft)]" },
  { value: "PERSONAL",  label: "Shaxsiy sabab",      emoji: "🏠", color: "text-[var(--warning-strong)] bg-[var(--warning-soft)] border-[var(--warning-soft)]" },
  { value: "MATERNITY", label: "Tug'ruq ta'tili",    emoji: "🤱", color: "text-[var(--brand-strong)] bg-[var(--brand-soft)] border-[var(--brand-soft)]" },
  { value: "UNPAID",    label: "Haqsiz ta'til",      emoji: "📋", color: "text-[var(--text-muted)] bg-[var(--bg-soft)] border-[var(--border)]" },
];

const STATUS_CONFIG: Record<string, { label: string; cls: string; icon: any }> = {
  PENDING:   { label: "Kutilmoqda", cls: "bg-[var(--warning-soft)] text-[var(--warning-strong)] border-[var(--warning-soft)]",   icon: Clock },
  APPROVED:  { label: "Tasdiqlandi", cls: "bg-[var(--success-soft)] text-[var(--success-strong)] border-[var(--success-soft)]", icon: CheckCircle2 },
  REJECTED:  { label: "Rad etildi", cls: "bg-[var(--danger-soft)] text-[var(--danger-strong)] border-[var(--danger-soft)]",      icon: XCircle },
  CANCELLED: { label: "Bekor qilindi", cls: "bg-[var(--bg-soft)] text-[var(--text-muted)] border-[var(--border)]",   icon: X },
};

function leaveTypeConfig(type: string) {
  return LEAVE_TYPES.find((t) => t.value === type) ?? { label: type, emoji: "📋", color: "text-[var(--text-muted)] bg-[var(--bg-soft)] border-[var(--border)]" };
}

function formatDate(d: string | Date) {
  return dayjs(d).format("DD.MM.YYYY");
}

// ─── Yangi so'rov formasi (Modal) ─────────────────────────────────────────────

function NewLeaveForm({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    type:      "VACATION",
    startDate: "",
    endDate:   "",
    reason:    "",
  });
  const [error, setError] = useState<string | null>(null);
  const [isOpenSelect, setIsOpenSelect] = useState(false);

  const mutation = useMutation({
    mutationFn: () => leaveApi.create(form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-leaves"] });
      onClose();
    },
    onError: (e: any) => {
      setError(e?.response?.data?.message ?? "Xatolik yuz berdi");
    },
  });

  const daysCount =
    form.startDate && form.endDate
      ? dayjs(form.endDate).diff(dayjs(form.startDate), "day") + 1
      : 0;

  const canSubmit =
    !mutation.isPending &&
    form.type &&
    form.startDate &&
    form.endDate &&
    daysCount > 0 &&
    daysCount <= 365;

  const selectedType = LEAVE_TYPES.find((t) => t.value === form.type) ?? LEAVE_TYPES[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
      {/* Qat'iy dark ranglar berildi, shunda tema o'zgarsa ham fon va yozuvlar o'zgarmaydi */}
      <div className="w-full max-w-lg max-h-[85vh] flex flex-col rounded-[2rem] bg-[var(--bg-soft)] border border-[var(--brand-soft)] p-5 sm:p-6 relative overflow-y-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border)] flex-shrink-0">
          <div>
            <span className="text-[10px] font-bold text-[var(--brand-strong)] uppercase tracking-widest">
              ARIZA TOPSHIRISH
            </span>
            <h2 className="text-lg font-semibold text-white tracking-tight">Yangi ta&apos;til so&apos;rovi</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-[var(--text-muted)] hover:text-white hover:bg-[var(--bg-soft)] transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3.5 py-4">
          {/* Ta'til turi (Custom dropdown) */}
          <div className="space-y-1.5 relative">
            <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">Ta&apos;til turi</label>
            <button
              type="button"
              onClick={() => setIsOpenSelect(!isOpenSelect)}
              className="w-full flex items-center justify-between bg-[var(--bg-soft)] border border-[var(--border)] hover:border-[var(--brand-soft)] rounded-2xl px-4 py-3 text-sm font-semibold text-white transition-all"
            >
              <span className="flex items-center gap-2.5">
                <span className="text-base">{selectedType.emoji}</span>
                <span>{selectedType.label}</span>
              </span>
              <ChevronDown className={cn("w-4 h-4 text-[var(--brand-strong)] transition-transform", isOpenSelect && "rotate-180")} />
            </button>

            {isOpenSelect && (
              <div className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-[var(--bg-soft)] border border-[var(--border)] rounded-2xl p-1.5 space-y-1">
                {LEAVE_TYPES.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => {
                      setForm({ ...form, type: t.value });
                      setIsOpenSelect(false);
                    }}
                    className={cn(
                      "w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-left transition-all",
                      form.type === t.value ? "bg-[var(--brand)] text-white" : "text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-white"
                    )}
                  >
                    <span className="text-base">{t.emoji}</span>
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Sanalar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">Boshlanish sanasi</label>
              <input
  type="date"
  value={form.startDate}
  min={dayjs().format("YYYY-MM-DD")}
  onChange={(e) => setForm({ ...form, startDate: e.target.value })}
  style={{ colorScheme: 'dark' }}
  className="w-full bg-[var(--bg-soft)] border border-[var(--border)] hover:border-[var(--brand-soft)] rounded-2xl px-4 py-3 text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-[var(--brand)] block appearance-none min-h-[46px]"
/>
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">Tugash sanasi</label>
              <input
  type="date"
  value={form.endDate}
  min={form.startDate || dayjs().format("YYYY-MM-DD")}
  onChange={(e) => setForm({ ...form, endDate: e.target.value })}
  style={{ colorScheme: 'dark' }}
  className="w-full bg-[var(--bg-soft)] border border-[var(--border)] hover:border-[var(--brand-soft)] rounded-2xl px-4 py-3 text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-[var(--brand)] block appearance-none min-h-[46px]"
/>
            </div>
          </div>

          {/* Kunlar soni badge */}
          {daysCount > 0 && (
            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-[var(--brand-soft)] border border-[var(--brand-soft)] text-[var(--brand-strong)]">
              <span className="text-xs font-bold">Tanlangan davomiyligi:</span>
              <span className="text-xs font-semibold text-[var(--brand-strong)] bg-[var(--brand-soft)] px-2.5 py-1 rounded-xl">
                {daysCount} kun
              </span>
            </div>
          )}

          {/* Sabab */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider flex justify-between">
              <span>Izoh yoki sabab</span>
              <span className="text-[10px] text-[var(--brand-strong)] font-normal">ixtiyoriy</span>
            </label>
            <textarea
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              rows={2}
              placeholder="Qisqacha izoh kiriting..."
              className="w-full resize-none bg-[var(--bg-soft)] border border-[var(--border)] hover:border-[var(--brand-soft)] rounded-2xl p-3.5 text-sm text-white placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]"
            />
          </div>

          {/* Xato xabari */}
          {error && (
            <div className="rounded-2xl border border-[var(--danger-soft)] bg-[var(--danger-soft)] p-3 text-xs font-semibold text-[var(--danger-strong)]">
              {error}
            </div>
          )}
        </div>

        {/* Tugmalar */}
        <div className="flex items-center gap-2.5 pt-3 border-t border-[var(--border)] flex-shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-3 rounded-2xl text-xs font-bold bg-[var(--bg-soft)] hover:bg-[var(--bg-soft)] text-[var(--text-muted)] transition-all"
          >
            Bekor qilish
          </button>
          
          <button
            onClick={() => mutation.mutate()}
            disabled={!canSubmit}
            className={cn(
              "flex-1 py-3 rounded-2xl text-xs font-semibold flex items-center justify-center gap-2 transition-all",
              canSubmit
                ? "bg-gradient-to-r from-[var(--brand)] to-[var(--brand)] hover:from-[var(--brand)] hover:to-[var(--brand)] text-white shadow-lg "
                : "bg-[var(--bg-soft)] text-[var(--text-muted)] cursor-not-allowed border border-[var(--border)]"
            )}
          >
            {mutation.isPending ? (
              <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Yuborilmoqda...</>
            ) : (
              <><Sparkles className="w-3.5 h-3.5 text-[var(--brand-strong)]" /> So&apos;rov yuborish</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── So'rov kartochkasi ────────────────────────────────────────────────────────

function LeaveCard({
  leave,
  onCancel,
  highlighted,
}: {
  leave: any;
  onCancel: (id: string) => void;
  highlighted?: boolean;
}) {
  const st = STATUS_CONFIG[leave.status] ?? STATUS_CONFIG.PENDING;
  const StIcon = st.icon;
  const tp = leaveTypeConfig(leave.type);
  const ref = useRef<HTMLDivElement>(null);
  // Ring bir necha soniyadan keyin o'chib ketishi uchun — animate-pulse-once
  // kabi maxsus Tailwind klassiga tayanmaymiz, chunki loyihada e'lon qilinmagan
  const [showRing, setShowRing] = useState(!!highlighted);

  useEffect(() => {
    if (!highlighted || !ref.current) return;
    ref.current.scrollIntoView({ behavior: "smooth", block: "center" });
    setShowRing(true);
    const t = setTimeout(() => setShowRing(false), 3000);
    return () => clearTimeout(t);
  }, [highlighted]);

  return (
    <div
      ref={ref}
      className={cn(
        "rounded-[22px] bg-[var(--bg-card)] border border-[var(--border)] p-5 space-y-4 hover:border-[var(--brand-soft)] transition-all duration-500",
        showRing && "ring-2 ring-[var(--brand)] border-[var(--brand-soft)]"
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center text-2xl border", tp.color)}>
            {tp.emoji}
          </div>
          <div>
            <h4 className="font-bold text-sm text-[var(--text-primary)]">{tp.label}</h4>
            <p className="text-xs font-medium text-[var(--text-muted)] mt-0.5">
              {formatDate(leave.startDate)} – {formatDate(leave.endDate)}
              <span className="ml-2 font-mono font-bold text-[var(--brand-strong)]">({leave.daysCount} kun)</span>
            </p>
          </div>
        </div>

        <span className={cn("inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border", st.cls)}>
          <StIcon className="w-3.5 h-3.5" />
          {st.label}
        </span>
      </div>

      {/* Sabab */}
      {leave.reason && (
        <div className="text-xs text-[var(--text-muted)] bg-[var(--bg-main)] rounded-2xl p-3 border border-[var(--border)]">
          <span className="font-bold text-[var(--text-primary)]">Izoh:</span> {leave.reason}
        </div>
      )}

      {/* Rahbar izohi */}
      {leave.reviewNote && (
        <div className={cn(
          "text-xs rounded-2xl p-3 border font-medium",
          leave.status === "APPROVED"
            ? "text-[var(--success-strong)] bg-[var(--success-soft)] border-[var(--success-soft)]"
            : "text-[var(--danger-strong)] bg-[var(--danger-soft)] border-[var(--danger-soft)]",
        )}>
          <span className="font-bold">Rahbar izohi:</span> {leave.reviewNote}
        </div>
      )}

      {/* Pastki qism & Bekor qilish */}
      <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
        <span className="text-[11px] font-medium text-[var(--text-muted)]">
          Yuborildi: {dayjs(leave.createdAt).format("DD.MM.YYYY HH:mm")}
        </span>

        {leave.status === "PENDING" && (
          <button
            onClick={() => onCancel(leave.id)}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[var(--danger-soft)] hover:bg-[var(--danger-soft)] text-[var(--danger-strong)] border border-[var(--danger-soft)] transition-all"
          >
            Bekor qilish
          </button>
        )}
      </div>
    </div>
  );
}

// ─── ASOSIY SAHIFA ────────────────────────────────────────────────────────────

export default function MyLeavesPage() {
  const { user } = useAuthStore();
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const searchParams = useSearchParams();
  const highlightId = searchParams.get("highlight");
  // Default filter "ALL" bo'lgani uchun bildirishnomadan kelgan so'rov
  // qaysi statusda bo'lishidan qat'i nazar ro'yxatda topiladi
  const [filter, setFilter] = useState("ALL");

  const empName = user?.employee?.fullName ?? user?.username ?? "Xodim";

  const { data, isLoading } = useQuery({
    queryKey: ["my-leaves", filter],
    queryFn: () => leaveApi.my({ status: filter, limit: 50 }),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => leaveApi.cancel(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-leaves"] }),
  });

  const records: any[] = data?.records ?? [];

  const FILTERS = [
    { value: "ALL", label: "Barchasi" },
    { value: "PENDING", label: "Kutilmoqda" },
    { value: "APPROVED", label: "Tasdiqlangan" },
    { value: "REJECTED", label: "Rad etilgan" },
    { value: "CANCELLED", label: "Bekor qilingan" },
  ];

  return (
    <EmployeeScreen
      title="Ta'til so'rovlari"
      subtitle={`${empName} · Ta'til va ruxsatnomalarni boshqarish`}
      className="pb-16"
    >

      <div className="max-w-4xl mx-auto px-4 lg:px-6 pt-2 sm:pt-6 space-y-4 sm:space-y-6">
        {/* Modal */}
        {showForm && <NewLeaveForm onClose={() => setShowForm(false)} />}

        {/* Header Panel */}
        <div className="ci-banner relative overflow-hidden rounded-[22px] bg-gradient-to-r from-[var(--brand-soft)] via-[var(--brand-soft)] to-[var(--bg-card)] border p-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 relative z-10">
            <div>
              <div className="flex items-center gap-2 text-[var(--brand-strong)] text-xs font-bold uppercase tracking-wider mb-1">
                <Sparkles className="w-3.5 h-3.5" /> Xodim imkoniyatlari
              </div>
              <h1 className="text-2xl font-semibold text-[var(--text-primary)] tracking-tight">
                Ta&apos;til so&apos;rovlari
              </h1>
              <p className="text-xs font-medium text-[var(--text-muted)] mt-0.5">
                Yillik va boshqa turdagi ta&apos;tillar uchun so&apos;rovlar yuboring va ularning holatini kuzatib boring.
              </p>
            </div>

            <button
              onClick={() => setShowForm(true)}
              className="flex items-center gap-2 px-5 py-3 rounded-2xl text-sm font-bold bg-[var(--brand)] hover:bg-[var(--brand)] text-white transition-all shadow-lg flex-shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Yangi so&apos;rov</span>
            </button>
          </div>
        </div>

        {/* Statistika Kartalari: Birinchisi uzun, pastdagilar mobil va desktopda yonma-yon (grid-cols-2) */}
        <div className="space-y-4">
          {/* Uzun karta: Jami so'rovlar */}
          <div className="relative overflow-hidden rounded-[22px] bg-[var(--bg-card)] border border-[var(--border)] p-5 shadow-sm">
            <div className="absolute inset-0 bg-gradient-to-b from-[var(--brand-soft)] to-[var(--brand-soft)] opacity-50 pointer-events-none" />
            <div className="relative z-10 flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-[var(--text-muted)]">Jami so&apos;rovlar</span>
              <div className="p-2.5 rounded-2xl bg-[var(--bg-hover)] border border-[var(--border)] text-[var(--brand-strong)]">
                <CalendarDays className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-semibold text-[var(--text-primary)] tracking-tight">{data?.total ?? 0}</p>
          </div>

          {/* Pastdagi ikkita karta mobil va desktopda yonma-yon */}
          <div className="grid grid-cols-2 gap-4">
            {[
              { label: "Tasdiqlangan", value: records.filter(r => r.status === "APPROVED").length, icon: CheckCircle2, color: "text-[var(--success-strong)]", gradient: "from-[var(--success-soft)] to-[var(--success-soft)]" },
              { label: "Kutilayotgan", value: records.filter(r => r.status === "PENDING").length, icon: Clock, color: "text-[var(--warning-strong)]", gradient: "from-[var(--warning-soft)] to-[var(--warning-soft)]" },
            ].map((s) => (
              <div key={s.label} className="relative overflow-hidden rounded-[22px] bg-[var(--bg-card)] border border-[var(--border)] p-5 shadow-sm">
                <div className={cn("absolute inset-0 bg-gradient-to-b opacity-50 pointer-events-none", s.gradient)} />
                <div className="relative z-10 flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-[var(--text-muted)] truncate">{s.label}</span>
                  <div className={cn("p-2.5 rounded-2xl bg-[var(--bg-hover)] border border-[var(--border)] flex-shrink-0", s.color)}>
                    <s.icon className="w-4 h-4" />
                  </div>
                </div>
                <p className="text-2xl font-semibold text-[var(--text-primary)] tracking-tight">{s.value}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setFilter(f.value)}
              className={cn(
                "flex-shrink-0 px-4 py-2 rounded-2xl text-xs font-bold transition-all border",
                filter === f.value
                  ? "bg-[var(--brand)] text-white border-[var(--brand)] shadow-lg "
                  : "bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-primary)] border-[var(--border)]",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Content List */}
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="rounded-[22px] card p-5 h-32 animate-pulse bg-[var(--bg-hover)] border border-[var(--border)]" />
            ))}
          </div>
        ) : records.length === 0 ? (
          <div className="rounded-[22px] bg-[var(--bg-card)] border border-[var(--border)] p-12 text-center space-y-3">
            <div className="w-16 h-16 rounded-[22px] bg-[var(--brand-soft)] text-[var(--brand-strong)] flex items-center justify-center mx-auto border border-[var(--brand-soft)]">
              <Umbrella className="w-8 h-8" />
            </div>
            <h3 className="font-bold text-base text-[var(--text-primary)]">So&apos;rovlar topilmadi</h3>
            <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
              Sizda hali bu filtr bo&apos;yicha ta&apos;til so&apos;rovlari mavjud emas. Yangi ariza yuborish uchun tugmani bosing.
            </p>
            <button
              onClick={() => setShowForm(true)}
              className="mt-2 inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold bg-[var(--brand-soft)] text-[var(--brand-strong)] hover:bg-[var(--brand-soft)] border border-[var(--brand-soft)] transition-all"
            >
              <Plus className="w-4 h-4" /> Birinchi so&apos;rovni yaratish
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {records.map((leave) => (
              <LeaveCard
                key={leave.id}
                leave={leave}
                onCancel={(id) => cancelMutation.mutate(id)}
                highlighted={leave.id === highlightId}
              />
            ))}
          </div>
        )}
      </div>
    </EmployeeScreen>
  );
}
