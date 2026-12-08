/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { t, useT } from "@/lib/i18n";

import { GenerateModal } from "@/components/schedules/GenerateModal";
import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { schedulesApi, employeesApi, shiftsApi, departmentsApi, schedulePlanningApi } from "@/lib/api";
import { Topbar } from "@/components/layout/Topbar";
import { cn } from "@/lib/utils";
import {
  ChevronLeft, ChevronRight, X, Edit3, Check, Clock, Sun, Moon,
  Plus, Edit2, Trash2, Search, Copy, Upload, FileSpreadsheet,
  Calendar, Users, UserCheck, UserX, Sparkles, AlertCircle, Lock, SunMoon, Timer, Utensils
} from "lucide-react";
import dayjs from "dayjs";
import { useForm } from "react-hook-form";
import { useAuthStore } from "@/stores/auth";
import { PostSchedulePlanner } from "@/components/schedules/PostSchedulePlanner";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/FormControls";
import { Surface } from "@/components/ui/Surface";
import { StatePanel } from "@/components/ui/StatePanel";
import { ConfirmDialog } from "@/components/ui/Dialog";

// ─── Sana kaliti keshi ──────────────────────────────────────────────────────
// Backend ISO sana qaytaradi; jadval kalitlari "YYYY-MM-DD" ko'rinishida.
// Bir oyda ~31 xil qiymat bo'lgani uchun natijani keshlaymiz — bu dayjs
// chaqiruvlarini ~10 000 dan ~31 taga tushiradi. Semantika o'zgarmaydi.
const dateKeyCache = new Map<string, string>();
function toDateKey(raw: string | Date): string {
  const s = String(raw);
  let key = dateKeyCache.get(s);
  if (key === undefined) {
    key = dayjs(s).format("YYYY-MM-DD");
    dateKeyCache.set(s, key);
  }
  return key;
}

// ─── Shift Duration Calc ───────────────────────────────────────────────────
function calcDuration(start: string, end: string, overnight: boolean): number {
  if (!start || !end) return 0;
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  let mins = (eh * 60 + em) - (sh * 60 + sm);
  if (overnight || mins <= 0) mins += 24 * 60;
  return Math.round(mins / 60);
}

// ─── Shift Modal ─────────────────────────────────────────────────────────────
type ShiftForm = {
  name: string;
  type: "DAYTIME" | "NIGHTTIME" | "CUSTOM";
  startTime: string;
  endTime: string;
  graceMinutes: number;
  lunchStart: string;
  lunchEnd: string;
  lunchGraceMin: number;
};

