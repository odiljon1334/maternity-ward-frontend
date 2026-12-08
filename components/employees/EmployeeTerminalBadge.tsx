"use client";
import { t, useT } from "@/lib/i18n";

import { useEffect, useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Clock3, AlertCircle, CloudUpload, Loader2 } from "lucide-react";
import {
  hikvisionApi,
  employeesApi,
  photoUrl as buildPhotoUrl,
} from "@/lib/api";

export function EmployeeTerminalBadge({
  hospitalId,
  employeeId,
  photoUrl,
}: {
  hospitalId?: string;
  employeeId: string;
  photoUrl?: string | null;
}) {
  useT();
  const query = useQuery({
    queryKey: [
      "person-deliveries",
      hospitalId,
      employeeId,
      "photo-badge",
      photoUrl,
    ],
    queryFn: () =>
      hikvisionApi.personDeliveryPeople(
        hospitalId!,
        employeeId,
        "ALL",
        1,
        true,
      ),
    enabled: !!hospitalId && !!photoUrl,
    staleTime: 10000,
    refetchInterval: (q) =>
      (q.state.data?.counts.WAITING ?? 0) > 0 ? 5000 : false,
    retry: 1,
  });
  if (!hospitalId || !photoUrl) return null;
  const counts = query.data?.counts;
  const status: TerminalPhotoStatus = query.isError
    ? "UNCONFIRMED"
    : (counts?.ERROR ?? 0) > 0
      ? "ERROR"
      : (counts?.WAITING ?? 0) > 0
        ? "WAITING"
        : counts?.DELIVERED === 1
          ? "DELIVERED"
          : "UNCONFIRMED";
  return (
    <EmployeeTerminalBadgeIcon
      status={status}
      loading={query.isLoading}
      hospitalId={hospitalId}
      employeeId={employeeId}
    />
  );
}

export type TerminalPhotoStatus =
  "DELIVERED" | "WAITING" | "ERROR" | "UNCONFIRMED" | "NO_PHOTO";

