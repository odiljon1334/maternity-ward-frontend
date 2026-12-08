"use client";
import { t, useT } from "@/lib/i18n";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Baby, Building2, Check, ExternalLink, Loader2, Map as MapIcon, MapPinned, PauseCircle, Pencil, PlayCircle, Plus, School, Search, Trash2, Users, X,
} from "lucide-react";
import { employeesApi, workSitesApi, type WorkSite, type LegacyCenter } from "@/lib/api";
import { Dialog, useConfirmation } from "@/components/ui";
import { cn, naturalCompare } from "@/lib/utils";
import { matchesSearch } from "@/lib/search";
import { LocationPicker, MAX_PICK_ACCURACY_M, type PickedLocation } from "./LocationPicker";
import { apiErrorText } from "./GeofencePanel";

type ApiError = { response?: { data?: { message?: string | string[] } } };

interface EmployeeHit {
  id: string;
  fullName: string;
  position?: { name: string } | null;
}

/**
 * Ish joylari (FAZA 6, 4b) — muassasa xodimlari yo'naltiriladigan
 * qo'shimcha joylar: maktab, bog'cha, harbiy komissariat, sport zal...
 * Xodim asosiy binoda VA o'ziga biriktirilgan istalgan ish joyida check-in
 * qila oladi.
 *
 * `targetHospitalId` — faqat SUPER/ASSISTANT admin uchun (DIRECTOR/ADMIN
 * uchun backend muassasani JWT'dan oladi).
 */
