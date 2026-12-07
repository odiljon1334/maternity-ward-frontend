"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  CalendarRange,
  Hospital,
  Info,
  LockKeyhole,
  MapPin,
  Megaphone,
  Navigation,
  Radar,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  ShieldPlus,
  Siren,
  UsersRound,
} from "lucide-react";
import { Topbar } from "@/components/layout/Topbar";
import { StatePanel } from "@/components/ui";
import { operationalCenterApi } from "@/lib/api";
import { useAuthStore } from "@/stores/auth";
import { cn, getAvatarColor, getInitials, isSuperLike } from "@/lib/utils";
import { OpenShiftBoard, OpenShiftDialog, type OpenShiftPrefill } from "@/components/operational/OpenShiftExchange";

type ModeKey = "STANDARD" | "POST_COVERAGE" | "FLEXIBLE";
type RiskLevel = "CRITICAL" | "WARNING" | "SAFE";

type Candidate = {
  employeeId: string;
  fullName: string;
  departmentName: string | null;
  positionName: string | null;
  reason: string;
};

type RiskItem = {
  id: string;
  level: RiskLevel;
  kind: string;
  unitName: string;
  departmentName: string | null;
  title: string;
  description: string;
  employeeId?: string;
  employeeName?: string;
  startsAt?: string | null;
  evidence: Array<{ label: string; value: string }>;
  candidates?: Candidate[];
  action: { label: string; href: string };
  openShift?: { departmentId: string; shiftId: string; date: string; absentEmployeeId: string };
};

/** Bo'sh smenani e'lon qila oladigan rollar (backend bilan bir xil) */
const OPEN_SHIFT_MANAGERS = ["DIRECTOR", "ADMIN", "SUPER_ADMIN", "ASSISTANT_ADMIN"];

type ModeData = {
  enabled: boolean;
  disabledReason?: string;
  metrics: { critical: number; warning: number; safe: number; monitored: number };
  items: RiskItem[];
};

type Overview = {
  hospital: { id: string; name: string; schedulePlanningMode: string };
  generatedAt: string;
  range: { start: string; end: string };
  modes: Record<ModeKey, ModeData>;
};

const MODE_META: Record<ModeKey, { label: string; short: string; description: string; icon: typeof CalendarDays }> = {
  STANDARD: {
    label: "Grafik",
    short: "Grafik",
    description: "Grafik, davomat va smena almashish asosida",
    icon: CalendarDays,
  },
  POST_COVERAGE: {
    label: "24/7 postlar",
    short: "24/7",
    description: "Faqat post rejimi yoqilgan muassasalar uchun",
    icon: ShieldPlus,
  },
  FLEXIBLE: {
    label: "Flexible / GPS",
    short: "GPS",
    description: "Mobil check-in va joylashuv signallari asosida",
    icon: Navigation,
  },
};

const LEVEL_META: Record<RiskLevel, { label: string; group: string; icon: typeof Siren; pill: string; dot: string }> = {
  CRITICAL: {
    label: "Kritik xavf",
    group: "Kritik — hozir harakat",
    icon: Siren,
    pill: "bg-[var(--danger-soft)] text-[var(--danger-strong)]",
    dot: "oc-crit bg-[var(--danger)]",
  },
  WARNING: {
    label: "Diqqat talab",
    group: "Diqqat — tekshirish",
    icon: AlertTriangle,
    pill: "bg-[var(--warning-soft)] text-[var(--warning-strong)]",
    dot: "bg-[var(--warning)]",
  },
  SAFE: {
    label: "Xavfsiz",
    group: "Xavfsiz",
    icon: BadgeCheck,
    pill: "bg-[var(--success-soft)] text-[var(--success-strong)]",
    dot: "bg-[var(--success)]",
  },
};

const UZ_MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];

function formatDateRange(start: string, end: string) {
  const format = (value: string) => {
    const d = new Date(`${value}T00:00:00`);
    return `${d.getDate()}-${UZ_MONTHS[d.getMonth()]}`;
  };
  return `${format(start)} – ${format(end)}`;
}

const hhmm = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

/** "hozir" / "12 soniya oldin" / "3 daqiqa oldin" — har soniyada yangilanadi */
function useAgo(ts: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.round((now - ts) / 1000));
  return s < 5 ? "hozir" : s < 60 ? `${s} soniya oldin` : `${Math.round(s / 60)} daqiqa oldin`;
}