/** List status comes from the batch; error details load only after a click. */
export function EmployeeTerminalBadgeIcon({
  status,
  loading = false,
  compact = false,
  hospitalId,
  employeeId,
}: {
  status?: TerminalPhotoStatus;
  loading?: boolean;
  compact?: boolean;
  hospitalId?: string;
  employeeId?: string;
}) {
  useT();
  const [open, setOpen] = useState(false);
  if (status === "NO_PHOTO") return null;
  const uploaded = status === "DELIVERED";
  const failed = status === "ERROR";
  const waiting = status === "WAITING";
  const label = uploaded
    ? t("m.tb.1")
    : failed
      ? t("m.tb.2")
      : waiting
        ? t("m.tb.3")
        : loading
          ? t("m.tb.4")
          : t("m.tb.5");
  const Icon = uploaded
    ? Check
    : failed
      ? AlertCircle
      : waiting
        ? Clock3
        : loading
          ? Loader2
          : CloudUpload;
  const clickable = (failed || uploaded) && !!hospitalId && !!employeeId;
  return (
    <>
      <span
        onClick={
          clickable
            ? (e) => {
                e.stopPropagation();
                setOpen(true);
              }
            : undefined
        }
        onKeyDown={
          clickable
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  e.stopPropagation();
                  setOpen(true);
                }
              }
            : undefined
        }
        tabIndex={clickable ? 0 : undefined}
        role={clickable ? "button" : "img"}
        aria-haspopup={clickable ? "dialog" : undefined}
        aria-label={
          clickable
            ? `${label}. ${failed ? t("m.tb.6") : t("m.tb.7")}`
            : label
        }
        title={label}
        className={`inline-flex ${clickable ? "cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--danger)]" : ""} rounded-full ${compact ? "p-0.5" : "p-1"} bg-[var(--bg-card)] ring-2 ring-[var(--bg-card)] shadow ${uploaded ?"text-[var(--success-strong)]" : failed ? "text-[var(--danger-strong)]" : waiting ? "text-[var(--warning-strong)]" : "text-[var(--text-muted)]"}`}
      >
        <Icon
          aria-hidden="true"
          className={`${compact ? "w-3 h-3" : "w-3.5 h-3.5"} ${loading ? "animate-spin" : ""}`}
        />
      </span>
      {open && hospitalId && employeeId && (
        <TerminalErrorDetails
          hospitalId={hospitalId}
          employeeId={employeeId}
          showAll={uploaded}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function TerminalErrorDetails({
  hospitalId,
  employeeId,
  showAll,
  onClose,
}: {
  hospitalId: string;
  employeeId: string;
  showAll: boolean;
  onClose: () => void;
}) {
  useT();
  const qc = useQueryClient();
  const [retried, setRetried] = useState<string[]>([]);
  const details = useQuery({
    queryKey: ["person-delivery-errors", hospitalId, employeeId],
    queryFn: () =>
      hikvisionApi.personDeliveryPeople(hospitalId, employeeId, "ALL"),
    staleTime: 0,
    refetchInterval: (q) =>
      q.state.data?.employees.some((e) =>
        e.deliveries.some(
          (d) =>
            retried.includes(d.id) && ["WAITING", "ACTIVE"].includes(d.state),
        ),
      )
        ? 5000
        : false,
    retry: 1,
  });
  const retry = useMutation({
    mutationFn: async (id: string) => {
      const result = await hikvisionApi.retryPersonDelivery(hospitalId, id);
      if (!result?.queued)
        throw new Error(t("m.tb.8"));
      return id;
    },
    onSuccess: (id) => {
      setRetried((ids) => (ids.includes(id) ? ids : [...ids, id]));
      void details.refetch();
      void qc.invalidateQueries({ queryKey: ["employees"] });
      void qc.invalidateQueries({
        queryKey: ["person-deliveries", hospitalId],
      });
    },
  });
  const replacePhoto = useMutation({
    mutationFn: async ({ file }: { file: File; deliveryId: string }) => {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
        throw new Error(t("m.tb.9"));
      if (file.size > 10 * 1024 * 1024)
        throw new Error(t("m.tb.10"));
      // Server validates exactly one face before saving; the atomic outbox trigger queues the new photo.
      return employeesApi.uploadPhoto(employeeId, file, {
        targetHospitalId: hospitalId,
      });
    },
    onSuccess: (_employee, { deliveryId }) => {
      setRetried((ids) =>
        ids.includes(deliveryId) ? ids : [...ids, deliveryId],
      );
      void details.refetch();
      void qc.invalidateQueries({ queryKey: ["employees"] });
      void qc.invalidateQueries({ queryKey: ["employee", employeeId] });
      void qc.invalidateQueries({
        queryKey: ["person-deliveries", hospitalId],
      });
    },
    onError: () => {
      void details.refetch();
    },
  });
  const failedTasks =
    details.data?.employees
      .flatMap((e) =>
        e.deliveries.map((d) => ({ ...d, currentPhotoUrl: e.photoUrl })),
      )
      .filter(
        (d) => showAll || d.state === "ERROR" || retried.includes(d.id),
      ) ?? [];
  return (
    <span
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <Dialog
        open
        onClose={onClose}
        title={
          showAll
            ? t("m.tb.11")
            : t("m.tb.12")
        }
        description={t("m.tb.13")}
      >
        <div className="max-h-[60vh] overflow-y-auto space-y-3 text-sm">
          {(replacePhoto.isPaused || retry.isPaused) && (
            <p role="status" className="text-[var(--warning-strong)]">
              {t("m.tb.x.pausedSend")}
            </p>
          )}
          {details.fetchStatus === "paused" &&
            !details.isPending &&
            !replacePhoto.isPaused &&
            !retry.isPaused && (
              <p role="status" className="text-[var(--warning-strong)]">
                {t("m.tb.x.pausedFetch")}
              </p>
            )}

          {replacePhoto.isSuccess && (
            <p role="status" className="text-[var(--success-strong)]">
              {t("m.tb.x.saved")}
            </p>
          )}
          {details.isPending ? (
            <p role="status">
              {details.fetchStatus === "paused"
                ? t("m.tb.14")
                : t("m.tb.15")}
            </p>
          ) : details.isError ? (
            <div role="alert">
              <p>
                {t("m.tb.x.detailsFail")}
              </p>
              <button
                type="button"
                className="underline mt-2"
                onClick={() => void details.refetch()}
              >
                {t("m.tb.x.recheck")}
              </button>
            </div>
          ) : failedTasks.length ? (
            failedTasks.map((d) => (
              <div
                key={d.id}
                className="rounded-xl border border-[var(--danger-soft)] p-3 space-y-2"
              >
                <p className="font-semibold">{d.terminalName}</p>
                {d.photoUrl && (
                  <RejectedDeliveryPhoto key={d.photoUrl} src={d.photoUrl} />
                )}
                <p
                  className={
                    d.state === "DELIVERED" &&
                    d.revision === d.deliveredRevision
                      ? "text-[var(--success-strong)]"
                      : d.state === "ERROR"
                        ? "text-[var(--danger-strong)]"
                        : "text-[var(--warning-strong)]"
                  }
                  role="status"
                >
                  {d.state === "ERROR"
                    ? explainTerminalError(d.lastError)
                    : d.state === "DELIVERED" &&
                        d.revision === d.deliveredRevision
                      ? t("m.tb.16")
                      : d.state === "ACTIVE"
                        ? t("m.tb.17")
                        : t("m.tb.18")}
                </p>
                {d.action === "UPSERT" &&
                  ["ERROR", "DELIVERED"].includes(d.state) && (
                    <div className="space-y-2">
                      {d.state === "ERROR" && (
                        <>
                          <p className="text-xs text-[var(--text-muted)]">
                            {t("m.tb.x.fixFirst")}
                          </p>
                          {d.currentPhotoUrl !== d.photoUrl && (
                            <p className="text-xs text-[var(--warning-strong)]">
                              {t("m.tb.x.photoChanged")}
                            </p>
                          )}
                          <button
                            type="button"
                            className="btn-secondary text-xs px-3 py-2 disabled:opacity-50"
                            disabled={
                              retry.isPending ||
                              replacePhoto.isPending ||
                              !d.currentPhotoUrl
                            }
                            onClick={() => retry.mutate(d.id)}
                          >
                            {retry.isPending && retry.variables === d.id
                              ? retry.isPaused
                                ? t("m.tb.19")
                                : t("m.tb.20")
                              : t("m.tb.21")}
                          </button>
                        </>
                      )}
                      <PhotoReplacementForm
                        hospitalId={hospitalId}
                        employeeId={employeeId}
                        deliveryId={d.id}
                        busy={retry.isPending || replacePhoto.isPending}
                        saving={
                          replacePhoto.isPending &&
                          replacePhoto.variables?.deliveryId === d.id
                        }
                        waitingNetwork={replacePhoto.isPaused}
                        error={
                          replacePhoto.isError &&
                          replacePhoto.variables?.deliveryId === d.id
                            ? photoReplacementError(replacePhoto.error)
                            : null
                        }
                        onSave={(file) =>
                          replacePhoto.mutate({ file, deliveryId: d.id })
                        }
                      />
                      {retry.isError && retry.variables === d.id && (
                        <p role="alert" className="text-[var(--danger-strong)] text-xs">
                          {t("m.tb.x.retryFail")}
                        </p>
                      )}
                    </div>
                  )}
                {d.lastError && (
                  <details className="text-xs text-[var(--text-muted)]">
                    <summary className="cursor-pointer">
                      {t("m.tb.x.tech")}
                    </summary>
                    <p className="mt-2 whitespace-pre-wrap break-words">
                      {d.lastError.replace(/^(ERROR|WAIT):/, "")}
                    </p>
                  </details>
                )}
              </div>
            ))
          ) : (
            <p>
              {t("m.tb.x.noError")}
            </p>
          )}
        </div>
      </Dialog>
    </span>
  );
}

function PhotoReplacementForm({
  hospitalId,
  employeeId,
  deliveryId,
  busy,
  saving,
  waitingNetwork,
  error,
  onSave,
}: {
  hospitalId: string;
  employeeId: string;
  deliveryId: string;
  busy: boolean;
  saving: boolean;
  /** So'rov internet yo'qligi sababli hali yuborilmagan (react-query paused) */
  waitingNetwork: boolean;
  error: string | null;
  onSave: (file: File) => void;
}) {
  useT();
  const [file, setFile] = useState<File | null>(null);
  const [checkAttempt, setCheckAttempt] = useState(0);
  const [preview, setPreview] = useState<string | null>(null);
  const [check, setCheck] = useState<{
    valid: boolean;
    pending: boolean;
    error: string | null;
  }>({ valid: false, pending: false, error: null });
  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    let cancelled = false;
    const url = URL.createObjectURL(file);
    setPreview(url);
    setCheck({ valid: false, pending: true, error: null });
    employeesApi
      .validatePhoto(employeeId, file, { targetHospitalId: hospitalId })
      .then((result) => {
        if (!cancelled)
          setCheck({
            valid: result.valid === true,
            pending: false,
            error: result.valid ? null : t("m.tb.22"),
          });
      })
      .catch((err) => {
        if (!cancelled)
          setCheck({
            valid: false,
            pending: false,
            error: photoReplacementError(err, "validate"),
          });
      });
    return () => {
      cancelled = true;
      URL.revokeObjectURL(url);
    };
  }, [file, employeeId, hospitalId, checkAttempt]);
  return (
    <div className="space-y-2 border-t border-[var(--border)] pt-3">
      <label
        className="block text-xs font-semibold"
        htmlFor={`replace-photo-${deliveryId}`}
      >
        {t("m.tb.x.newPhoto")}
      </label>
      <input
        id={`replace-photo-${deliveryId}`}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="block w-full text-xs"
        disabled={busy}
        onChange={(event) => {
          const next = event.target.files?.[0];
          event.target.value = "";
          if (!next) return;
          setFile(null);
          setCheck({ valid: false, pending: false, error: null });
          if (!["image/jpeg", "image/png", "image/webp"].includes(next.type)) {
            setCheck({
              valid: false,
              pending: false,
              error: t("m.tb.9"),
            });
            return;
          }
          if (next.size > 10 * 1024 * 1024) {
            setCheck({
              valid: false,
              pending: false,
              error: t("m.tb.10"),
            });
            return;
          }
          setCheck({ valid: false, pending: true, error: null });
          setFile(next);
        }}
      />
      {preview && (
        <figure className="space-y-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preview}
            alt="Tanlangan yangi surat — hali saqlanmagan"
            className="h-36 w-28 rounded-lg object-contain bg-[var(--bg-hover)]"
          />
          <figcaption className="text-xs text-[var(--text-muted)]">
            {t("m.tb.x.unsaved")}
          </figcaption>
        </figure>
      )}
      {check.pending && (
        <p role="status" className="text-[var(--warning-strong)] text-xs">
          {t("m.tb.x.checking")}
        </p>
      )}
      {check.valid && (
        <p role="status" className="text-[var(--success-strong)] text-xs">
          {t("m.tb.x.oneFace")}
        </p>
      )}
      {check.error && (
        <div className="space-y-2">
          <p role="alert" className="text-[var(--danger-strong)] text-xs">
            {check.error}
          </p>
          {file && (
            <button
              type="button"
              className="text-xs underline"
              disabled={busy || check.pending}
              onClick={() => {
                setCheck({ valid: false, pending: true, error: null });
                setCheckAttempt((n) => n + 1);
              }}
            >
              {t("m.tb.x.recheckFace")}
            </button>
          )}
        </div>
      )}
      <button
        type="button"
        className="btn-secondary text-xs px-3 py-2 disabled:opacity-50"
        disabled={!file || !check.valid || check.pending || busy}
        onClick={() => {
          if (file && check.valid && !busy) onSave(file);
        }}
      >
        {saving
          ? waitingNetwork
            ? t("m.tb.19")
            : "Saqlanmoqda…"
          : t("m.tb.23")}
      </button>
      {error && (
        <p role="alert" className="text-[var(--danger-strong)] text-xs">
          {error}
        </p>
      )}
      <p className="text-xs text-[var(--text-muted)]">
        {t("m.tb.x.saveHint")}
      </p>
    </div>
  );
}