export function WorkSitesPanel({ targetHospitalId }: { targetHospitalId?: string }) {
  useT();
  const qc = useQueryClient();
  const { confirm } = useConfirmation();
  const key = ["work-sites", targetHospitalId ?? "me"];
  const legacyKey = ["work-sites-legacy", targetHospitalId ?? "me"];

  const { data: sites = [], isLoading } = useQuery({
    queryKey: key,
    queryFn: () => workSitesApi.list(targetHospitalId),
    staleTime: 30_000,
  });
  const { data: legacy = [] } = useQuery({
    queryKey: legacyKey,
    queryFn: () => workSitesApi.legacyCenters(targetHospitalId),
    staleTime: 60_000,
  });

  const [editing, setEditing] = useState<WorkSite | "new" | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "inactive" | "empty">("all");
  const sorted = useMemo(() => [...sites].sort((a, b) => naturalCompare(a.name, b.name)), [sites]);
  const counts = useMemo(
    () => ({
      all: sites.length,
      active: sites.filter((x) => x.isActive).length,
      inactive: sites.filter((x) => !x.isActive).length,
      empty: sites.filter((x) => x.employeeCount === 0).length,
    }),
    [sites],
  );
  const visible = sorted.filter(
    (x) =>
      (filter === "all" ||
        (filter === "active" && x.isActive) ||
        (filter === "inactive" && !x.isActive) ||
        (filter === "empty" && x.employeeCount === 0)) &&
      (!query.trim() || matchesSearch(query, [x.name, x.address])),
  );
  const [assigning, setAssigning] = useState<WorkSite | null>(null);
  const [approving, setApproving] = useState<LegacyCenter | null>(null);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: key });
    qc.invalidateQueries({ queryKey: legacyKey });
  };
  const onError = (e: ApiError) => toast.error(apiErrorText(e));

  const toggleMut = useMutation({
    mutationFn: (s: WorkSite) => workSitesApi.update(s.id, { isActive: !s.isActive }, targetHospitalId),
    onSuccess: () => { invalidate(); toast.success(t("m.s8.1")); },
    onError,
  });
  const removeMut = useMutation({
    mutationFn: (id: string) => workSitesApi.remove(id, targetHospitalId),
    onSuccess: () => { invalidate(); toast.success(t("m.s8.2")); },
    onError,
  });
  const rejectMut = useMutation({
    mutationFn: (employeeId: string) => workSitesApi.rejectLegacy(employeeId, targetHospitalId),
    onSuccess: () => { invalidate(); toast.success(t("m.s8.3")); },
    onError,
  });

  return (
    <div className="card flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-[-.01em]">{t("m.s8.4")}</h2>
          <p className="mt-[3px] text-[13px] text-[var(--text-muted)]">{t("m.s8.5")}</p>
        </div>
        <button type="button" onClick={() => setEditing("new")} className="btn-primary"><Plus className="h-4 w-4" />{t("m.s8.6")}</button>
      </div>

      {sites.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 rounded-[14px] bg-[var(--bg-soft)] p-1" role="group" aria-label={t("m.s8.7")}>
            {([["all", t("m.s8.8")], ["active", t("m.s8.9")], ["inactive", t("m.s8.10")], ["empty", t("m.s8.11")]] as const).map(([v, label]) => (
              <button key={v} type="button" aria-pressed={filter === v} onClick={() => setFilter(v)}
                className={cn("h-8 whitespace-nowrap rounded-[10px] px-3 text-[13px] font-semibold transition-colors",
                  filter === v ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-card" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]")}>
                {label} <span className="tabular-nums opacity-60">{counts[v]}</span>
              </button>
            ))}
          </div>
          {sites.length > 5 && (
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("m.s8.12")} className="input-field !pl-10" />
            </div>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="flex flex-col gap-2.5">{[1, 2, 3].map((i) => <div key={i} className="h-[74px] animate-pulse rounded-2xl bg-[var(--bg-soft)]" />)}</div>
      ) : visible.length === 0 ? (
        <div className="flex flex-col items-center px-5 py-12 text-center text-[13px] text-[var(--text-muted)]">
          <MapPinned className="mb-2 h-8 w-8 opacity-60" />{sites.length ? t("m.s8.13") : t("m.s8.14")}
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {visible.map((s, i) => (
            <div key={s.id} style={{ animationDelay: `${Math.min(i, 10) * 25}ms` }}
              className={cn("oc-row grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-[var(--border)] p-3 transition-[border-color,opacity] hover:border-[var(--brand)]", !s.isActive && "opacity-60")}>
              <span className="grid h-10 w-10 place-items-center rounded-[13px] bg-[var(--brand-soft)] text-[var(--brand-strong)]">
                {/maktab/i.test(s.name) ? <School className="h-[19px] w-[19px]" /> : /bog/i.test(s.name) ? <Baby className="h-[19px] w-[19px]" /> : <Building2 className="h-[19px] w-[19px]" />}
              </span>
              <div className="min-w-0">
                <b className="flex items-center gap-2 font-semibold"><span className="truncate" title={s.name}>{s.name}</span>
                  {!s.isActive && <span className="rounded-full bg-[var(--bg-soft)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--text-muted)]">{t("m.s8.10")}</span>}</b>
                <small className="block truncate text-[12.5px] text-[var(--text-muted)]">{s.address || t("m.s8.16")} {t("m.s8.15", { gpsRadius: s.gpsRadius })}</small>
                <button type="button" onClick={() => setAssigning(s)} className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--brand-strong)]">
                  <Users className="h-3.5 w-3.5" />{s.employeeCount > 0 ? t("m.u.emps", { n: s.employeeCount }) : t("m.s8.17")}
                </button>
              </div>
              <div className="flex gap-0.5">
                <a href={`https://yandex.uz/maps/?pt=${s.gpsLng},${s.gpsLat}&z=17&l=map`} target="_blank" rel="noopener noreferrer" aria-label={t("m.s8.18")} title={t("m.s8.18")}
                  className="grid h-8 w-8 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]"><MapIcon className="h-4 w-4" /></a>
                <button type="button" onClick={() => toggleMut.mutate(s)} disabled={toggleMut.isPending} aria-label={s.isActive ? t("m.s8.19") : t("m.s8.20")} title={s.isActive ? t("m.s8.19") : t("m.s8.20")}
                  className="grid h-8 w-8 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]">
                  {s.isActive ? <PauseCircle className="h-4 w-4" /> : <PlayCircle className="h-4 w-4" />}
                </button>
                <button type="button" onClick={() => setEditing(s)} aria-label={t("m.s8.21")} title={t("m.s8.21")} className="grid h-8 w-8 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]"><Pencil className="h-4 w-4" /></button>
                <button type="button" aria-label={t("m.s8.22")} title={t("m.s8.22")} className="grid h-8 w-8 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--danger-strong)]"
                  onClick={() => void confirm({
                    title: t("m.ws2.delTitle"),
                    description: s.employeeCount ? t("m.ws2.delDescN", { name: s.name, n: s.employeeCount }) : t("m.ws2.delDesc", { name: s.name }),
                    confirmLabel: t("m.s8.22"), tone: "danger",
                  }).then((ok) => ok && removeMut.mutate(s.id))}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {legacy.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-[var(--border)] pt-4">
          <p className="text-[13px] font-semibold">{t("m.s8.23", { length: legacy.length })}</p>
          <p className="text-xs text-[var(--text-muted)]">{t("m.s8.24")}</p>
          {legacy.map((l) => (
            <div key={l.employeeId} className="flex items-center gap-3 rounded-[14px] border border-[var(--border)] px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{l.fullName}{l.position && <span className="font-normal text-[var(--text-muted)]"> · {l.position}</span>}</p>
                <p className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
                  {l.distanceFromMain != null ? (l.distanceFromMain >= 1000 ? t("m.ws2.fromMainKm", { d: (l.distanceFromMain / 1000).toFixed(1) }) : t("m.ws2.fromMainM", { d: l.distanceFromMain })) : t("m.ws2.noMain")}
                  <a href={`https://yandex.uz/maps/?pt=${l.gpsLng},${l.gpsLat}&z=17`} target="_blank" rel="noopener noreferrer" className="ml-1 inline-flex items-center gap-0.5 text-[var(--brand-strong)] hover:underline">{t("m.ws2.onMap")} <ExternalLink className="h-3 w-3" /></a>
                </p>
              </div>
              <button type="button" onClick={() => setApproving(l)} className="btn-secondary !min-h-8 !px-2.5 !text-xs"><Check className="h-3.5 w-3.5" />{t("m.s8.25")}</button>
              <button type="button" aria-label={t("m.s8.26")} className="grid h-8 w-8 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger-strong)]"
                onClick={() => void confirm({
                  title: t("m.s8.27"),
                  description: t("m.s8.28", { fullName: l.fullName }),
                  confirmLabel: t("m.s8.22"), tone: "warning",
                }).then((ok) => ok && rejectMut.mutate(l.employeeId))}>
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <WorkSiteDialog
          site={editing === "new" ? null : editing}
          targetHospitalId={targetHospitalId}
          onClose={() => setEditing(null)}
          onSaved={invalidate}
        />
      )}
      {assigning && (
        <AssignEmployeesDialog
          site={assigning}
          targetHospitalId={targetHospitalId}
          onClose={() => setAssigning(null)}
          onSaved={invalidate}
        />
      )}
      {approving && (
        <ApproveLegacyDialog
          center={approving}
          targetHospitalId={targetHospitalId}
          onClose={() => setApproving(null)}
          onSaved={invalidate}
        />
      )}
    </div>
  );
}

// ─── Qo'shish / tahrirlash ─────────────────────────────────────────────────────
function WorkSiteDialog({
  site, targetHospitalId, onClose, onSaved,
}: {
  site: WorkSite | null;
  targetHospitalId?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  useT();
  const [name, setName] = useState(site?.name ?? "");
  const [address, setAddress] = useState(site?.address ?? "");
  const [radius, setRadius] = useState(site?.gpsRadius ?? 200);
  const [point, setPoint] = useState<PickedLocation | null>(
    site ? { lat: site.gpsLat, lng: site.gpsLng } : null,
  );

  const mut = useMutation({
    mutationFn: () => {
      const body = {
        name: name.trim(),
        address: address.trim() || undefined,
        lat: point!.lat,
        lng: point!.lng,
        radius,
        ...(point?.accuracy !== undefined ? { accuracy: Math.round(point.accuracy) } : {}),
      };
      return site
        ? workSitesApi.update(site.id, body, targetHospitalId)
        : workSitesApi.create(body, targetHospitalId);
    },
    onSuccess: () => {
      onSaved();
      toast.success(site ? t("m.s8.29") : t("m.s8.30"));
      onClose();
    },
    onError: (e: ApiError) => toast.error(apiErrorText(e)),
  });

  const radiusValid = radius >= 50 && radius <= 2000;
  const accuracyTooLow = point?.accuracy !== undefined && point.accuracy > MAX_PICK_ACCURACY_M;
  const canSave = name.trim().length >= 2 && !!point && radiusValid && !accuracyTooLow;

  return (
    <Dialog
      open
      onClose={onClose}
      title={site ? t("m.s8.31") : t("m.s8.32")}
      className="max-w-2xl"
      footer={
        <>
          <button onClick={onClose} className="btn-secondary py-2 px-4 text-sm">{t("m.s8.33")}</button>
          <button
            onClick={() => mut.mutate()}
            disabled={!canSave || mut.isPending}
            className="btn-primary py-2 px-4 text-sm gap-1.5"
          >
            {mut.isPending && <Loader2 className="w-4 h-4 animate-spin" />} {t("m.s8.25")}</button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-xs text-[var(--text-muted)] space-y-1">
            <span>{t("m.s8.34")}</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field text-sm"
              placeholder="Masalan: 12-maktab"
              maxLength={120}
            />
          </label>
          <label className="text-xs text-[var(--text-muted)] space-y-1">
            <span>{t("m.s8.35")}</span>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="input-field text-sm"
              placeholder={t("m.s8.36")}
              maxLength={255}
            />
          </label>
        </div>
        <LocationPicker
          value={point}
          onChange={setPoint}
          radius={radiusValid ? radius : undefined}
          height={280}
          search={{
            targetHospitalId,
            // Nom/manzil bo'sh bo'lsa — topilgan joydan to'ldiriladi
            onPlace: (p) => {
              if (p.source === "COORDS") return;
              if (!name.trim()) setName(p.name.slice(0, 120));
              if (!address.trim() && p.address) setAddress(p.address.slice(0, 255));
            },
          }}
        />
        <label className="text-xs text-[var(--text-muted)] space-y-1 block max-w-[200px]">
          <span>{t("m.s8.37")}</span>
          <input
            type="number"
            min={50}
            max={2000}
            step={10}
            value={radius}
            onChange={(e) => setRadius(Number(e.target.value))}
            className="input-field text-sm py-1.5"
          />
        </label>
      </div>
    </Dialog>
  );
}

// ─── Xodimlarni biriktirish ────────────────────────────────────────────────────
function AssignEmployeesDialog({
  site, targetHospitalId, onClose, onSaved,
}: {
  site: WorkSite;
  targetHospitalId?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  useT();
  const [selected, setSelected] = useState<Map<string, string>>(new Map());
  const [search, setSearch] = useState("");

  const { data: current, isLoading } = useQuery({
    queryKey: ["work-site-employees", site.id],
    queryFn: () => workSitesApi.employees(site.id, targetHospitalId),
  });
  useEffect(() => {
    if (current) setSelected(new Map(current.map((e) => [e.id, e.fullName])));
  }, [current]);

  const term = search.trim();
  const { data: found = [], isFetching } = useQuery({
    queryKey: ["work-site-emp-search", targetHospitalId ?? "me", term],
    queryFn: () =>
      employeesApi
        .list({ search: term, limit: 20, ...(targetHospitalId ? { targetHospitalId } : {}) })
        .then((r: { data?: unknown }) => (Array.isArray(r?.data) ? (r.data as EmployeeHit[]) : [])),
    enabled: term.length >= 2,
    staleTime: 15_000,
  });

  const toggle = (id: string, fullName: string) =>
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(id)) next.delete(id);
      else next.set(id, fullName);
      return next;
    });

  const mut = useMutation({
    mutationFn: () => workSitesApi.setEmployees(site.id, Array.from(selected.keys()), targetHospitalId),
    onSuccess: () => {
      onSaved();
      toast.success(t("m.s8.38"));
      onClose();
    },
    onError: (e: ApiError) => toast.error(apiErrorText(e)),
  });

  const selectedList = useMemo(
    () => Array.from(selected.entries()).sort((a, b) => a[1].localeCompare(b[1])),
    [selected],
  );

  return (
    <Dialog
      open
      onClose={onClose}
      title={t("m.s8.39", { name: site.name })}
      description={t("m.s8.40")}
      className="max-w-lg"
      footer={
        <>
          <button onClick={onClose} className="btn-secondary py-2 px-4 text-sm">{t("m.s8.33")}</button>
          <button
            onClick={() => mut.mutate()}
            disabled={isLoading || mut.isPending}
            className="btn-primary py-2 px-4 text-sm gap-1.5"
          >
            {mut.isPending && <Loader2 className="w-4 h-4 animate-spin" />} {t("m.s8.41", { size: selected.size })}</button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field text-sm pl-9"
            placeholder={t("m.s8.42")}
            autoFocus
          />
        </div>

        {term.length >= 2 && (
          <div className="max-h-48 overflow-y-auto space-y-1 rounded-xl border border-[var(--border)] p-1">
            {isFetching && found.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] p-2">Qidirilmoqda...</p>
            ) : found.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] p-2">{t("m.s8.43")}</p>
            ) : (
              found.map((e) => (
                <label
                  key={e.id}
                  className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selected.has(e.id)}
                    onChange={() => toggle(e.id, e.fullName)}
                  />
                  <span className="text-sm text-[var(--text-primary)] truncate">{e.fullName}</span>
                  <span className="text-xs text-[var(--text-muted)] truncate">{e.position?.name ?? ""}</span>
                </label>
              ))
            )}
          </div>
        )}

        <div>
          <p className="text-xs font-semibold text-[var(--text-primary)] mb-1.5">{t("m.s8.44", { size: selected.size })}</p>
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin text-[var(--text-muted)]" />
          ) : selectedList.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">{t("m.s8.45")}</p>
          ) : (
            <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
              {selectedList.map(([id, fullName]) => (
                <span
                  key={id}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-hover)] px-2.5 py-1 text-xs text-[var(--text-primary)]"
                >
                  {fullName}
                  <button onClick={() => toggle(id, fullName)} aria-label={t("m.s8.46", { fullName })}>
                    <X className="w-3 h-3 text-[var(--text-muted)] hover:text-[var(--danger-strong)]" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
}

// ─── Eski shaxsiy markazni ish joyiga aylantirish ──────────────────────────────
function ApproveLegacyDialog({
  center, targetHospitalId, onClose, onSaved,
}: {
  center: LegacyCenter;
  targetHospitalId?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  useT();
  const [name, setName] = useState("");
  const [radius, setRadius] = useState(Math.max(100, center.gpsRadius));
  const mut = useMutation({
    mutationFn: () => workSitesApi.approveLegacy(center.employeeId, { name: name.trim(), radius }, targetHospitalId),
    onSuccess: () => {
      onSaved();
      toast.success(t("m.s8.47"));
      onClose();
    },
    onError: (e: ApiError) => toast.error(apiErrorText(e)),
  });
  const radiusValid = radius >= 50 && radius <= 2000;

  return (
    <Dialog
      open
      onClose={onClose}
      title={t("m.s8.48")}
      description={t("m.s8.49", { fullName: center.fullName })}
      className="max-w-lg"
      footer={
        <>
          <button onClick={onClose} className="btn-secondary py-2 px-4 text-sm">{t("m.s8.33")}</button>
          <button
            onClick={() => mut.mutate()}
            disabled={name.trim().length < 2 || !radiusValid || mut.isPending}
            className="btn-primary py-2 px-4 text-sm gap-1.5"
          >
            {mut.isPending && <Loader2 className="w-4 h-4 animate-spin" />} {t("m.s8.25")}</button>
        </>
      }
    >
      <div className="space-y-3">
        <LocationPicker
          value={{ lat: center.gpsLat, lng: center.gpsLng }}
          onChange={() => undefined}
          radius={radiusValid ? radius : undefined}
          height={220}
          readOnly
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-xs text-[var(--text-muted)] space-y-1">
            <span>{t("m.s8.50")}</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field text-sm"
              placeholder="Masalan: 5-bog'cha"
              autoFocus
              maxLength={120}
            />
          </label>
          <label className="text-xs text-[var(--text-muted)] space-y-1">
            <span>{t("m.s8.51")}</span>
            <input
              type="number"
              min={50}
              max={2000}
              step={10}
              value={radius}
              onChange={(e) => setRadius(Number(e.target.value))}
              className="input-field text-sm"
            />
          </label>
        </div>
      </div>
    </Dialog>
  );
}