const METRIC_TONE = {
  danger: "bg-[var(--danger-soft)] text-[var(--danger-strong)]",
  warning: "bg-[var(--warning-soft)] text-[var(--warning-strong)]",
  success: "bg-[var(--success-soft)] text-[var(--success-strong)]",
  brand: "bg-[var(--brand-soft)] text-[var(--brand-strong)]",
} as const;

function MetricCard({
  label,
  value,
  icon: Icon,
  tone,
  alert,
}: {
  label: string;
  value: number;
  icon: typeof Siren;
  tone: keyof typeof METRIC_TONE;
  alert?: boolean;
}) {
  return (
    <article className="card flex min-w-0 items-center gap-3 px-4 py-3.5">
      <span className={cn("grid h-10 w-10 flex-shrink-0 place-items-center rounded-[13px]", METRIC_TONE[tone])}>
        <Icon className="h-[19px] w-[19px]" aria-hidden />
      </span>
      <div className="min-w-0">
        <span className="block truncate text-[12.5px] text-[var(--text-muted)]">{label}</span>
        <b className={cn("block text-2xl font-semibold leading-tight tracking-tight tabular-nums", alert && value > 0 && "text-[var(--danger-strong)]")}>
          {value}
        </b>
      </div>
    </article>
  );
}

function ModeCard({
  modeKey,
  data,
  active,
  onClick,
}: {
  modeKey: ModeKey;
  data?: ModeData;
  active: boolean;
  onClick: () => void;
}) {
  const meta = MODE_META[modeKey];
  const Icon = meta.icon;
  const enabled = data?.enabled !== false;
  const m = data?.metrics;
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        "flex min-w-0 flex-col gap-2 rounded-[18px] border bg-[var(--bg-card)] px-4 py-3.5 text-left transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-px",
        active ? "border-[var(--brand)] shadow-[0_0_0_3px_var(--brand-soft)]" : "border-[var(--border)]",
      )}
    >
      <span className="flex items-center gap-2.5">
        <span className={cn("grid h-[34px] w-[34px] flex-shrink-0 place-items-center rounded-[11px]", active ? "bg-[var(--brand)] text-white" : "bg-[var(--bg-soft)]")}>
          <Icon className="h-[18px] w-[18px]" aria-hidden />
        </span>
        <b className="truncate text-[14.5px] font-semibold">
          <span className="hidden sm:inline">{meta.label}</span>
          <span className="sm:hidden">{meta.short}</span>
        </b>
      </span>
      <small className="hidden text-xs leading-snug text-[var(--text-muted)] sm:block">{meta.description}</small>
      <span className="flex flex-wrap gap-1.5 text-[11.5px] font-bold tabular-nums">
        {!enabled ? (
          <span className="rounded-full bg-[var(--bg-soft)] px-2 py-0.5 text-[var(--text-muted)]">Yoqilmagan</span>
        ) : (
          <>
            {m?.critical ? <span className="rounded-full bg-[var(--danger-soft)] px-2 py-0.5 text-[var(--danger-strong)]">{m.critical} kritik</span> : null}
            {m?.warning ? <span className="rounded-full bg-[var(--warning-soft)] px-2 py-0.5 text-[var(--warning-strong)]">{m.warning} diqqat</span> : null}
            {!m?.critical && !m?.warning ? <span className="rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[var(--success-strong)]">Xavfsiz</span> : null}
          </>
        )}
      </span>
    </button>
  );
}

function RiskRow({ item, active, onClick, index }: { item: RiskItem; active: boolean; onClick: () => void; index: number }) {
  const meta = LEVEL_META[item.level];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "true" : undefined}
      style={{ animationDelay: `${index * 35}ms` }}
      className={cn(
        "oc-row grid w-full grid-cols-[10px_minmax(0,1fr)_auto] items-start gap-3 rounded-[14px] px-2.5 py-[11px] text-left transition-colors",
        active ? "bg-[var(--brand-soft)]" : "hover:bg-[var(--bg-soft)]",
      )}
    >
      <span className={cn("mt-[5px] h-2.5 w-2.5 rounded-full", meta.dot)} aria-hidden />
      <span className="min-w-0">
        <b className="block text-[13.5px] font-semibold leading-snug">{item.title}</b>
        <small className="block truncate text-xs text-[var(--text-muted)]">
          {item.unitName}
          {item.departmentName && item.departmentName !== item.unitName ? ` · ${item.departmentName}` : ""}
        </small>
      </span>
      <time className="whitespace-nowrap text-xs tabular-nums text-[var(--text-muted)]">{hhmm(item.startsAt)}</time>
    </button>
  );
}