function RejectedDeliveryPhoto({ src }: { src: string }) {
  useT();
  const [failed, setFailed] = useState(false);
  return (
    <figure className="space-y-1">
      {failed ? (
        <p className="text-xs text-[var(--text-muted)]">
          {t("m.tb.x.fileMissing")}
        </p>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={buildPhotoUrl(src)}
          alt="Terminalga yuborish uchun saqlangan yuz rasmi"
          className="h-36 w-28 rounded-lg object-contain bg-[var(--bg-hover)]"
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      )}
      <figcaption className="text-xs text-[var(--text-muted)]">
        {t("m.tb.x.savedPhoto")}
      </figcaption>
    </figure>
  );
}

function explainTerminalError(error: string | null): string {
  const text = error?.replace(/^(ERROR|WAIT):/, "").trim();
  if (!text)
    return t("m.tb.24");
  if (/yuz aniqlanmadi|no.face|face.not.found/i.test(text))
    return t("m.tb.25");
  if (/bir nechta yuz|multiple.face/i.test(text))
    return t("m.tb.26");
  if (/offline|timeout|timed out|ECONN|unreachable/i.test(text))
    return t("m.tb.27");
  if (/unauthorized|forbidden|401|403|password/i.test(text))
    return t("m.tb.28");
  if (/Content Error|badParameters|invalid.*(content|parameter)/i.test(text))
    return t("m.tb.29");
  if (/face|picture|image|surat|rasm|yuz/i.test(text))
    return t("m.tb.x.notConfirmed", { text });
  return t("m.tb.x.failed", { text });
}

function photoReplacementError(
  error: unknown,
  stage: "validate" | "save" = "save",
): string {
  const err = error as {
    message?: string;
    code?: string;
    response?: { data?: { message?: string | string[] } };
  };
  if (err.code === "ECONNABORTED" || (!err.response && err.code))
    return stage === "validate"
      ? t("m.tb.30")
      : t("m.tb.31");
  const message = err.response?.data?.message;
  return Array.isArray(message)
    ? message.join(" ")
    : message ||
        err.message ||
        t("m.tb.32");
}
