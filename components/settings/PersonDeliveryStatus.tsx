"use client";
import { t, useT } from "@/lib/i18n";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  hikvisionApi,
  photoUrl,
  type PersonDeliveryFilter,
  type TerminalSyncJob,
} from "@/lib/api";
import { toast } from "sonner";

const states: Record<string, string> = {
  get WAITING() { return t("m.s5.1"); },
  get ACTIVE() { return t("m.s5.2"); },
  get DELIVERED() { return t("m.s5.3"); },
  get ERROR() { return t("m.s5.4"); },
};
const actions: Record<string, string> = {
  get UPSERT() { return t("m.s5.5"); },
  get BLOCK() { return t("m.s5.6"); },
  get DELETE() { return t("m.s5.7"); },
};
const filters: { key: PersonDeliveryFilter; label: string; color: string }[] = [
  { key: "DELIVERED", get label() { return t("m.s5.8"); }, color: "bg-[var(--success)]" },
  { key: "WAITING", get label() { return t("m.s5.1"); }, color: "bg-[var(--warning)]" },
  { key: "ERROR", get label() { return t("m.s5.4"); }, color: "bg-[var(--danger)]" },
  { key: "NO_PHOTO", get label() { return t("m.s5.9"); }, color: "bg-[var(--border-strong)]" },
];

function DeliveryPhoto({
  src,
  name,
  sent,
}: {
  src: string;
  name: string;
  sent: boolean;
}) {
  useT();
  const [failed, setFailed] = useState(false);
  if (failed)
    return (
      <p className="text-[var(--text-muted)]">{t("m.s5.10")}</p>
    );
  return (
    <figure className="space-y-1">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={t("m.s5.11", { name })}
        loading="lazy"
        referrerPolicy="no-referrer"
        className="h-40 w-32 object-contain rounded-lg bg-[var(--bg-hover)]"
        onError={() => setFailed(true)}
      />
      <figcaption className="text-[var(--text-muted)]">
        {sent
          ? t("m.s5.12")
          : t("m.s5.13")}
      </figcaption>
    </figure>
  );
}