function DetailPanel({ item, mode, onOpenShift }: { item: RiskItem; mode: ModeKey; onOpenShift?: (prefill: OpenShiftPrefill) => void }) {
  const meta = LEVEL_META[item.level];
  const Icon = meta.icon;
  const canOpenShift = !!(item.openShift && onOpenShift);
  return (
    // key: tanlov o'zgarganda kirish animatsiyasi qayta o'ynaydi
    <aside key={item.id} className="oc-detail card flex flex-col gap-4 p-5 xl:sticky xl:top-20" aria-live="polite">
      <span className={cn("inline-flex items-center gap-1.5 self-start rounded-full px-2.5 py-[5px] text-xs font-bold", meta.pill)}>
        <Icon className="h-3.5 w-3.5" aria-hidden /> {meta.label}
      </span>
      <div>
        <h2 className="text-[19px] font-semibold leading-snug tracking-tight">{item.title}</h2>
        <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-[var(--text-muted)]">
          <MapPin className="h-3.5 w-3.5" aria-hidden />
          {item.unitName}
          {item.startsAt ? ` · ${hhmm(item.startsAt)}` : ""}
        </p>
      </div>
      <p className="text-sm leading-relaxed text-[var(--text-muted)]">{item.description}</p>

      {item.evidence.length ? (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-2">
          {item.evidence.map((fact) => (
            <div key={`${fact.label}-${fact.value}`} className="rounded-[14px] bg-[var(--bg-soft)] px-3 py-2.5">
              <small className="block text-[11.5px] text-[var(--text-muted)]">{fact.label}</small>
              <b className="text-sm font-semibold">{fact.value}</b>
            </div>
          ))}
        </div>
      ) : null}

      {item.candidates?.length ? (
        <div className="flex flex-col gap-1.5">
          <h4 className="flex items-center gap-2 text-[13px] font-bold">
            <UsersRound className="h-4 w-4 text-[var(--brand-strong)]" aria-hidden /> Ehtimoliy o‘rnini bosuvchilar
          </h4>
          {item.candidates.map((candidate) => (
            <div key={candidate.employeeId} className="grid grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[14px] border border-[var(--border)] p-2.5">
              <span className={cn("grid h-[34px] w-[34px] place-items-center rounded-full text-xs font-semibold text-white", getAvatarColor(candidate.fullName))}>
                {getInitials(candidate.fullName)}
              </span>
              <span className="min-w-0">
                <b className="block truncate text-[13.5px] font-semibold">
                  {candidate.fullName}
                  {candidate.positionName ? ` · ${candidate.positionName}` : ""}
                </b>
                <small className="block text-xs leading-snug text-[var(--text-muted)]">{candidate.reason}</small>
              </span>
              <span className="rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--success-strong)]">Mos</span>
            </div>
          ))}
        </div>
      ) : null}

      <div className="flex gap-2 rounded-[14px] bg-[var(--bg-soft)] p-3 text-xs leading-relaxed text-[var(--text-muted)]">
        <LockKeyhole className="h-4 w-4 flex-shrink-0 text-[var(--brand-strong)]" aria-hidden />
        <span>
          Kadr inspektori (ADMIN) qoralamani tayyorlab, tasdiqlashga yuboradi.
          Rahbar (DIRECTOR) shu Post reja sahifasida yuborilgan rejani tasdiqlaydi yoki rad etadi.
          Tasdiqqacha amaldagi grafik va davomat o‘zgarmaydi.
        </span>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-[var(--border)] pt-4">
        <Link href={item.action.href} className="btn-primary">
          <ArrowRight className="h-4 w-4" aria-hidden /> {item.action.label}
        </Link>
        {canOpenShift ? (
          <button type="button" onClick={() => onOpenShift!(item.openShift!)} className="btn-secondary">
            <Megaphone className="h-4 w-4" aria-hidden /> Bo‘sh smena birjasiga chiqarish
          </button>
        ) : null}
      </div>
      {mode === "FLEXIBLE" ? (
        <p className="text-xs leading-relaxed text-[var(--text-muted)]">
          GPS signalining uzilishi xodim ish joyidan ketganini o‘zi tasdiqlamaydi.
        </p>
      ) : null}
    </aside>
  );
}

