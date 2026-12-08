"use client";
import { t, useT } from "@/lib/i18n";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import { toast } from "sonner";
import { AlertTriangle, Ban, Check, Megaphone, Send, UserRound, X } from "lucide-react";
import { departmentsApi, employeesApi, openShiftsApi, shiftsApi, type OpenShiftInput } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/FormControls";
import { cn } from "@/lib/utils";
import { useConfirmation } from "@/components/ui";

type HospitalParams = { targetHospitalId?: string } | undefined;

type Candidate = {
  employeeId: string;
  fullName: string;
  positionName: string | null;
  positionMatch: boolean;
  eligible: boolean;
  blockers: string[];
  warnings: string[];
  telegramLinked: boolean;
};

type OpenShiftRow = {
  id: string;
  date: string;
  status: "OPEN" | "CLAIMED" | "FILLED" | "CANCELLED";
  expired: boolean;
  note: string | null;
  claimedAt: string | null;
  department: { name: string };
  shift: { name: string; startTime: string; endTime: string };
  absentEmployee: { fullName: string } | null;
  claimedBy: { fullName: string } | null;
  offers: Array<{ employeeId: string; notifiedAt: string | null; response: "ACCEPTED" | "DECLINED" | null }>;
};

export type OpenShiftPrefill = Partial<OpenShiftInput> | null;