export function PersonDeliveryStatus({
  hospitalId,
  employeeId,
  job,
}: {
  hospitalId?: string;
  employeeId?: string;
  job?: TerminalSyncJob | null;
}) {
  useT();
  const [filter, setFilter] = useState<PersonDeliveryFilter>("ALL");
  const [page, setPage] = useState(1);
  const [opened, setOpened] = useState<string | null>(null);
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["person-deliveries", hospitalId, employeeId, filter, page],
    queryFn: () =>
      hikvisionApi.personDeliveryPeople(hospitalId!, employeeId, filter, page),
    enabled: !!hospitalId,
    refetchInterval: (q) =>
      job?.state === "RUNNING" || (q.state.data?.counts.WAITING ?? 0) > 0
        ? 3000
        : false,
    retry: 1,
  });
  const retry = useMutation({
    mutationFn: (id: string) =>
      hikvisionApi.retryPersonDelivery(hospitalId!, id),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: ["person-deliveries", hospitalId],
      });
    },
    onError: () => toast.error(t("m.s5.14")),
  });
  if (!hospitalId) return null;
  const data = query.data;
  const select = (next: PersonDeliveryFilter) => {
    setFilter(next);
    setPage(1);
    setOpened(null);
  };
  return (
    <section className="flex flex-col gap-3" aria-label={t("m.s5.15")}>
      {job?.state === "RUNNING" && (
        <p role="status" className="text-xs text-[var(--text-muted)]">{t("m.s5.16")}</p>
      )}
      {job?.state === "FAILED" && (
        <p role="alert" className="text-xs text-[var(--danger-strong)]">{job.message || t("m.s5.17")}</p>
      )}
      {query.isLoading && <div className="h-8 w-2/3 animate-pulse rounded-full bg-[var(--bg-soft)]" />}
      {query.isError && (
        <p role="alert" className="text-xs text-[var(--danger-strong)]">{t("m.s5.18")}{" "}
          <button type="button" className="underline" onClick={() => void query.refetch()}>{t("m.s5.19")}</button>
        </p>
      )}
      {data && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {([{ key: "ALL" as PersonDeliveryFilter, label: t("m.s5.20"), color: "" }, ...filters]).map((f) => (
              <button type="button" key={f.key} aria-pressed={filter === f.key} onClick={() => select(f.key)}
                className={`flex h-8 items-center gap-1.5 rounded-full border px-[11px] text-[12.5px] font-semibold transition-colors ${filter === f.key ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-card)]" : "border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-soft)]"}`}>
                {f.color && <i className={`h-2 w-2 rounded-full ${f.color}`} />}{f.label}
                <em className="not-italic tabular-nums opacity-75">{f.key === "ALL" ? data.total : data.counts[f.key]}</em>
              </button>
            ))}
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            {t("m.s5.21", { DELIVERED: data.counts.DELIVERED })}{" "}
            {t("m.s5.22", { NO_PHOTO: data.counts.NO_PHOTO })}</p>
          {filter === "NO_PHOTO" && (
            <p className="text-xs text-[var(--warning-strong)]">{t("m.s5.23")}</p>
          )}
          {!data.employees.length && (
            <p className="text-xs text-[var(--text-muted)]">{t("m.s5.24")}</p>
          )}
          <div className="max-h-80 overflow-y-auto space-y-2">
            {data.employees.map((employee) => {
              const failed = employee.deliveries.some(
                (d) => d.state === "ERROR",
              );
              const expanded = opened === employee.id;
              return (
                <article
                  key={employee.id}
                  className="rounded-lg bg-[var(--bg-card)] p-3 text-xs space-y-2"
                >
                  <button
                    type="button"
                    className="w-full text-left"
                    onClick={() => setOpened(expanded ? null : employee.id)}
                    aria-expanded={expanded}
                  >
                    <span className="block font-medium">
                      {employee.fullName}
                    </span>
                    <span className="block text-[var(--text-muted)] mt-1">
                      Bo‘lim: {employee.department || "—"} {t("m.s5.25")}{" "}
                      {employee.position || "—"}
                    </span>
                    {filter !== "NO_PHOTO" && (
                      <span
                        className={`block mt-1 ${failed ? "text-[var(--danger-strong)]" : "text-[var(--text-muted)]"}`}
                      >
                        {!employee.photoUrl && !employee.deliveries.length
                          ? t("m.s5.9")
                          : failed
                            ? t("m.s5.26")
                            : employee.deliveries
                                .map(
                                  (d) =>
                                    `${d.terminalName}: ${d.state === "DELIVERED" && d.action === "UPSERT" ? t("m.s5.27") : (states[d.state] ?? d.state)}`,
                                )
                                .join(" · ")}
                      </span>
                    )}
                  </button>
                  {expanded && (
                    <div className="space-y-3 border-t border-[var(--border)] pt-2">
                      <Link
                        href={`/dashboard/employees/${employee.id}`}
                        className="inline-block underline"
                      >{t("m.s5.28")}{employee.employeeNo ? ` · ${employee.employeeNo}` : ""}
                      </Link>
                      {employee.deliveries.map((d) => {
                        const image = d.photoUrl || employee.photoUrl;
                        const safeImage = image?.startsWith("/uploads/")
                          ? photoUrl(image)
                          : undefined;
                        return (
                          <div key={d.id} className="space-y-2">
                            <p>
                              {d.terminalName} · {actions[d.action] ?? d.action}{" "}
                              · {states[d.state] ?? d.state}
                            </p>
                            {d.lastError && (
                              <p className="text-[var(--danger-strong)] break-words">
                                {d.lastError.replace(/^(ERROR|WAIT):/, "")}
                              </p>
                            )}
                            {d.state === "ERROR" && d.action === "UPSERT" && (
                              <>
                                {safeImage ? (
                                  <DeliveryPhoto
                                    key={safeImage}
                                    src={safeImage}
                                    name={employee.fullName}
                                    sent={!!d.photoUrl}
                                  />
                                ) : (
                                  <p className="text-[var(--text-muted)]">{t("m.s5.29")}</p>
                                )}
                              </>
                            )}
                            {d.state === "ERROR" && (
                              <button
                                type="button"
                                className="underline"
                                disabled={retry.isPending}
                                onClick={() => retry.mutate(d.id)}
                              >{t("m.s5.30")}</button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
          {data.total > 30 && (
            <div className="flex justify-between text-xs">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => {
                  setPage(page - 1);
                  setOpened(null);
                }}
              >{t("m.s5.31")}</button>
              <span>
                {page} / {Math.ceil(data.total / 30)}
              </span>
              <button
                type="button"
                disabled={page * 30 >= data.total}
                onClick={() => {
                  setPage(page + 1);
                  setOpened(null);
                }}
              >{t("m.s5.32")}</button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