function ShiftModal({ open, onClose, shift, targetHospitalId }: {
  open: boolean; onClose: () => void; shift?: any; targetHospitalId?: string;
}) {
  useT();
  const qc = useQueryClient();
  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm<ShiftForm>();
  const params = targetHospitalId ? { targetHospitalId } : undefined;

  const startTime = watch("startTime", "08:00");
  const endTime = watch("endTime", "17:00");

  const isOvernight = useMemo(() => {
    if (!startTime || !endTime) return false;
    const [sh, sm] = startTime.split(":").map(Number);
    const [eh, em] = endTime.split(":").map(Number);
    return (eh * 60 + em) < (sh * 60 + sm);
  }, [startTime, endTime]);

  const durationH = useMemo(() => startTime && endTime ? calcDuration(startTime, endTime, isOvernight) : 0, [startTime, endTime, isOvernight]);

  useEffect(() => {
    if (shift) {
      reset({
        name: shift.name, type: shift.type, startTime: shift.startTime, endTime: shift.endTime,
        graceMinutes: shift.graceMinutes ?? 15,
        lunchStart: shift.lunchStart ?? "", lunchEnd: shift.lunchEnd ?? "", lunchGraceMin: shift.lunchGraceMin ?? 10,
      });
    } else {
      reset({ name: "", type: "DAYTIME", startTime: "08:00", endTime: "17:00", graceMinutes: 15, lunchStart: "", lunchEnd: "", lunchGraceMin: 10 });
    }
  }, [shift, open, reset]);

  const mutation = useMutation({
    mutationFn: (data: ShiftForm) => {
      const payload = {
        ...data,
        durationH,
        isOvernight,
        graceMinutes: Number(data.graceMinutes),
        lunchStart: data.lunchStart || null,
        lunchEnd: data.lunchEnd || null,
        lunchGraceMin: Number(data.lunchGraceMin) || 10,
      };
      return shift ? shiftsApi.update(shift.id, payload, params) : shiftsApi.create(payload, params);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["shifts"] });
      toast.success(t(shift ? "m.sh.updated" : "m.sh.added"));
      onClose();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || t("m.err")),
  });

  if (!open) return null;

  return (
    <div className="ui-dialog-backdrop">
      <div className="ui-dialog-panel max-w-md space-y-5">
        <div className="flex items-center justify-between border-b border-[var(--border)] dark:border-white/5 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-strong)]">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {t(shift ? "m.sh.edit" : "m.sh.new")}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">{t("m.sh.params")}</p>
            </div>
          </div>
          <button onClick={onClose} className="btn-ghost min-h-9 p-2" aria-label={t("m.closeWin")}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">{t("m.sh.name")}</label>
            <input {...register("name", { required: t("m.sh.nameReq") })} className="input-field text-xs" placeholder={t("m.sh.namePh")} />
            {errors.name && <p className="text-xs text-[var(--danger-strong)] mt-1">{errors.name.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">{t("m.sh.type")}</label>
            <select {...register("type", { required: true })} className="input-field text-xs">
              <option value="DAYTIME">{t("m.sh.tDay")}</option>
              <option value="NIGHTTIME">{t("m.sh.tNight")}</option>
              <option value="CUSTOM">{t("m.sh.tCustom")}</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">{t("m.sh.start")}</label>
              <input {...register("startTime", { required: true })} type="time" className="input-field text-xs" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">{t("m.sh.end")}</label>
              <input {...register("endTime", { required: true })} type="time" className="input-field text-xs" />
            </div>
          </div>

          <div className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--bg-soft)] dark:bg-white/[0.02] border border-[var(--border)] dark:border-white/5 text-xs text-[var(--text-primary)]">
            <span className="flex items-center gap-1.5 font-medium">
              {t("m.sh.duration")} <b className="text-[var(--text-primary)] text-sm ml-1">{t("m.sh.hours", { n: durationH })}</b>
            </span>
            {isOvernight && (
              <span className="px-2.5 py-1 rounded-full bg-[var(--warning-soft)] text-[var(--warning-strong)] font-semibold text-[11px] flex items-center gap-1">
                {t("m.sh.nightBadge")}
              </span>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">{t("m.sh.grace")}</label>
            <input {...register("graceMinutes", { min: 0, max: 60 })} type="number" min={0} max={60} className="input-field text-xs" placeholder="15" />
          </div>

          <div className="rounded-xl border border-[var(--border)] dark:border-white/5 p-4 space-y-3 bg-[var(--bg-soft)] dark:bg-white/[0.01]">
            <p className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-2">
              {t("m.sh.lunch")} <span className="text-[var(--text-muted)] font-normal">{t("m.optional")}</span>
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[var(--text-muted)] mb-1">{t("m.sh.lunchStart")}</label>
                <input {...register("lunchStart")} type="time" className="input-field text-xs" />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--text-muted)] mb-1">{t("m.sh.lunchEnd")}</label>
                <input {...register("lunchEnd")} type="time" className="input-field text-xs" />
              </div>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1 text-xs">{t("common.cancel")}</button>
            <button type="submit" disabled={mutation.isPending} className="btn-primary flex-1 text-xs">
              {mutation.isPending ? t("m.saving") : t(shift ? "m.update" : "m.add")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Shifts List View ────────────────────────────────────────────────────────
function ShiftsView({ targetHospitalId }: { targetHospitalId?: string }) {
  useT();
  const qc = useQueryClient();
  const [shiftModal, setShiftModal] = useState<{ open: boolean; shift?: any }>({ open: false });
  const [deleteShift, setDeleteShift] = useState<any>(null);
  const params = targetHospitalId ? { targetHospitalId } : undefined;

  const { data: shifts = [], isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["shifts", targetHospitalId],
    queryFn: () => shiftsApi.list(params),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => shiftsApi.delete(id, params),
    onSuccess: () => { setDeleteShift(null); qc.invalidateQueries({ queryKey: ["shifts"] }); toast.success(t("m.deleted")); },
    onError: (e: any) => toast.error(e?.response?.data?.message || t("m.delFail")),
  });

  const seedMut = useMutation({
    mutationFn: () => shiftsApi.seed(params),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["shifts"] }); toast.success(t("m.sh.defaultsMade")); },
    onError: (e: any) => toast.error(e?.response?.data?.message || t("m.err")),
  });

  return (
    <>
      {/* Dizayn: sarlavha kartasi + smena kartalari to'ri (24 soatlik chiziq bilan) */}
      <div className="card mb-3.5 flex flex-wrap items-center justify-between gap-3 px-[18px] py-4">
        <div className="flex items-center gap-2.5">
          <h3 className="text-base font-semibold">{t("m.sh.list")}</h3>
          <span className="rounded-full bg-[var(--bg-soft)] px-[9px] py-[3px] text-[11.5px] font-semibold tabular-nums text-[var(--text-muted)]">{(shifts as any[]).length}</span>
        </div>
        <Button onClick={() => setShiftModal({ open: true })} size="sm">
          <Plus className="h-4 w-4" /> {t("m.sc.x.newShift")}
        </Button>
      </div>

      {isLoading && <StatePanel kind="loading" title={t("m.sh.loading")} />}

      {isError && !isLoading && (
        <StatePanel
          kind="error"
          title={t("m.sh.loadFail")}
          description={t("m.sh.netRetry")}
          actionLabel={t("common.retry")}
          onAction={() => void refetch()}
          actionLoading={isFetching}
        />
      )}

      {!isLoading && !isError && (shifts as any[]).length === 0 && (
        <StatePanel
          title={t("m.sh.none")}
          description={t("m.sh.noneSub")}
          icon={Clock}
          actionLabel={t("m.sh.makeDefaults")}
          onAction={() => seedMut.mutate()}
          actionLoading={seedMut.isPending}
        />
      )}

      {!isLoading && !isError && (shifts as any[]).length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3.5">
          {(shifts as any[]).map((s, i) => {
            const day = s.type === "DAYTIME", night = s.type === "NIGHTTIME";
            const color = day ? "var(--shift-day)" : night ? "var(--shift-night)" : "var(--success)";
            const toMin = (t?: string) => { const [h, m] = String(t ?? "0:0").split(":").map(Number); return (h || 0) * 60 + (m || 0); };
            const st = toMin(s.startTime), en = toMin(s.endTime);
            const segs: [number, number][] = en > st ? [[st, en]] : en === st ? [[0, 1440]] : [[st, 1440], [0, en]];
            const lunch = s.lunchStart && s.lunchEnd ? toMin(s.lunchEnd) - toMin(s.lunchStart) : 0;
            const gross = (en > st ? en - st : 1440 - st + en) || 1440;
            const net = Math.max(0, gross - (lunch > 0 ? lunch : 0)) / 60;
            return (
              <div key={s.id} className="card oc-row flex flex-col gap-3.5 p-[18px]" style={{ animationDelay: `${i * 50}ms` }}>
                <div className="flex items-center gap-3">
                  <span className={cn("grid h-11 w-11 flex-shrink-0 place-items-center rounded-[14px]",
                    day ? "bg-[var(--shift-day-soft)] text-[var(--shift-day-strong)]" : night ? "bg-[var(--shift-night-soft)] text-[var(--shift-night-strong)]" : "bg-[var(--success-soft)] text-[var(--success-strong)]")}>
                    {day ? <Sun className="h-5 w-5" aria-hidden /> : night ? <Moon className="h-5 w-5" aria-hidden /> : <Clock className="h-5 w-5" aria-hidden />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <b className="block truncate font-semibold">{s.name}</b>
                    <span className="text-[12.5px] text-[var(--text-muted)]">{t(day ? "m.sh.kindDay" : night ? "m.sh.kindNight" : "m.sh.kindCustom")}</span>
                  </div>
                  <button type="button" onClick={() => setShiftModal({ open: true, shift: s })} aria-label={t("m.sh.editA11y", { name: s.name })} className="grid h-[34px] w-[34px] place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]">
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => setDeleteShift(s)} aria-label={t("m.sh.delA11y", { name: s.name })} className="grid h-[34px] w-[34px] place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger-strong)]">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex items-baseline gap-2 text-[26px] font-semibold tabular-nums tracking-tight">
                  {s.startTime?.slice(0, 5)}<span className="text-base text-[var(--text-muted)]">—</span>{s.endTime?.slice(0, 5)}
                  {s.isOvernight ? <sup className="text-xs text-[var(--text-muted)]">+1</sup> : null}
                  <em className="ml-auto text-[12.5px] font-medium not-italic text-[var(--text-muted)]" title={`Umumiy ${s.durationH} soat`}>
                    {String(+net.toFixed(1)).replace(".", ",")} soat sof
                  </em>
                </div>

                <div>
                  <div className="relative h-3 rounded-full bg-[var(--bg-soft)]" aria-hidden>
                    {segs.map(([a, b]) => (
                      <i key={a} className="absolute inset-y-0 rounded-full" style={{ left: `${a / 14.4}%`, width: `${(b - a) / 14.4}%`, background: color }} />
                    ))}
                    {lunch > 0 && (
                      <u className="absolute inset-y-[3px] rounded-[4px] bg-[repeating-linear-gradient(45deg,rgba(255,255,255,.6)_0_3px,transparent_3px_6px)]" style={{ left: `${toMin(s.lunchStart) / 14.4}%`, width: `${lunch / 14.4}%` }} />
                    )}
                  </div>
                  <div className="mt-1 flex justify-between font-mono text-[10.5px] text-[var(--text-muted)]">
                    <span>00</span><span>06</span><span>12</span><span>18</span><span>24</span>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 border-t border-[var(--border)] pt-3 text-[12.5px] text-[var(--text-muted)]">
                  <span className="flex items-center gap-2"><Timer className="h-3.5 w-3.5" aria-hidden />{t("m.sh.graceLabel")} <b className="font-semibold text-[var(--text-primary)]">{t("m.sh.minutes", { n: s.graceMinutes ?? 0 })}</b></span>
                  <span className="flex items-center gap-2"><Utensils className="h-3.5 w-3.5" aria-hidden />{t("m.sh.lunchLabel")} <b className="font-semibold text-[var(--text-primary)]">{s.lunchStart ? `${s.lunchStart.slice(0, 5)}–${s.lunchEnd?.slice(0, 5)}` : t("m.sh.notSet")}</b></span>
                </div>
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => setShiftModal({ open: true })}
            className="flex min-h-[200px] flex-col items-center justify-center gap-2 rounded-[var(--radius-card)] border-2 border-dashed border-[var(--border-hover)] text-[13.5px] font-semibold text-[var(--text-muted)] transition-colors hover:border-[var(--brand)] hover:bg-[var(--brand-soft)] hover:text-[var(--brand-strong)]"
          >
            <Plus className="h-6 w-6" aria-hidden /> {t("m.sc.x.createShift")}
          </button>
        </div>
      )}

      <ShiftModal
        open={shiftModal.open}
        onClose={() => setShiftModal({ open: false })}
        shift={shiftModal.shift}
        targetHospitalId={targetHospitalId}
      />
      <ConfirmDialog
        open={Boolean(deleteShift)}
        onClose={() => setDeleteShift(null)}
        onConfirm={() => deleteShift && deleteMut.mutate(deleteShift.id)}
        title={t("m.sh.delQ")}
        description={t("m.sh.delBody", { name: deleteShift?.name ?? t("m.sh.selected") })}
        confirmLabel={t("m.delete")}
        tone="danger"
        loading={deleteMut.isPending}
      />
    </>
  );
}

// ─── Cell Badge Component ────────────────────────────────────────────────     
// Ishlamaydigan kunlar uchun qisqa belgilar
const NON_WORKING_BADGE: Record<string, { mark: string; title: string; cls: string }> = {
  DAY_OFF:  { mark: "○", get title() { return t("m.sc.dayOff"); }, cls: "text-[var(--text-muted)]" },
  VACATION: { get mark() { return t("m.sc.markVac"); }, get title() { return t("attendance.vacation"); }, cls: "text-[var(--success-strong)]" },
  SICK:     { get mark() { return t("m.sc.markSick"); }, get title() { return t("leave.sick"); }, cls: "text-[var(--danger-strong)]" },
  HOLIDAY:  { get mark() { return t("m.sc.markHoliday"); }, get title() { return t("schedule.holiday"); }, cls: "text-[var(--brand-strong)]" },
  MATERNITY_LEAVE: { get mark() { return t("m.sc.markMat"); }, get title() { return t("leave.maternity"); }, cls: "text-[var(--accent-strong)]" },
  TRAINING: { get mark() { return t("m.sc.markTrain"); }, get title() { return t("attendance.training"); }, cls: "text-[var(--brand-strong)]" },
  OTHER_ABSENCE: { get mark() { return t("m.sc.markOther"); }, get title() { return t("w.att.other"); }, cls: "text-[var(--warning-strong)]" },
};

function CellBadge({ sch }: { sch?: any }) {
  if (!sch) return <span className="text-[var(--text-muted)] text-xs font-light">—</span>;

  const sourceLock = sch.sourcePlanId ? (
    <span title={t("m.sc.fromPlan")} className="absolute -right-1 -top-1 rounded-full bg-[var(--brand)] p-0.5 text-white shadow-sm">
      <Lock className="h-2 w-2" />
    </span>
  ) : null;

  // Dam olish / ta'til / kasallik / bayram
  const nonWorking = NON_WORKING_BADGE[sch.status as string];
  if (nonWorking) {
    const isUnpaidLeave =
      sch.status === "OTHER_ABSENCE" &&
      String(sch.note ?? "").toLocaleLowerCase("uz").includes("haqsiz");
    return (
      <span className="relative inline-flex min-h-6 min-w-6 items-center justify-center">
        <span
          className={cn("text-[11px] font-semibold", nonWorking.cls)}
          title={sch.note || nonWorking.title}
        >
          {isUnpaidLeave ? "HT" : nonWorking.mark}
        </span>
        {sourceLock}
      </span>
    );
  }

  const type      = sch.shift?.type;
  const startTime = sch.shift?.startTime?.substring(0, 5);
  const endTime   = sch.shift?.endTime?.substring(0, 5);
  // Tungi smen ertangi kunga o'tadimi
  const overnight = sch.shift?.isOvernight === true;

  const label = type === "DAYTIME" ? t("m.sc.markDay") : type === "NIGHTTIME" ? t("m.sc.markNight") : "✓";
  const shiftName =
    t(type === "DAYTIME" ? "m.sc.dayShift" : type === "NIGHTTIME" ? "m.sc.nightShift" : "m.sc.workDay");

  const cls =
    type === "DAYTIME"
      ? "bg-[var(--shift-day-soft)] text-[var(--shift-day-strong)]"
      : type === "NIGHTTIME"
        ? "bg-[var(--shift-night-soft)] text-[var(--shift-night-strong)]"
        : "bg-[var(--success-soft)] text-[var(--success-strong)]";

  return (
    <div
      className={cn(
        "relative inline-flex flex-col items-center justify-center w-full py-1 px-0.5 rounded-[9px] group-hover:scale-105 transition-transform",
        cls
      )}
      title={`${t("m.sc.cellTip", { name: shiftName, from: startTime ?? "?", to: endTime ?? "?" })}${overnight ? t("m.sc.nextDay") : ""}`}
    >
      {sourceLock}
      {/* 1-qator: smen turi */}
      <span className="text-[8px] font-bold leading-none opacity-90">{label}</span>
      {/* 2-qator: kelish vaqti */}
      {startTime && (
        <span className="text-[9px] font-mono font-semibold leading-tight">{startTime}</span>
      )}
      {/* 3-qator: ketish vaqti — Kadr uchun eng muhim qo'shimcha */}
      {endTime && (
        <span className="text-[9px] font-mono leading-tight opacity-70">
          {endTime}{overnight ? <sup className="text-[7px]">+1</sup> : null}
        </span>
      )}
    </div>
  );
}

// ─── Cell Edit Modal ────────────────────────────────────────────────────────
function CellEditModal({
  entry, shifts, onClose,
}: {
  entry: { id: string; status: string; shiftId: string; employeeName: string; date: string } | null;
  shifts: any[];
  onClose: () => void;
}) {
  useT();
  const qc = useQueryClient();
  const [status, setStatus] = useState<string>(entry?.status ?? "WORKING");
  const [shiftId, setShiftId] = useState<string>(entry?.shiftId ?? "");

  useEffect(() => {
    if (entry) {
      setStatus(entry.status);
      setShiftId(entry.shiftId || "");
    }
  }, [entry]);

  const mutation = useMutation({
    mutationFn: () => schedulesApi.update(entry!.id, { status, shiftId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["staff-schedule-paginated"] });
      toast.success(t("m.sc.updated"));
      onClose();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || t("m.err")),
  });

  if (!entry) return null;

  return (
    <div className="ui-dialog-backdrop">
      <div className="ui-dialog-panel max-w-sm space-y-5">
        <div className="flex items-center justify-between border-b border-[var(--border)] dark:border-white/5 pb-4">
          <div>
            <h2 className="font-semibold text-[var(--text-primary)] text-sm">{t("m.sc.editTitle")}</h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">{entry.employeeName} • {dayjs(entry.date).format("DD.MM.YYYY")}</p>
          </div>
          <button onClick={onClose} className="btn-ghost min-h-9 p-2" aria-label={t("m.closeWin")}><X className="w-4 h-4" /></button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)] mb-2">{t("m.sc.dayStatus")}</label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { v: "WORKING", l: t("m.sc.workDay"), icon: "💼" },
                { v: "DAY_OFF", l: t("attendance.dayOff"), icon: "🌴" },
              ].map((s) => (
                <button
                  key={s.v}
                  onClick={() => setStatus(s.v)}
                  className={cn(
                    "flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold transition-all border",
                    status === s.v
                      ? "bg-[var(--brand)] text-white border-[var(--brand)] shadow-md"
                      : "border-[var(--border)] dark:border-white/5 bg-[var(--bg-soft)] dark:bg-white/[0.02] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] dark:hover:bg-white/5 hover:text-[var(--text-primary)]"
                  )}
                >
                  <span>{s.icon}</span>
                  <span>{s.l}</span>
                </button>
              ))}
            </div>
          </div>

          {status === "WORKING" && (
            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">{t("m.sc.pickShift")}</label>
              <Select
                value={shiftId}
                onChange={(e) => setShiftId(e.target.value)}
                className="text-xs"
              >
                <option value="">{t("m.sc.noShift")}</option>
                {shifts.map((s: any) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({t(s.type === "DAYTIME" ? "m.att.day" : "shift.nightShort")})
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <Button onClick={onClose} variant="secondary" className="flex-1 text-xs">{t("common.cancel")}</Button>
            <Button
              onClick={() => mutation.mutate()}
              loading={mutation.isPending}
              className="flex-1 text-xs"
            >
              <Check className="w-3.5 h-3.5" />
              Saqlash
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Import Modal ───────────────────────────────────────────────────────────
function ImportModal({
  open, onClose, month, year, targetHospitalId, onSuccess,
}: {
  open: boolean; onClose: () => void; month: number; year: number;
  targetHospitalId?: string; onSuccess?: () => void;
}) {
  useT();
  const [file, setFile] = useState<File | null>(null);
  const [importMonth, setImportMonth] = useState(month);
  const [importYear, setImportYear] = useState(year);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  const handleSubmit = async () => {
    if (!file) return;
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("month", String(importMonth));
      fd.append("year", String(importYear));
      const res = await schedulesApi.importXlsx(fd, targetHospitalId ? { targetHospitalId } : undefined);
      setResult(res);
      onSuccess?.();
      toast.success(res?.message || t("m.sc.importOk"));
    } catch (e: any) {
      toast.error(e?.response?.data?.message || t("m.sc.importFail"));
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;
  return (
    <div className="ui-dialog-backdrop">
      <div className="ui-dialog-panel max-w-md space-y-5">
        <div className="flex items-center justify-between border-b border-[var(--border)] dark:border-white/5 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[var(--success-soft)] text-[var(--success-strong)]">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <h2 className="font-semibold text-[var(--text-primary)] text-base">{t("m.sc.importTitle")}</h2>
          </div>
          <button onClick={onClose} className="btn-ghost min-h-9 p-2" aria-label={t("m.closeWin")}><X className="w-4 h-4" /></button>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl bg-[var(--bg-soft)] dark:bg-white/[0.02] p-4 text-xs text-[var(--text-primary)] space-y-1.5 border border-[var(--border)] dark:border-white/5">
            <p className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5 mb-1">
              <AlertCircle className="w-4 h-4 text-[var(--warning-strong)]" /> {t("m.sc.rules")}
            </p>
            <p>• <b>{t("m.sc.ruleA")}</b> {t("m.sc.ruleAText")}</p>
            <p>• <b>{t("m.sc.ruleF")}</b> {t("m.sc.ruleFText")} <code className="text-[var(--success-strong)] font-bold bg-[var(--bg-soft)] dark:bg-white/5 px-1.5 py-0.5 rounded">08:00 16:30</code>)</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">{t("m.month")}</label>
              <Select value={importMonth} onChange={(e) => setImportMonth(+e.target.value)} className="text-xs">
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>{dayjs().month(m - 1).format("MMMM")}</option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">{t("w.year")}</label>
              <Select value={importYear} onChange={(e) => setImportYear(+e.target.value)} className="text-xs">
                {[2025, 2026, 2027].map((y) => <option key={y} value={y}>{y}</option>)}
              </Select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">{t("m.sc.file")}</label>
            <label className={cn(
              "flex flex-col items-center justify-center gap-2.5 p-6 rounded-2xl border-2 border-dashed cursor-pointer transition-all",
              file ? "border-[var(--success-soft)] bg-[var(--success-soft)]" : "border-[var(--border)] dark:border-white/10 hover:border-[var(--brand-soft)] hover:bg-[var(--bg-soft)] dark:hover:bg-white/[0.02]"
            )}>
              <Upload className={cn("w-6 h-6", file ? "text-[var(--success-strong)]" : "text-[var(--text-muted)]")} />
              <span className="text-xs text-center font-medium text-[var(--text-primary)]">
                {file ? file.name : t("m.sc.pickFile")}
              </span>
              <input type="file" accept=".xlsx,.xls,.csv" className="hidden"
                onChange={(e) => { setFile(e.target.files?.[0] ?? null); setResult(null); }} />
            </label>
          </div>

          {result && (
            <div className="rounded-xl bg-[var(--success-soft)] border border-[var(--success-soft)] p-3 text-xs space-y-1">
              <p className="text-[var(--success-strong)] font-semibold flex items-center gap-1.5">
                <Check className="w-4 h-4" /> {t("m.sc.x.imported")}
              </p>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <Button onClick={onClose} variant="secondary" className="flex-1 text-xs">{t("common.cancel")}</Button>
            <Button
              onClick={handleSubmit}
              disabled={!file}
              loading={loading}
              className="flex-1 text-xs"
            >
              <Upload className="w-4 h-4" />
              {t("m.sc.doImport")}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page Component ──────────────────────────────────────────────────
export default function SchedulesPage() {
  useT();
  const [month, setMonth] = useState(dayjs().month() + 1);
  const [year, setYear] = useState(dayjs().year());
  const [deptFilter, setDeptFilter] = useState("");
  const [empSearch, setEmpSearch] = useState("");
  const [debouncedEmpSearch, setDebouncedEmpSearch] = useState("");
  const [scheduleFilter, setScheduleFilter] = useState<"all" | "with" | "without">("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [generateEmpId, setGenerateEmpId] = useState<string | undefined>(undefined);
  const [editEntry, setEditEntry] = useState<any>(null);
  const [view, setView] = useState<"grafik" | "smenlar" | "postlar">("grafik");
  const [rollingOver, setRollingOver] = useState(false);
  const [rolloverConfirmOpen, setRolloverConfirmOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const requestedViewScopeRef = useRef<string | null>(null);

  const { selectedHospital, user } = useAuthStore();
  const targetHospitalId = selectedHospital?.id;
  const qc = useQueryClient();

  const { data: planningConfig } = useQuery({
    queryKey: ["schedule-planning-config", targetHospitalId, user?.hospitalId],
    queryFn: () => schedulePlanningApi.config(targetHospitalId ? { targetHospitalId } : undefined),
    enabled: !!targetHospitalId || !!user?.hospitalId,
  });
  const postCoverageEnabled = planningConfig?.postCoverageEnabled === true;

  useEffect(() => {
    if (!planningConfig) return;

    const scopeKey = `${targetHospitalId ?? user?.hospitalId ?? ""}:${postCoverageEnabled}`;
    if (requestedViewScopeRef.current !== scopeKey) {
      requestedViewScopeRef.current = scopeKey;
      const searchParams = new URLSearchParams(window.location.search);
      const requestedView = searchParams.get("view");
      if (requestedView === "postlar" && postCoverageEnabled) {
        const requestedMonth = Number(searchParams.get("month"));
        const requestedYear = Number(searchParams.get("year"));
        if (Number.isInteger(requestedMonth) && requestedMonth >= 1 && requestedMonth <= 12) {
          setMonth(requestedMonth);
        }
        if (Number.isInteger(requestedYear) && requestedYear >= 2020 && requestedYear <= 2100) {
          setYear(requestedYear);
        }
        setView("postlar");
      }
    }

    if (!postCoverageEnabled) {
      setView((currentView) => currentView === "postlar" ? "grafik" : currentView);
    }
  }, [planningConfig, postCoverageEnabled, targetHospitalId, user?.hospitalId]);

  // Scroll konteyner ref'i Infinite Scroll uchun
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  // Mobil ko'rinishda keyingi sahifani sahifa scrolli yuklaydi
  // (desktopdagi jadval ichidagi onScroll o'rniga)
  const mobileLoadRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setDeptFilter("");
    setEmpSearch("");
    setDebouncedEmpSearch("");
    setScheduleFilter("all");
  }, [targetHospitalId]);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedEmpSearch(empSearch.trim()),
      300,
    );
    return () => window.clearTimeout(timer);
  }, [empSearch]);

  // 1. O'zgarmaydigan statistika (Cards uchun)
  const { data: statsData, isLoading: statsLoading } = useQuery({
    queryKey: ["schedule-statistics", month, year, targetHospitalId],
    queryFn: () => schedulesApi.statisticsSummary({ month, year, ...(targetHospitalId && { targetHospitalId }) }),
  });

 // 2. Sahifalangan (paginated) oylik grafiklar ro'yxati (Infinite Scroll uchun)
 const {
  data: paginatedData, 
  fetchNextPage, 
  hasNextPage, 
  isFetchingNextPage, 
  isLoading: schedLoading,
  isError: schedError,
  isFetching: schedFetching,
  isFetchNextPageError: nextPageError,
  refetch: refetchSchedules,
} = useInfiniteQuery({
  queryKey: [
    'staff-schedule-paginated',
    month,
    year,
    targetHospitalId,
    deptFilter,
    debouncedEmpSearch,
    scheduleFilter,
  ],
  queryFn: ({ pageParam = 1 }) =>
    schedulesApi.monthlyPaginated({
      page: pageParam,
      limit: 30,
      month,
      year,
      ...(targetHospitalId && { targetHospitalId }),
      ...(deptFilter && { departmentId: deptFilter }),
      ...(debouncedEmpSearch && { search: debouncedEmpSearch }),
      scheduleFilter,
    }),
  initialPageParam: 1,
  getNextPageParam: (lastPage, allPages) => {
    if (lastPage?.meta) {
      return lastPage.meta.page < lastPage.meta.totalPages
        ? lastPage.meta.page + 1
        : undefined;
    }
    const items = lastPage?.data ?? [];
    if (items.length < 30) {
      return undefined;
    }
    return allPages.length + 1;
  },
});

  // Infinite scroll hodisasini kuzatish
  useEffect(() => {
    // Keyingi sahifa xato bergan bo'lsa to'xtaymiz — aks holda sentinel
    // ko'rinib turgani uchun har render'da cheksiz so'rov ketardi
    if (!hasNextPage || isFetchingNextPage || nextPageError) return;
    const el = mobileLoadRef.current;
    if (!el) return;

    // Desktopda bu element display:none — hech qachon "intersecting"
    // bo'lmaydi, shuning uchun faqat mobilda ishlaydi.
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) fetchNextPage();
      },
      { rootMargin: "300px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, nextPageError, fetchNextPage]);

  // Katta monitorda birinchi porsiya jadvalni to'ldirmasa, scroll bo'lmaydi va
  // onScroll hech qachon ishlamaydi — bunday holatda keyingi sahifani o'zimiz so'raymiz.
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || el.offsetParent === null) return;
    if (
      hasNextPage &&
      !schedFetching &&
      !nextPageError &&
      el.scrollHeight <= el.clientHeight + 100
    ) {
      fetchNextPage();
    }
  }, [hasNextPage, schedFetching, nextPageError, fetchNextPage, paginatedData]);

  const handleScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
    
    // 100px qolgandayoq keyingi sahifani fetch qilishni boshlaydi
    const isBottom = scrollHeight - scrollTop - clientHeight <= 100;
  
    if (isBottom && hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  };

  // ⚡ Bu ro'yxat FAQAT "Grafik yaratish" modalidagi hodim tanlash uchun kerak.
  // Ilgari sahifa ochilishi bilan 1000 tagacha xodim (bo'lim, lavozim, user
  // bilan birga) yuklanardi — jadval bilan bir vaqtda. Endi modal ochilganda
  // yuklanadi va 5 daqiqa keshda turadi.
  const { data: employeesResp } = useQuery({
    queryKey: ["employees-all", targetHospitalId],
    queryFn: () => employeesApi.list({ limit: 1000, ...(targetHospitalId ? { targetHospitalId } : {}) }),
    enabled: modalOpen,
    staleTime: 5 * 60_000,
    gcTime: 10 * 60_000,
  });
  const allEmployees: any[] = (employeesResp as any)?.data ?? [];

  const { data: shifts = [] } = useQuery({
    queryKey: ["shifts", targetHospitalId],
    queryFn: () => shiftsApi.list(targetHospitalId ? { targetHospitalId } : undefined),
  });

  const { data: departments = [] } = useQuery({
    queryKey: ["departments", targetHospitalId],
    queryFn: () => departmentsApi.list(targetHospitalId ? { targetHospitalId } : undefined),
  });

  // Yuklangan barcha sahifalardagi xodimlar va ularning grafiklarini birlashtiramiz
  const employeesWithSchedules = useMemo(() => {
    if (!paginatedData?.pages) return [];
  
    const list: any[] = [];
    // ⚠️ Ilgari dedupe ISM bo'yicha edi — bir xil F.I.Sh li ikkinchi xodim
    //    jadvaldan butunlay tushib qolardi (349 xodimda bu real ehtimol).
    //    Endi ID bo'yicha: ID unikal, ism esa yo'q.
    const seenIds = new Set<string>();

    for (const page of paginatedData.pages) {
      const items = page?.data ?? [];

      if (Array.isArray(items)) {
        for (const item of items) {
          const id = item?.id ?? item?.employee?.id;
          if (!id) { list.push(item); continue; }
          if (seenIds.has(id)) continue;
          seenIds.add(id);
          list.push(item);
        }
      }
    }
    return list;
  }, [paginatedData]);

  // Grafik kataklarini tezkor topish uchun Map tuzish
  const scheduleMap = useMemo(() => {
    const map = new Map<string, Map<string, any>>();
    for (const emp of employeesWithSchedules) {
      if (!map.has(emp.id)) map.set(emp.id, new Map());
      if (emp.schedules) {
        for (const s of emp.schedules) {
          // ⚡ toDateKey — oyda atigi ~31 xil sana bo'lgani uchun keshlanadi.
          // Ilgari har bir yozuv uchun dayjs() chaqirilardi (~10 000 marta).
          const dateKey = toDateKey(s.date);
          map.get(emp.id)!.set(dateKey, s);
        }
      }
    }
    return map;
  }, [employeesWithSchedules]);

  // Filtrlar backendda barcha xodimlarga paginationdan OLDIN qo'llanadi.
  // Shu sabab `employeesWithSchedules` allaqachon to'g'ri natija hisoblanadi.
  const employees = employeesWithSchedules;

  // Jadval yuklanishi faqat grafik so'roviga bog'liq.
  // Hodimlar ro'yxati modal uchun alohida yuklanadi — u jadvalni bloklamasligi kerak.
  const isLoading = schedLoading;
  const daysInMonth = dayjs(`${year}-${String(month).padStart(2, "0")}-01`).daysInMonth();

  // ⚡ Kun ustunlari metadatasi — oyiga BIR MARTA hisoblanadi.
  //
  // Ilgari har bir katak o'z ichida `dayjs(dateStr)` va `dayjs()` yaratardi:
  //   349 xodim × 31 kun × 2 = ~21 000 ta dayjs obyekti HAR RENDER da.
  //   Endi 31 ta. Jadval "osilib qolishi"ning asosiy sababi shu edi.
  const dayCells = useMemo(() => {
    const todayStr = dayjs().format("YYYY-MM-DD");
    const mm = String(month).padStart(2, "0");
    return Array.from({ length: daysInMonth }, (_, i) => {
      const dateStr = `${year}-${mm}-${String(i + 1).padStart(2, "0")}`;
      const d = dayjs(dateStr);
      const dow = d.day();
      return {
        day: i + 1,
        dateStr,
        dowLabel: d.format("dd"),
        isWeekend: dow === 0 || dow === 6,
        isToday: dateStr === todayStr,
      };
    });
  }, [year, month, daysInMonth]);

  const navMonth = (dir: number) => {
    const next = dayjs(`${year}-${String(month).padStart(2, "0")}-01`).add(dir, "month");
    setMonth(next.month() + 1);
    setYear(next.year());
  };

  const handleRollover = async () => {
    const cur = dayjs(`${year}-${String(month).padStart(2, "0")}-01`);
    const prev = cur.subtract(1, "month");

    setRollingOver(true);
    const tid = toast.loading(t("m.sc.copying"));
    try {
      const params = targetHospitalId ? { targetHospitalId } : undefined;
      const res = await schedulesApi.rollover({ fromMonth: prev.month() + 1, fromYear: prev.year(), toMonth: month, toYear: year }, params);
      toast.success(res?.message || t("m.sc.copied"), { id: tid });
      qc.invalidateQueries({ queryKey: ["staff-schedule-paginated"] });
      qc.invalidateQueries({ queryKey: ["schedule-statistics"] });
      setRolloverConfirmOpen(false);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || t("m.sc.copyFail"), { id: tid });
    } finally {
      setRollingOver(false);
    }
  };

  return (
    <div className="min-h-screen pb-12">
      <Topbar title={t("m.sc.title")} subtitle={t("m.sc.subtitle")} clock />

      <div className="p-4 sm:p-6 lg:p-8 space-y-5 max-w-[1700px] mx-auto">
        
        {/* Navigation & Controls Header */}
        <Surface className="flex flex-col justify-between gap-4 p-4 xl:flex-row xl:items-center">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-[12px] bg-[var(--bg-soft)] p-1" role="tablist" aria-label={t("m.sc.view")}>
              <button type="button" role="tab" aria-selected={view === "grafik"} onClick={() => setView("grafik")} className={cn("inline-flex items-center gap-1.5 rounded-[9px] px-3 py-1.5 text-[13px] font-semibold transition-colors", view === "grafik" ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]")}>
                <Calendar className="w-3.5 h-3.5" /> {t("m.sc.tabMain")}
              </button>
              <button type="button" role="tab" aria-selected={view === "smenlar"} onClick={() => setView("smenlar")} className={cn("inline-flex items-center gap-1.5 rounded-[9px] px-3 py-1.5 text-[13px] font-semibold transition-colors", view === "smenlar" ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]")}>
                <Clock className="w-3.5 h-3.5" /> {t("m.sc.tabShifts")}
              </button>
              {postCoverageEnabled && (
                <button type="button" role="tab" aria-selected={view === "postlar"} onClick={() => setView("postlar")} className={cn("inline-flex items-center gap-1.5 rounded-[9px] px-3 py-1.5 text-[13px] font-semibold transition-colors", view === "postlar" ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]")}>
                <FileSpreadsheet className="w-3.5 h-3.5" /> {t("m.sc.tabPosts")}
              </button>
              )}
            </div>

            {(view === "grafik" || view === "postlar") && (
              <div className="flex items-center gap-1 rounded-[12px] border border-[var(--border)] bg-[var(--bg-card)] p-1">
                <Button onClick={() => navMonth(-1)} variant="ghost" size="icon" className="h-8 w-8" aria-label={t("common.prevMonth")}>
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <span className="min-w-[120px] px-3 text-center text-[13px] font-semibold capitalize">
                  {dayjs(`${year}-${String(month).padStart(2, "0")}-01`).format("MMMM YYYY")}
                </span>
                <Button onClick={() => navMonth(1)} variant="ghost" size="icon" className="h-8 w-8" aria-label={t("common.nextMonth")}>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            )}

            {(month !== dayjs().month() + 1 || year !== dayjs().year()) && (view === "grafik" || view === "postlar") && (
              <Button onClick={() => { setMonth(dayjs().month() + 1); setYear(dayjs().year()); }} variant="secondary" size="sm">
                {t("m.sc.thisMonth")}
              </Button>
            )}
          </div>

          {view === "grafik" && (
            <div className="flex flex-wrap items-center gap-2.5">
              <Select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="h-9 min-w-[160px] w-auto text-xs"
              >
                <option value="">{t("m.att.allDepts")}</option>
                {(departments as any[]).map((d: any) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </Select>

              <Button onClick={() => setRolloverConfirmOpen(true)} loading={rollingOver} variant="secondary" size="sm">
                <Copy className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span className="hidden sm:inline">{t("m.sc.copy")}</span>
              </Button>

              <Button onClick={() => setImportOpen(true)} variant="secondary" size="sm">
                <Upload className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span className="hidden sm:inline">{t("m.sc.import")}</span>
              </Button>

              <Button onClick={() => { setGenerateEmpId(undefined); setModalOpen(true); }} size="sm">
                <Sparkles className="w-3.5 h-3.5" /> {t("m.sc.generate")}
              </Button>
            </div>
          )}
        </Surface>

        {/* Stats Cards (Scroll qilinganda o'zgarmaydigan umumiy statistika) */}
        {view === "grafik" && (
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {[
              { l: t("m.sc.totalEmp"), v: statsData?.totalEmployees ?? 0, Icon: Users, tone: "bg-[var(--brand-soft)] text-[var(--brand-strong)]" },
              { l: t("m.sc.with"), v: statsData?.withSchedule ?? 0, Icon: UserCheck, tone: "bg-[var(--success-soft)] text-[var(--success-strong)]" },
              { l: t("m.sc.without"), v: statsData?.withoutSchedule ?? 0, Icon: UserX, tone: "bg-[var(--warning-soft)] text-[var(--warning-strong)]" },
            ].map(({ l, v, Icon, tone }) => (
              <div key={l} className="card flex items-center gap-3 px-4 py-3.5">
                <span className={cn("grid h-10 w-10 flex-shrink-0 place-items-center rounded-[13px]", tone)}><Icon className="h-[19px] w-[19px]" aria-hidden /></span>
                <div className="min-w-0">
                  <span className="block text-[12.5px] text-[var(--text-muted)]">{l}</span>
                  <b className="text-2xl font-semibold leading-tight tabular-nums tracking-tight">{statsLoading ? "…" : v}</b>
                </div>
              </div>
            ))}
            {(() => {
              const d = statsData?.daytime ?? 0, n = statsData?.nighttime ?? 0, sum = d + n || 1;
              return (
                <div className="card flex items-center gap-3 px-4 py-3.5">
                  <span className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-[13px] bg-[var(--shift-day-soft)] text-[var(--shift-day-strong)]"><SunMoon className="h-[19px] w-[19px]" aria-hidden /></span>
                  <div className="min-w-0 flex-1">
                    <span className="block text-[12.5px] text-[var(--text-muted)]">{t("m.sc.dayNight")}</span>
                    <b className="text-2xl font-semibold leading-tight tabular-nums tracking-tight">{statsLoading ? "…" : `${d} / ${n}`}</b>
                    <div className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-[var(--bg-soft)]" aria-hidden>
                      <i className="bg-[var(--shift-day)] transition-[width] duration-700" style={{ width: `${(d / sum) * 100}%` }} />
                      <i className="bg-[var(--shift-night)] transition-[width] duration-700" style={{ width: `${(n / sum) * 100}%` }} />
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* Filter Toolbar */}
        {view === "grafik" && (
          <Surface className="flex flex-col items-center justify-between gap-3 p-3.5 sm:flex-row">
            <div className="relative w-full sm:w-80">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden />
              <Input
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                placeholder={t("m.sc.searchPh")}
                aria-label={t("m.lv.searchA11y")}
                className="h-9 !pl-10 !pr-9 text-[13px]"
              />
              {empSearch && (
                <button
                  type="button"
                  onClick={() => setEmpSearch("")}
                  aria-label={t("m.sc.clearSearch")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex rounded-[12px] bg-[var(--bg-soft)] p-1" role="radiogroup" aria-label={t("m.sc.filter")}>
              {([
                { v: "all", l: t("m.all") },
                { v: "with", l: t("m.sc.with") },
                { v: "without", l: t("m.sc.without") },
              ] as const).map((f) => (
                <button
                  key={f.v}
                  type="button"
                  role="radio"
                  aria-checked={scheduleFilter === f.v}
                  onClick={() => setScheduleFilter(f.v)}
                  className={cn("whitespace-nowrap rounded-[9px] px-3 py-1.5 text-[13px] font-semibold transition-colors", scheduleFilter === f.v ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]")}
                >
                  {f.l}
                </button>
              ))}
            </div>
          </Surface>
        )}

        {/* Smenlar ko'rinishi */}
        {view === "smenlar" && <ShiftsView targetHospitalId={targetHospitalId} />}

        {view === "postlar" && postCoverageEnabled && (
          <PostSchedulePlanner
            targetHospitalId={targetHospitalId}
            month={month}
            year={year}
            departments={departments as any[]}
            shifts={shifts as any[]}
            userRole={user?.role}
          />
        )}

        {/* Main Grid Calendar with Infinite Scroll */}
        {view === "grafik" && schedError && (
          <StatePanel
            kind="error"
            title={t("m.sc.loadFail")}
            description={t("m.sc.loadFailSub")}
            actionLabel={t("common.retry")}
            onAction={() => void refetchSchedules()}
            actionLoading={schedFetching}
          />
        )}

        {view === "grafik" && !schedError && (
          <div className="ui-table-shell">
            {/* Jadval — faqat sm: dan yuqorida. 220px ism ustuni + 31x46px kun
                ustunlari ≈ 1650px kenglik; mobilda ishlatib bo'lmaydi,
                shuning uchun pastda kartochka ko'rinishi bor. */}
            <div 
              ref={scrollContainerRef}
              onScroll={handleScroll}
              className="hidden sm:block overflow-x-auto overflow-y-auto max-h-[calc(100vh-320px)] relative"
            >
              <table className="w-full border-collapse text-xs table-fixed">
                <thead className="ui-table-head sticky top-0 z-30 border-b border-[var(--border)] shadow-lg">
                  <tr>
                    <th className="ui-table-head sticky left-0 z-40 w-[220px] min-w-[220px] border-r border-[var(--border)] px-4 py-3.5 text-left text-[10px] font-bold uppercase tracking-wider shadow-[4px_0_12px_-2px_rgba(0,0,0,0.18)]">
                      {t("m.sc.fio")}
                    </th>
                    {dayCells.map((c) => (
                      <th
                        key={c.dateStr}
                        className={cn(
                          "text-center py-2.5 px-1 w-[46px] min-w-[46px] border-r border-[var(--border)] font-medium transition-colors",
                          c.isWeekend ? "bg-[var(--danger-soft)] text-[var(--danger-strong)]" : "text-[var(--text-muted)]",
                          c.isToday && "bg-[var(--brand-soft)] text-[var(--brand-strong)] font-bold"
                        )}
                      >
                        <div className="text-xs font-bold">{c.day}</div>
                        <div className="text-[9px] uppercase tracking-tighter opacity-70">{c.dowLabel}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] dark:divide-white/[0.03]">
                  {isLoading &&
                    [...Array(8)].map((_, i) => (
                      <tr key={i}>
                        <td className="sticky left-0 z-20 border-r border-[var(--border)] bg-[var(--bg-card)] px-4 py-3">
                          <div className="h-4 w-32 bg-[var(--bg-soft)] dark:bg-white/5 rounded animate-pulse" />
                        </td>
                        {[...Array(daysInMonth)].map((_, j) => (
                          <td key={j} className="border-r border-[var(--border)] p-2">
                            <div className="h-7 w-full bg-[var(--bg-soft)] dark:bg-white/5 rounded animate-pulse" />
                          </td>
                        ))}
                      </tr>
                    ))}

                  {!isLoading && employees.length === 0 && (
                    <tr>
                      <td colSpan={daysInMonth + 1} className="text-center py-16 text-[var(--text-muted)]">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <Users className="w-8 h-8 opacity-30" />
                          <p className="text-sm font-medium">{t("m.sc.notFound")}</p>
                        </div>
                      </td>
                    </tr>
                  )}

                  {!isLoading &&
                    employees.map((emp: any) => {
                      const empSchedules = scheduleMap.get(emp.id);
                      const hasProtectedPostSchedules = empSchedules
                        ? Array.from(empSchedules.values()).some((schedule: any) => Boolean(schedule.sourcePlanId))
                        : false;
                      return (
                        <tr key={emp.id} className="table-row-hover group">
                          {/* Left Sticky Column */}
                          <td className="sticky left-0 z-20 border border-[var(--border)] bg-[var(--bg-card)] px-4 py-2 shadow-[4px_0_12px_-2px_rgba(0,0,0,0.18)] transition-colors group-hover:bg-[var(--bg-hover)]">
                            <div
                              className="cursor-pointer group/item"
                              onClick={() => {
                                if (hasProtectedPostSchedules) {
                                  toast.info(t("m.sc.lockedEmp"));
                                  return;
                                }
                                setGenerateEmpId(emp.id);
                                setModalOpen(true);
                              }}
                            >
                              <p className="font-semibold text-[var(--text-primary)] truncate max-w-[190px] group-hover/item:text-[var(--brand-strong)] dark:group-hover/item:text-[var(--brand-strong)] transition-colors">
                                {emp.fullName}
                              </p>
                              <p className="text-[10px] text-[var(--text-muted)] truncate">{emp.department?.name || t("m.sc.noDept")}</p>
                            </div>
                          </td>

                          {/* Calendar Cells */}
                          {/* ⚡ Oldindan hisoblangan dayCells — katak ichida dayjs chaqirilmaydi */}
                          {dayCells.map((c) => {
                            const sch = empSchedules?.get(c.dateStr);

                            return (
                              <td
                                key={c.dateStr}
                                className={cn(
                                  "text-center p-1 border-r border-[var(--border)] relative transition-all",
                                  c.isWeekend && "bg-[var(--bg-soft)] dark:bg-white/[0.01]",
                                  c.isToday && "bg-[var(--brand-soft)]",
                                  sch && !sch.sourcePlanId && "cursor-pointer hover:bg-[var(--bg-soft)] dark:hover:bg-white/[0.04]",
                                  sch?.sourcePlanId && "cursor-not-allowed bg-[var(--brand-soft)]"
                                )}
                                onClick={() => {
                                  if (!sch) return;
                                  if (sch.sourcePlanId) {
                                    toast.info(t("m.sc.lockedDay"));
                                    return;
                                  }
                                  setEditEntry({
                                    id: sch.id,
                                    status: sch.status,
                                    shiftId: sch.shiftId,
                                    employeeName: emp.fullName,
                                    date: c.dateStr,
                                  });
                                }}
                              >
                                <CellBadge sch={sch} />
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                </tbody>
              </table>

              {/* Infinite Scroll Loading Indicator */}
              {isFetchingNextPage && (
                <div className="py-4 text-center text-xs text-[var(--text-muted)] flex items-center justify-center gap-2 bg-[var(--bg-soft)] dark:bg-white/[0.01]">
                  <div className="w-4 h-4 rounded-full border-2 border-[var(--brand)] border-t-transparent animate-spin" />
                  {t("m.sc.loadingMore")}
                </div>
              )}
            </div>

            {/* ── Mobil ko'rinish: har xodim uchun kartochka ──
                Kun tasmasi gorizontal scroll bo'ladi, sahifa esa vertikal.
                Ism ustiga bosilsa grafik yaratish, kun ustiga bosilsa
                o'sha kunni tahrirlash oynasi ochiladi. */}
            <div className="divide-y divide-[var(--border)] sm:hidden">
              {isLoading && [...Array(4)].map((_, i) => (
                <div key={i} className="p-4 space-y-2">
                  <div className="h-4 w-40 rounded bg-[var(--bg-soft)] dark:bg-white/5 animate-pulse" />
                  <div className="h-10 w-full rounded bg-[var(--bg-soft)] dark:bg-white/5 animate-pulse" />
                </div>
              ))}

              {!isLoading && employees.length === 0 && (
                <div className="py-12 text-center text-sm text-[var(--text-muted)]">
                  {t("m.sc.notFound")}
                </div>
              )}

              {!isLoading && employees.map((emp: any) => {
                const empSchedules = scheduleMap.get(emp.id);
                const hasProtectedPostSchedules = empSchedules
                  ? Array.from(empSchedules.values()).some((schedule: any) => Boolean(schedule.sourcePlanId))
                  : false;
                let ish = 0, dam = 0;
                if (empSchedules) {
                  // Array.from — tsconfig target ES5 bo'lgani uchun
                  // Map iteratorini to'g'ridan-to'g'ri aylantirib bo'lmaydi
                  Array.from(empSchedules.values()).forEach((sch: any) => {
                    if (sch.status === "WORKING") ish++;
                    else dam++;
                  });
                }

                return (
                  <div key={emp.id} className="py-3">
                    {/* Xodim sarlavhasi */}
                    <div
                      className="flex items-center justify-between gap-2 px-4 mb-2 cursor-pointer"
                      onClick={() => {
                        if (hasProtectedPostSchedules) {
                          toast.info(t("m.sc.lockedEmp"));
                          return;
                        }
                        setGenerateEmpId(emp.id);
                        setModalOpen(true);
                      }}
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-[var(--text-primary)] truncate">
                          {emp.fullName}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {emp.department?.name || t("m.sc.noDept")}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-[var(--shift-day-soft)] text-[var(--shift-day-strong)] border border-[var(--shift-day-soft)]">
                          Ish {ish}
                        </span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-[var(--bg-soft)] text-[var(--text-muted)] border border-[var(--border)]">
                          Dam {dam}
                        </span>
                        <Edit3 className="w-3.5 h-3.5 text-[var(--brand-strong)] flex-shrink-0" />
                      </div>
                    </div>

                    {/* Kun tasmasi — gorizontal scroll */}
                    <div className="flex gap-1 overflow-x-auto px-4 pb-1 scrollbar-none">
                      {dayCells.map((c) => {
                        const sch = empSchedules?.get(c.dateStr);
                        return (
                          <button
                            key={c.dateStr}
                            type="button"
                            onClick={() => {
                              if (!sch) return;
                              if (sch.sourcePlanId) {
                                toast.info(t("m.sc.lockedDay"));
                                return;
                              }
                              setEditEntry({
                                id: sch.id,
                                status: sch.status,
                                shiftId: sch.shiftId,
                                employeeName: emp.fullName,
                                date: c.dateStr,
                              });
                            }}
                            className={cn(
                              "flex-shrink-0 w-[46px] rounded-lg border p-1 text-center transition-colors",
                              c.isToday
                                ? "border-[var(--brand)] bg-[var(--brand-soft)]"
                                : c.isWeekend
                                  ? "border-[var(--border)] dark:border-white/5 bg-[var(--bg-soft)] dark:bg-white/[0.02]"
                                  : "border-[var(--border)] dark:border-white/5",
                              sch && !sch.sourcePlanId && "active:bg-[var(--bg-soft)] dark:active:bg-white/5",
                              sch?.sourcePlanId && "cursor-not-allowed bg-[var(--brand-soft)]"
                            )}
                          >
                            <span className={cn(
                              "block text-[10px] font-bold leading-none mb-1",
                              c.isToday
                                ? "text-[var(--brand-strong)]"
                                : c.isWeekend
                                  ? "text-[var(--danger-strong)]"
                                  : "text-[var(--text-muted)]"
                            )}>
                              {c.day}
                            </span>
                            <CellBadge sch={sch} />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Mobil sentinel — keyingi xodimlar sahifa scrolli bilan yuklanadi */}
              {!isLoading && hasNextPage && (
                <div ref={mobileLoadRef} className="py-4 text-center text-xs text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full border-2 border-[var(--brand)] border-t-transparent animate-spin" />
                    {t("m.sc.loadingMore")}
                  </span>
                </div>
              )}
            </div>


            {/* Table Footer / Legend */}
            <div className="flex flex-wrap items-center gap-6 border-t border-[var(--border)] bg-[var(--bg-secondary)] px-6 py-3.5 text-xs text-[var(--text-muted)]">
              <span className="flex items-center gap-2 font-medium">
                <span className="bg-[var(--shift-day-soft)] text-[var(--shift-day-strong)] font-bold px-2 py-0.5 rounded-lg border border-[var(--shift-day-soft)] text-[10px]">{t("m.sc.markDay")}</span> {t("m.sc.lgDay")}
              </span>
              <span className="flex items-center gap-2 font-medium">
                <span className="bg-[var(--shift-night-soft)] text-[var(--shift-night-strong)] font-bold px-2 py-0.5 rounded-lg border border-[var(--shift-night-soft)] text-[10px]">{t("m.sc.markNight")}</span> {t("m.sc.lgNight")}
              </span>
              <span className="flex items-center gap-2 font-medium">
                <span className="inline-flex flex-col items-center leading-none font-mono text-[9px] text-[var(--text-muted)]">
                  <span className="font-semibold">08:00</span>
                  <span className="opacity-70">20:00</span>
                </span>
                {t("m.sc.lgTimes")}
              </span>
              <span className="flex items-center gap-2 font-medium">
                <span className="font-mono text-[10px] text-[var(--text-muted)]">+1</span> {t("m.sc.lgNext")}
              </span>
              <span className="flex items-center gap-2 font-medium">
                <span className="font-bold text-[var(--text-muted)]">○</span> {t("attendance.dayOff")}
              </span>
              <span className="flex items-center gap-2 font-medium">
                <span className="font-bold text-[var(--success-strong)] text-[10px]">{t("m.sc.markVac")}</span> {t("attendance.vacation")}
              </span>
              <span className="flex items-center gap-2 font-medium">
                <span className="font-bold text-[var(--danger-strong)] text-[10px]">{t("m.sc.markSick")}</span> {t("leave.sick")}
              </span>
              <span className="flex items-center gap-2 font-medium text-[var(--brand-strong)]">
                <span className="rounded-full bg-[var(--brand)] p-1 text-white"><Lock className="h-2.5 w-2.5" /></span> {t("m.sc.lgPlan")}
              </span>
              <span className="flex items-center gap-1.5 ml-auto text-[11px] font-medium text-[var(--brand-strong)]">
                <Edit3 className="w-3.5 h-3.5" /> {t("m.sc.lgHint")}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Dynamic Modals */}
      <GenerateModal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setGenerateEmpId(undefined); }}
        employees={allEmployees}
        shifts={shifts}
        departments={departments}
        targetHospitalId={targetHospitalId}
        preEmployeeId={generateEmpId}
        onMonthChange={(m, y) => {
          setMonth(m);
          setYear(y);
          qc.invalidateQueries({ queryKey: ["staff-schedule-paginated"] });
          qc.invalidateQueries({ queryKey: ["schedule-statistics"] });
        }}
      />

      <CellEditModal
        entry={editEntry}
        shifts={shifts as any[]}
        onClose={() => setEditEntry(null)}
      />

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        month={month}
        year={year}
        targetHospitalId={targetHospitalId}
        onSuccess={() => {
          qc.invalidateQueries({ queryKey: ["staff-schedule-paginated"] });
          qc.invalidateQueries({ queryKey: ["schedule-statistics"] });
        }}
      />
      <ConfirmDialog
        open={rolloverConfirmOpen}
        onClose={() => setRolloverConfirmOpen(false)}
        onConfirm={handleRollover}
        title={t("m.sc.copyQ")}
        description={t("m.sc.copyBody", { from: dayjs(`${year}-${String(month).padStart(2, "0")}-01`).subtract(1, "month").format("MMMM YYYY"), to: dayjs(`${year}-${String(month).padStart(2, "0")}-01`).format("MMMM YYYY") })}
        confirmLabel={t("m.sc.copy")}
        loading={rollingOver}
      />
    </div>
  );
}