function errorMessage(error: unknown, fallback: string) {
  const message = (error as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  return Array.isArray(message) ? message.join(". ") : message || fallback;
}

const STATUS_META: Record<OpenShiftRow["status"], { label: string; className: string }> = {
  OPEN: { get label() { return t("m.g8.1"); }, className: "bg-[var(--brand-soft)] text-[var(--brand-strong)]" },
  CLAIMED: { get label() { return t("m.g8.2"); }, className: "bg-[var(--warning-soft)] text-[var(--warning-strong)]" },
  FILLED: { get label() { return t("m.g8.3"); }, className: "bg-[var(--success-soft)] text-[var(--success-strong)]" },
  CANCELLED: { get label() { return t("m.g8.4"); }, className: "bg-[var(--bg-soft)] text-[var(--text-muted)]" },
};

/**
 * Bo'sh smenani birjaga chiqarish oynasi: smena tanlanadi → tizim bo'limdagi
 * xodimlarni tekshiradi (ta'til, o'z smenasi, vaqt kesishuvi, dam) → mudir
 * kimga yuborishni belgilaydi.
 */
export function OpenShiftDialog({
  open,
  onClose,
  prefill,
  params,
  postCoverage = false,
}: {
  open: boolean;
  onClose: () => void;
  prefill: OpenShiftPrefill;
  params: HospitalParams;
  /** Post rejali muassasa: "kim o'rniga" majburiy, smena post rejadan olinadi */
  postCoverage?: boolean;
}) {
  useT();
  const qc = useQueryClient();
  const [departmentId, setDepartmentId] = useState("");
  const [date, setDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [shiftId, setShiftId] = useState("");
  const [absentEmployeeId, setAbsentEmployeeId] = useState<string | undefined>();
  const [note, setNote] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!open) return;
    setDepartmentId(prefill?.departmentId ?? "");
    setDate(prefill?.date ?? dayjs().format("YYYY-MM-DD"));
    setShiftId(prefill?.shiftId ?? "");
    setAbsentEmployeeId(prefill?.absentEmployeeId);
    setNote("");
    setSelected(new Set());
  }, [open, prefill]);

  const { data: departments = [] } = useQuery<Array<{ id: string; name: string }>>({
    queryKey: ["departments", params?.targetHospitalId],
    queryFn: () => departmentsApi.list(params),
    enabled: open,
  });
  const { data: shifts = [] } = useQuery<Array<{ id: string; name: string; startTime: string; endTime: string }>>({
    queryKey: ["shifts", params?.targetHospitalId],
    queryFn: () => shiftsApi.list(params),
    enabled: open,
  });

  // Bo'limdagi xodimlar — "kim o'rniga" ro'yxati uchun
  const { data: departmentEmployees = [] } = useQuery<Array<{ id: string; fullName: string }>>({
    queryKey: ["open-shift-dept-employees", params?.targetHospitalId, departmentId],
    queryFn: () =>
      employeesApi
        .list({ departmentId, limit: 1000, employeeStatus: "ACTIVE", ...(params ?? {}) })
        .then((r: { data?: Array<{ id: string; fullName: string }> }) => r?.data ?? []),
    enabled: open && !!departmentId,
  });

  const input: OpenShiftInput | null = !departmentId || !date
    ? null
    : postCoverage
      ? absentEmployeeId ? { departmentId, date, absentEmployeeId } : null
      : shiftId ? { departmentId, shiftId, date, ...(absentEmployeeId && { absentEmployeeId }) } : null;

  const preview = useQuery<{ candidates: Candidate[]; shift?: { id: string; name: string; startTime: string; endTime: string } }>({
    queryKey: ["open-shift-preview", params?.targetHospitalId, input],
    queryFn: () => openShiftsApi.preview(input!, params),
    enabled: open && !!input,
    retry: false,
  });
  const candidates = useMemo(() => preview.data?.candidates ?? [], [preview.data]);

  // Mos keladiganlar avtomatik belgilanadi; mudir keraksizlarini olib tashlaydi.
  useEffect(() => {
    setSelected(new Set(candidates.filter((c) => c.eligible).map((c) => c.employeeId)));
  }, [candidates]);

  const create = useMutation({
    mutationFn: () => openShiftsApi.create({ ...input!, employeeIds: Array.from(selected), note: note.trim() || undefined }, params),
    onSuccess: () => {
      toast.success(t("m.g8.5", { size: selected.size }));
      qc.invalidateQueries({ queryKey: ["open-shifts"] });
      onClose();
    },
    onError: (error) => toast.error(errorMessage(error, t("m.g8.6")), { duration: 8000 }),
  });

  const linkedCount = candidates.filter((c) => selected.has(c.employeeId) && c.telegramLinked).length;
  // Kimga ketishi tugma yonida aniq ko'rinsin: "Kim o'rniga"dagi xodimga
  // taklif yuborilmaydi va buni adashtirish oson.
  const selectedNames = candidates.filter((c) => selected.has(c.employeeId)).map((c) => c.fullName);
  const absentName = departmentEmployees.find((employee) => employee.id === absentEmployeeId)?.fullName;

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t("m.g8.7")}
      description={t("m.g8.8")}
      className="max-w-2xl"
      footer={
        <>
          {selectedNames.length > 0 && (
            <span className="mr-auto min-w-0 truncate text-xs text-[var(--text-secondary)]" title={selectedNames.join(", ")}>{t("m.g8.9")} <b className="text-[var(--text-primary)]">{selectedNames.join(", ")}</b>
            </span>
          )}
          <Button variant="ghost" onClick={onClose}>{t("m.g8.10")}</Button>
          <Button onClick={() => create.mutate()} loading={create.isPending} disabled={!input || !selected.size}>
            <Send className="h-4 w-4" /> {selected.size ? t("m.g8.11", { size: selected.size }) : t("m.g8.12")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label={t("m.g8.13")}>
            <Select value={departmentId} onChange={(event) => setDepartmentId(event.target.value)} className="text-xs">
              <option value="">{t("m.g8.14")}</option>
              {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
            </Select>
          </Field>
          <Field label={t("m.g8.15")}>
            <Input type="date" value={date} min={dayjs().format("YYYY-MM-DD")} max={dayjs().add(14, "day").format("YYYY-MM-DD")} onChange={(event) => setDate(event.target.value)} className="text-xs" />
          </Field>
          {postCoverage ? (
            <Field label={t("m.g8.16")}>
              <div className="flex min-h-10 items-center rounded-xl border border-[var(--border)] bg-[var(--bg-secondary)] px-3 text-xs text-[var(--text-secondary)]">
                {preview.data?.shift ? t("m.g8.17", { startTime: preview.data.shift.startTime, endTime: preview.data.shift.endTime }) : t("m.g8.18")}
              </div>
            </Field>
          ) : (
            <Field label={t("m.g8.16")}>
              <Select value={shiftId} onChange={(event) => setShiftId(event.target.value)} className="text-xs">
                <option value="">{t("m.g8.14")}</option>
                {shifts.map((shift) => <option key={shift.id} value={shift.id}>{shift.name} {shift.startTime}–{shift.endTime}</option>)}
              </Select>
            </Field>
          )}
        </div>
        <Field label={postCoverage ? t("m.g8.19") : t("m.g8.20")}>
          <Select value={absentEmployeeId ?? ""} onChange={(event) => setAbsentEmployeeId(event.target.value || undefined)} className="text-xs" disabled={!departmentId}>
            <option value="">{postCoverage ? t("m.g8.21") : t("m.g8.22")}</option>
            {departmentEmployees.map((employee) => <option key={employee.id} value={employee.id}>{employee.fullName}</option>)}
          </Select>
        </Field>
        {!!absentEmployeeId && (
          <p className="flex items-center gap-2 rounded-xl bg-[var(--bg-secondary)] px-3 py-2 text-xs text-[var(--text-secondary)]">
            <UserRound className="h-4 w-4" />
            <span>
              <b className="text-[var(--text-primary)]">{absentName ?? t("m.g8.24")}</b> {t("m.g8.23")}{postCoverage && t("m.g8.25")}
            </span>
          </p>
        )}

        {!input ? (
          <p className="rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-xs text-[var(--text-muted)]">{postCoverage ? t("m.g8.26") : t("m.g8.27")}</p>
        ) : preview.isLoading ? (
          <p className="p-4 text-center text-xs text-[var(--text-muted)]">{t("m.g8.28")}</p>
        ) : preview.isError ? (
          <p className="rounded-xl bg-[var(--danger-soft)] p-3 text-xs text-[var(--danger-strong)]">{errorMessage(preview.error, t("m.g8.29"))}</p>
        ) : (
          <div>
            <p className="mb-1 text-xs font-bold text-[var(--text-primary)]">{t("m.g8.30")}</p>
            <div className="mb-2 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span>{t("m.g8.31", { length: candidates.filter((c) => c.eligible).length, length1: candidates.filter((c) => !c.eligible).length })}</span>
              <span>{t("m.g8.32", { linkedCount })}</span>
            </div>
            <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
              {candidates.map((candidate) => (
                <label
                  key={candidate.employeeId}
                  className={cn(
                    "flex items-start gap-3 rounded-xl border border-[var(--border)] px-3 py-2.5",
                    candidate.eligible ? "cursor-pointer hover:bg-[var(--bg-hover)]" : "opacity-60",
                  )}
                >
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4"
                    disabled={!candidate.eligible}
                    checked={selected.has(candidate.employeeId)}
                    onChange={() => toggle(candidate.employeeId)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-[var(--text-primary)]">
                      {candidate.fullName}
                      {candidate.positionMatch && <span className="ml-2 rounded-full bg-[var(--success-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--success-strong)]">{t("m.g8.33")}</span>}
                    </span>
                    <span className="block text-[10px] text-[var(--text-muted)]">
                      {candidate.positionName || "—"}{candidate.telegramLinked ? "" : t("m.g8.34")}
                    </span>
                    {candidate.blockers.map((text) => <span key={text} className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--danger-strong)]"><Ban className="h-3 w-3" />{text}</span>)}
                    {candidate.warnings.map((text) => <span key={text} className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--warning-strong)]"><AlertTriangle className="h-3 w-3" />{text}</span>)}
                  </span>
                </label>
              ))}
              {!candidates.length && <p className="p-4 text-center text-xs text-[var(--text-muted)]">{t("m.g8.35")}</p>}
            </div>
          </div>
        )}

        <Field label={t("m.g8.36")}>
          <Textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={300} rows={2} placeholder={t("m.g8.37")} className="text-xs" />
        </Field>
      </div>
    </Dialog>
  );
}

/** Operativ markazdagi bo'sh smenalar ro'yxati: holat, tasdiqlash, bekor qilish. */
export function OpenShiftBoard({ params, onCreate }: { params: HospitalParams; onCreate: () => void }) {
  useT();
  const qc = useQueryClient();
  const { confirm } = useConfirmation();
  const { data: rows = [], isLoading } = useQuery<OpenShiftRow[]>({
    queryKey: ["open-shifts", params?.targetHospitalId],
    queryFn: () => openShiftsApi.list(params),
    refetchInterval: 30_000,
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["open-shifts"] });
    qc.invalidateQueries({ queryKey: ["operational-center"] });
  };
  const review = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: "APPROVED" | "REJECTED" }) => openShiftsApi.review(id, decision, params),
    onSuccess: (_, { decision }) => {
      toast.success(decision === "APPROVED" ? t("m.g8.38") : t("m.g8.39"));
      refresh();
    },
    onError: (error) => toast.error(errorMessage(error, t("m.g8.40")), { duration: 8000 }),
  });
  const cancel = useMutation({
    mutationFn: (id: string) => openShiftsApi.cancel(id, params),
    onSuccess: () => {
      toast.success(t("m.g8.41"));
      refresh();
    },
    onError: (error) => toast.error(errorMessage(error, t("m.g8.42"))),
  });

  const active = rows.filter((row) => !row.expired && (row.status === "OPEN" || row.status === "CLAIMED"));
  const recent = rows.filter((row) => !active.includes(row)).slice(0, 8);

  return (
    <article className="ui-surface overflow-hidden shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--text-primary)]">
            <Megaphone className="h-5 w-5 text-[var(--brand-strong)]" /> {t("m.g8.43")}</h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">{t("m.g8.44")}</p>
        </div>
        <Button size="sm" onClick={onCreate}><Megaphone className="h-4 w-4" /> {t("m.g8.45")}</Button>
      </div>

      {isLoading ? (
        <p className="p-5 text-xs text-[var(--text-muted)]">{t("m.g8.46")}</p>
      ) : !rows.length ? (
        <p className="p-5 text-xs text-[var(--text-muted)]">{t("m.g8.47")}</p>
      ) : (
        <div className="divide-y divide-[var(--border)]">
          {[...active, ...recent].map((row) => {
            const meta = row.expired ? { label: t("m.g8.48"), className: "bg-[var(--bg-soft)] text-[var(--text-muted)]" } : STATUS_META[row.status];
            const declined = row.offers.filter((offer) => offer.response === "DECLINED").length;
            const notified = row.offers.filter((offer) => offer.notifiedAt).length;
            const canAct = !row.expired && (row.status === "OPEN" || row.status === "CLAIMED");
            return (
              <div key={row.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[var(--text-primary)]">
                    {dayjs(row.date).format("DD.MM")} · {row.shift.startTime}–{row.shift.endTime} · {row.department.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    {row.absentEmployee ? t("m.g8.50", { fullName: row.absentEmployee.fullName }) : ""}
                    {t("m.g8.49", { length: row.offers.length, notified })}{declined ? t("m.g8.51", { declined }) : ""}
                  </p>
                  {row.claimedBy && (
                    <p className="mt-1 text-xs font-semibold text-[var(--warning-strong)]">
                      {row.claimedBy.fullName} {row.status === "FILLED" ? t("m.q22.1") : t("m.r6.1")}{row.claimedAt ? ` · ${dayjs(row.claimedAt).format("HH:mm")}` : ""}
                    </p>
                  )}
                </div>
                <span className={cn("rounded-full px-2.5 py-1 text-[10px] font-bold", meta.className)}>{meta.label}</span>
                {canAct && row.status === "CLAIMED" && (
                  <>
                    <Button size="sm" variant="success" loading={review.isPending} onClick={() => review.mutate({ id: row.id, decision: "APPROVED" })}><Check className="h-4 w-4" /> {t("m.g8.52")}</Button>
                    <Button size="sm" variant="secondary" onClick={() => review.mutate({ id: row.id, decision: "REJECTED" })}>{t("m.g8.53")}</Button>
                  </>
                )}
                {canAct && (
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={t("m.g8.10")}
                    onClick={async () => {
                      const approved = await confirm({
                        title: t("m.g8.54"),
                        description: t("m.g8.55"),
                        confirmLabel: t("m.g8.10"),
                        tone: "danger",
                      });
                      if (approved) cancel.mutate(row.id);
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}