function EmptyState({ icon: Icon, title, description, radar }: { icon: typeof Siren; title?: string; description: string; radar?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-2.5 px-5 py-12 text-center text-[var(--text-muted)]">
      <span className={cn("relative grid place-items-center rounded-full", radar ? "oc-radar h-[76px] w-[76px] bg-[var(--success-soft)] text-[var(--success-strong)]" : "h-12 w-12 bg-[var(--bg-soft)]")}>
        <Icon className={radar ? "h-8 w-8" : "h-5 w-5"} aria-hidden />
      </span>
      {title ? <b className="text-base font-semibold text-[var(--text-primary)]">{title}</b> : null}
      <span className="max-w-sm text-[13px]">{description}</span>
    </div>
  );
}

export default function OperationalCenterPage() {
  const { user, selectedHospital } = useAuthStore();
  const targetHospitalId = isSuperLike(user?.role) ? selectedHospital?.id : undefined;
  const needsHospitalSelection = isSuperLike(user?.role) && !targetHospitalId;
  const [mode, setMode] = useState<ModeKey>("STANDARD");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [openShiftPrefill, setOpenShiftPrefill] = useState<OpenShiftPrefill>(null);
  const [openShiftDialog, setOpenShiftDialog] = useState(false);
  const hospitalParams = targetHospitalId ? { targetHospitalId } : undefined;

  const query = useQuery<Overview>({
    queryKey: ["operational-center", targetHospitalId, user?.hospitalId],
    queryFn: () => operationalCenterApi.overview(targetHospitalId ? { targetHospitalId } : undefined),
    enabled: !needsHospitalSelection && (!!targetHospitalId || !!user?.hospitalId),
    refetchInterval: 60_000,
  });

  const modeData = query.data?.modes[mode];
  const selected = useMemo(
    () => modeData?.items.find((item) => item.id === selectedId) ?? modeData?.items[0] ?? null,
    [modeData, selectedId],
  );

  useEffect(() => {
    setSelectedId(null);
  }, [mode, targetHospitalId]);

  // Birja ikkala rejimda ham: post rejali muassasada smena kelmagan
  // xodimning post rejadagi smenasidan olinadi va "o'rnini bosish" bo'lib yoziladi.
  const canUseOpenShifts = OPEN_SHIFT_MANAGERS.includes(user?.role ?? "") && !!query.data;
  const postCoverage = query.data?.hospital.schedulePlanningMode === "POST_COVERAGE";
  const startOpenShift = (prefill: OpenShiftPrefill) => {
    setOpenShiftPrefill(prefill);
    setOpenShiftDialog(true);
  };

  const ago = useAgo(query.dataUpdatedAt || Date.now());
  const items = modeData?.items ?? [];
  const groups = (["CRITICAL", "WARNING", "SAFE"] as RiskLevel[])
    .map((level) => ({ level, list: items.filter((i) => i.level === level) }))
    .filter((g) => g.list.length > 0);
  let rowIndex = 0;

  return (
    <div className="min-h-screen">
      <Topbar title="Operativ markaz" subtitle="Xavflarni oldindan aniqlang va ish uzluksizligini boshqaring" />
      <div className="mx-auto flex max-w-[1500px] flex-col gap-4 p-4 lg:p-6">
        {needsHospitalSelection ? (
          <StatePanel
            title="Muassasani tanlang"
            description="Operativ ma’lumotlarni ko‘rish uchun yuqoridagi paneldan muassasani tanlang."
            icon={Hospital}
          />
        ) : query.isLoading ? (
          <StatePanel kind="loading" title="Operativ holat tahlil qilinmoqda" description="Grafik, davomat, post reja va GPS signallari tekshirilmoqda." />
        ) : query.isError || !query.data ? (
          <StatePanel
            kind="error"
            title="Operativ ma’lumotlarni olib bo‘lmadi"
            description="Tarmoqni tekshirib, qayta urinib ko‘ring."
            actionLabel="Qayta urinish"
            onAction={() => query.refetch()}
            actionLoading={query.isFetching}
          />
        ) : (
          <>
            {/* Holat qatori: jonli tekshiruv, sana oralig'i, yangilash */}
            <section className="card flex flex-wrap items-center gap-x-3.5 gap-y-2 px-[18px] py-3.5">
              <span className="flex items-center gap-2 text-[12.5px] text-[var(--text-muted)]">
                <i className="h-2 w-2 rounded-full bg-[var(--success)] motion-safe:animate-pulse" aria-hidden />
                Har daqiqada qayta tekshiriladi · oxirgi: <b className="font-semibold tabular-nums text-[var(--text-primary)]">{ago}</b>
              </span>
              <span className="flex items-center gap-1.5 text-[12.5px] text-[var(--text-muted)]">
                <CalendarRange className="h-[15px] w-[15px]" aria-hidden />
                {formatDateRange(query.data.range.start, query.data.range.end)}
              </span>
              <span className="flex-1" />
              <button
                type="button"
                onClick={() => query.refetch()}
                disabled={query.isFetching}
                className="btn-secondary min-h-9 rounded-[10px] px-3 text-[13px]"
              >
                <RefreshCw className={cn("h-4 w-4", query.isFetching && "animate-spin")} aria-hidden />
                Yangilash
              </button>
            </section>
            {query.isFetching ? <div className="oc-scan" aria-hidden><i /></div> : null}

            {/* Rejimlar */}
            <section className="grid grid-cols-3 gap-2.5" role="tablist" aria-label="Rejimlar">
              {(Object.keys(MODE_META) as ModeKey[]).map((key) => (
                <ModeCard key={key} modeKey={key} data={query.data?.modes[key]} active={mode === key} onClick={() => setMode(key)} />
              ))}
            </section>

            <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              <MetricCard label="Kritik" value={modeData?.metrics.critical ?? 0} icon={Siren} tone="danger" alert />
              <MetricCard label="Diqqat" value={modeData?.metrics.warning ?? 0} icon={AlertTriangle} tone="warning" />
              <MetricCard label="Xavfsiz" value={modeData?.metrics.safe ?? 0} icon={ShieldCheck} tone="success" />
              <MetricCard label="Nazoratda" value={modeData?.metrics.monitored ?? 0} icon={Radar} tone="brand" />
            </section>

            {!modeData?.enabled ? (
              <section className="grid items-start gap-4 xl:grid-cols-[minmax(320px,.9fr)_minmax(0,1.3fr)]">
                <div className="card">
                  <EmptyState
                    icon={ShieldOff}
                    title="24/7 post rejimi yoqilmagan"
                    description={modeData?.disabledReason || "Bu muassasa oddiy grafikdan foydalanadi. Qolgan Operativ markaz rejimlari ishlashda davom etadi."}
                  />
                </div>
                <div className="card">
                  <EmptyState icon={Info} description="Ko‘rib chiqish uchun boshqa rejimni tanlang." />
                </div>
              </section>
            ) : !items.length ? (
              <div className="card">
                <EmptyState radar icon={ShieldCheck} title="Hozircha faol xavf aniqlanmadi" description="Operativ markaz ma’lumotlarni har daqiqada qayta tekshiradi." />
              </div>
            ) : (
              <section className="grid items-start gap-4 xl:grid-cols-[minmax(320px,.9fr)_minmax(0,1.3fr)]">
                <article className="card flex max-h-[640px] flex-col gap-0.5 overflow-auto p-2" aria-label="Xavflar ro'yxati">
                  {groups.map(({ level, list }) => {
                    const GIcon = LEVEL_META[level].icon;
                    return (
                      <div key={level} className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-2 px-2.5 pb-1.5 pt-3 text-[11.5px] font-bold uppercase tracking-[.04em] text-[var(--text-muted)]">
                          <GIcon className="h-3.5 w-3.5" aria-hidden />
                          {LEVEL_META[level].group} · {list.length}
                        </div>
                        {list.map((item) => (
                          <RiskRow key={item.id} index={rowIndex++} item={item} active={selected?.id === item.id} onClick={() => setSelectedId(item.id)} />
                        ))}
                      </div>
                    );
                  })}
                </article>

                {selected ? (
                  <DetailPanel item={selected} mode={mode} onOpenShift={canUseOpenShifts ? startOpenShift : undefined} />
                ) : null}
              </section>
            )}

            {canUseOpenShifts && <OpenShiftBoard params={hospitalParams} onCreate={() => startOpenShift(null)} />}
          </>
        )}
      </div>
      {canUseOpenShifts && (
        <OpenShiftDialog
          open={openShiftDialog}
          onClose={() => setOpenShiftDialog(false)}
          prefill={openShiftPrefill}
          params={hospitalParams}
          postCoverage={postCoverage}
        />
      )}
    </div>
  );
}
