/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @next/next/no-img-element */
"use client";
import { t, useT } from "@/lib/i18n";
import { intlLocale } from "@/lib/i18n/format";
import { photoThumbUrl } from "@/lib/api";
import { getInitials, getAvatarColor, formatMoney, cn } from "@/lib/utils";

interface ToolResult {
  toolName: string;
  result: any;
}

// ── Helpers ──────────────────────────────────────
function Avatar({ name, photoUrl, size = "sm" }: { name: string; photoUrl?: string; size?: "sm" | "md" }) {
  const sz = size === "sm" ? "w-7 h-7 text-[10px]" : "w-9 h-9 text-xs";
  if (photoUrl) {
    return <img src={photoThumbUrl(photoUrl)} alt={name} className={`${sz} rounded-full object-cover flex-shrink-0`} loading="lazy" decoding="async" />;
  }
  return (
    <div className={cn(sz, "rounded-full flex items-center justify-center font-bold text-white flex-shrink-0", getAvatarColor(name))}>
      {getInitials(name)}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  useT();
  const map: Record<string, string> = {
    PRESENT:     "bg-[var(--success-soft)] text-[var(--success-strong)] border-[var(--success-soft)]",
    LATE:        "bg-[var(--warning-soft)] text-[var(--warning-strong)] border-[var(--warning-soft)]",
    INCOMPLETE: "bg-[var(--warning-soft)] text-[var(--warning-strong)] border-[var(--warning-soft)]",
    ABSENT:      "bg-[var(--danger-soft)] text-[var(--danger-strong)] border-[var(--danger-soft)]",
    EARLY_LEAVE: "bg-[var(--brand-soft)] text-[var(--brand-strong)] border-[var(--brand-soft)]",
    LATE_EARLY:  "bg-[var(--warning-soft)] text-[var(--warning-strong)] border-[var(--warning-soft)]",
    WORKING:     "bg-[var(--success-soft)] text-[var(--success-strong)] border-[var(--success-soft)]",
    DAY_OFF:     "bg-[var(--bg-soft)] text-[var(--text-muted)] border-[var(--border)]",
    VACATION:    "bg-[var(--brand-soft)] text-[var(--brand-strong)] border-[var(--brand-soft)]",
    SICK:        "bg-[var(--danger-soft)] text-[var(--danger-strong)] border-[var(--danger-soft)]",
  };
  const labels: Record<string, string> = {
    INCOMPLETE: t("m.h8.1"), PRESENT: t("m.h8.2"), LATE: t("m.h8.3"), ABSENT: t("m.h8.4"),
    EARLY_LEAVE: t("m.h8.5"), LATE_EARLY: "Kech+Erta",
    WORKING: t("m.h8.6"), DAY_OFF: t("m.h8.7"),
    VACATION: t("m.h8.8"), SICK: t("m.h8.9"),
  };
  return (
    <span className={cn("text-[10px] font-semibold px-2 py-0.5 rounded-full border", map[status] ?? "bg-[var(--bg-soft)] text-[var(--text-muted)] border-[var(--border)]")}>
      {labels[status] ?? status}
    </span>
  );
}

// Dizayn: barcha natija kartalari neytral (rang — faqat holat pill'larida)
function CardWrapper({ icon, label, children }: { icon: string; label: string; color?: string; children: React.ReactNode }) {
  useT();
  return (
    <div className="mt-2 overflow-hidden rounded-[14px] border border-[var(--border)] bg-[var(--bg-card)]">
      <div className="flex items-center gap-2 border-b border-[var(--border)] bg-[var(--bg-soft)] px-3 py-2">
        <span>{icon}</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider opacity-70">{label}</span>
        <span className="ml-auto text-[10px] opacity-40">{t("m.h8.10")}</span>
      </div>
      <div className="p-3">{children}</div>
    </div>
  );
}

// ── Tool renderers ────────────────────────────────

function EmployeesCard({ result }: { result: any }) {
  useT();
  const list = Array.isArray(result) ? result : result?.data ?? [];
  const total = result?.meta?.total ?? list.length;
  return (
    <CardWrapper icon="👥" label={t("m.h8.11")} color="border-[var(--brand-soft)] bg-[var(--brand-soft)]">
      <p className="text-[11px] text-[var(--text-muted)] mb-2">{t("m.h8.12")} <span className="text-[var(--brand-strong)] font-semibold">{t("m.lf5.1", { total })}</span></p>
      <div className="space-y-2 max-h-56 overflow-y-auto">
        {list.slice(0, 8).map((e: any) => (
          <div key={e.id} className="flex items-center gap-2.5 p-2 rounded-lg bg-[var(--bg-soft)]">
            <Avatar name={e.fullName} photoUrl={e.photoUrl} />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-[var(--text-muted)] truncate">{e.fullName}</p>
              <p className="text-[10px] text-[var(--text-muted)] truncate">{e.department?.name} · {e.position?.name}</p>
            </div>
            <span className="text-[10px] text-[var(--success-strong)] font-mono flex-shrink-0">{formatMoney(e.baseSalary)}</span>
          </div>
        ))}
        {list.length > 8 && <p className="text-[10px] text-[var(--text-muted)] text-center pt-1">{t("m.h8.13", { v1: list.length - 8 })}</p>}
      </div>
    </CardWrapper>
  );
}

function AttendanceCard({ result }: { result: any }) {
  useT();
  const list = Array.isArray(result) ? result : result?.records ?? result?.data ?? [];
  const present = list.filter((r: any) => r.status === "PRESENT").length;
  const late    = list.filter((r: any) => r.status === "LATE").length;
  const absent  = list.filter((r: any) => r.status === "ABSENT").length;

  return (
    <CardWrapper icon="📋" label={t("m.h8.14")} color="border-[var(--success-soft)] bg-[var(--success-soft)]">
      <div className="grid grid-cols-3 gap-2 mb-3">
        {[
          { label: t("m.h8.2"),    value: present, color: "text-[var(--success-strong)]" },
          { label: t("m.h8.3"), value: late,    color: "text-[var(--warning-strong)]"  },
          { label: t("m.h8.4"),  value: absent,  color: "text-[var(--danger-strong)]"     },
        ].map(s => (
          <div key={s.label} className="bg-[var(--bg-soft)] rounded-lg p-2 text-center">
            <p className={cn("text-lg font-bold", s.color)}>{s.value}</p>
            <p className="text-[10px] text-[var(--text-muted)]">{s.label}</p>
          </div>
        ))}
      </div>
      <div className="space-y-1.5 max-h-48 overflow-y-auto">
        {list.slice(0, 6).map((r: any, i: number) => (
          <div key={i} className="flex items-center gap-2 p-1.5 rounded-lg bg-[var(--bg-soft)]">
            <Avatar name={r.employeeName ?? r.employee?.fullName ?? "?"} photoUrl={r.photoUrl ?? r.employee?.photoUrl} size="sm" />
            <span className="flex-1 text-[11px] text-[var(--text-muted)] truncate">{r.employeeName ?? r.employee?.fullName}</span>
            <StatusBadge status={r.status} />
          </div>
        ))}
        {list.length > 6 && <p className="text-[10px] text-[var(--text-muted)] text-center pt-1">{t("m.h8.13", { v1: list.length - 6 })}</p>}
      </div>
    </CardWrapper>
  );
}

function PayrollCard({ result }: { result: any }) {
  useT();
  const list = Array.isArray(result) ? result : result?.data ?? [];
  const totalNet = list.reduce((s: number, p: any) => s + Number(p.netSalary ?? 0), 0);

  return (
    <CardWrapper icon="💰" label={t("m.h8.15")} color="border-[var(--warning-soft)] bg-[var(--warning-soft)]">
      {totalNet > 0 && (
        <div className="mb-3 p-2.5 rounded-lg bg-[var(--warning-soft)] border border-[var(--warning-soft)]">
          <p className="text-[10px] text-[var(--warning-strong)] mb-0.5">{t("m.h8.16")}</p>
          <p className="text-lg font-bold text-[var(--warning-strong)]">{formatMoney(totalNet)}</p>
        </div>
      )}
      <div className="space-y-1.5 max-h-48 overflow-y-auto">
        {list.slice(0, 6).map((p: any, i: number) => (
          <div key={i} className="flex items-center gap-2 p-1.5 rounded-lg bg-[var(--bg-soft)]">
            <Avatar name={p.employee?.fullName ?? p.employeeName ?? "?"} photoUrl={p.employee?.photoUrl} size="sm" />
            <div className="flex-1 min-w-0">
              <p className="text-[11px] text-[var(--text-muted)] truncate">{p.employee?.fullName ?? p.employeeName}</p>
              {Number(p.lateDeduction ?? 0) > 0 && (
                <p className="text-[10px] text-[var(--danger-strong)]">{t("m.lf5.2", { v1: formatMoney(p.lateDeduction) })}</p>
              )}
            </div>
            <span className="text-[11px] font-semibold text-[var(--success-strong)] flex-shrink-0">{formatMoney(p.netSalary)}</span>
          </div>
        ))}
        {list.length > 6 && <p className="text-[10px] text-[var(--text-muted)] text-center pt-1">{t("m.h8.13", { v1: list.length - 6 })}</p>}
      </div>
    </CardWrapper>
  );
}

function ScheduleCard({ result }: { result: any }) {
  useT();
  const list = Array.isArray(result)
    ? result
    : result?.schedules ?? result?.data ?? [];
  return (
    <CardWrapper icon="📅" label={t("m.h8.17")} color="border-[var(--brand-soft)] bg-[var(--brand-soft)]">
      {/* Xodim ismi */}
      {result?.employeeName && (
        <div className="flex items-center gap-2 mb-2 p-2 rounded-lg bg-[var(--bg-soft)]">
          <span className="text-sm">👤</span>
          <div>
            <p className="text-[11px] font-semibold text-[var(--text-muted)]">{result.employeeName}</p>
            <p className="text-[10px] text-[var(--text-muted)]">{result.department} · {result.position}</p>
          </div>
        </div>
      )}
      <p className="text-[11px] text-[var(--text-muted)] mb-2">{t("m.h8.12")} <span className="text-[var(--brand-strong)] font-semibold">{t("m.lf5.3", { length: list.length })}</span>
      </p>
      <div className="space-y-1.5 max-h-48 overflow-y-auto">
        {list.slice(0, 10).map((s: any, i: number) => (
          <div key={i} className="flex items-center gap-2 p-1.5 rounded-lg bg-[var(--bg-soft)]">
            <span className="text-sm">
              {s.status === "WORKING"  ? "✅" :
               s.status === "DAY_OFF" ? "🔴" :
               s.status === "VACATION"? "🏖" : "📋"}
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] text-[var(--text-muted)]">
                {s.date ? new Date(s.date).toLocaleDateString(intlLocale(), { day: "2-digit", month: "2-digit" }) : "—"}
                {s.shift?.name ? ` · ${s.shift.name}` : ""}
              </p>
              {s.shift?.startTime && (
                <p className="text-[10px] text-[var(--text-muted)]">{s.shift.startTime} – {s.shift.endTime}</p>
              )}
            </div>
            <StatusBadge status={s.status} />
          </div>
        ))}
        {list.length > 10 && (
          <p className="text-[10px] text-[var(--text-muted)] text-center pt-1">{t("m.h8.18", { v1: list.length - 10 })}</p>
        )}
      </div>
    </CardWrapper>
  );
}

function DashboardCard({ result }: { result: any }) {
  useT();
  return (
    <CardWrapper icon="📊" label={t("m.h8.19")} color="border-[var(--brand-soft)] bg-[var(--brand-soft)]">
      <div className="grid grid-cols-2 gap-2">
        {[
          { label: t("m.h8.20"),  value: result?.totalEmployees,  color: "text-[var(--brand-strong)]"    },
          { label: t("m.h8.21"),    value: result?.todayPresent,     color: "text-[var(--success-strong)]" },
          { label: t("m.h8.4"),        value: result?.todayAbsent,      color: "text-[var(--danger-strong)]"     },
          { label: t("m.h8.3"),       value: result?.todayLate,        color: "text-[var(--warning-strong)]"  },
        ].map(s => (
          <div key={s.label} className="bg-[var(--bg-soft)] rounded-lg p-2.5">
            <p className={cn("text-xl font-bold", s.color)}>{s.value ?? "—"}</p>
            <p className="text-[10px] text-[var(--text-muted)] mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>
      {result?.monthlyPayrollTotal && (
        <div className="mt-2 p-2 rounded-lg bg-[var(--bg-soft)] flex items-center justify-between">
          <span className="text-[11px] text-[var(--text-muted)]">{t("m.h8.22")}</span>
          <span className="text-sm font-bold text-[var(--warning-strong)]">{formatMoney(result.monthlyPayrollTotal)}</span>
        </div>
      )}
    </CardWrapper>
  );
}

function ShiftsCard({ result }: { result: any }) {
  useT();
  const list = Array.isArray(result) ? result : result?.data ?? [];
  return (
    <CardWrapper icon="⏰" label={t("m.h8.23")} color="border-[var(--brand-soft)] bg-[var(--brand-soft)]">
      <div className="space-y-1.5 max-h-48 overflow-y-auto">
        {list.map((s: any, i: number) => (
          <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-[var(--bg-soft)]">
            <div>
              <p className="text-[11px] font-medium text-[var(--text-muted)]">{s.name}</p>
              <p className="text-[10px] text-[var(--text-muted)]">{s.type}</p>
            </div>
            <span className="text-[11px] font-mono text-[var(--brand-strong)]">{s.startTime} – {s.endTime}</span>
          </div>
        ))}
      </div>
    </CardWrapper>
  );
}

function LeaveCard({ result }: { result: any }) {
  useT();
  const list = Array.isArray(result) ? result : result?.records ?? result?.data ?? [];
  return (
    <CardWrapper icon="🏖" label={t("m.h8.24")} color="border-[var(--success-soft)] bg-[var(--success-soft)]">
      <div className="space-y-1.5 max-h-48 overflow-y-auto">
        {list.slice(0, 5).map((l: any, i: number) => (
          <div key={i} className="flex items-center gap-2 p-1.5 rounded-lg bg-[var(--bg-soft)]">
            <Avatar name={l.employee?.fullName ?? "?"} photoUrl={l.employee?.photoUrl} size="sm" />
            <div className="flex-1 min-w-0">
              <p className="text-[11px] text-[var(--text-muted)] truncate">{l.employee?.fullName}</p>
              <p className="text-[10px] text-[var(--text-muted)]">{l.startDate?.slice(0,10)} – {l.endDate?.slice(0,10)}</p>
            </div>
            <span className={cn(
              "text-[10px] font-semibold px-2 py-0.5 rounded-full border",
              l.status === "APPROVED"  ? "bg-[var(--success-soft)] text-[var(--success-strong)] border-[var(--success-soft)]" :
              l.status === "PENDING"   ? "bg-[var(--warning-soft)] text-[var(--warning-strong)] border-[var(--warning-soft)]"   :
              l.status === "REJECTED"  ? "bg-[var(--danger-soft)] text-[var(--danger-strong)] border-[var(--danger-soft)]"            :
              "bg-[var(--bg-soft)] text-[var(--text-muted)] border-[var(--border)]"
            )}>
              {l.status === "APPROVED" ? t("m.h8.25") : l.status === "PENDING" ? t("m.h8.26") : l.status === "REJECTED" ? t("m.h8.27") : l.status}
            </span>
          </div>
        ))}
      </div>
    </CardWrapper>
  );
}

// ── Main export ───────────────────────────────────
export default function ToolResultCard({ toolName, result }: ToolResult) {
  useT();
  // create_shift — alohida "yaratildi" karta
  if (toolName === "create_shift") {
    return (
      <CardWrapper icon="✅" label={t("m.h8.28")} color="border-[var(--success-soft)] bg-[var(--success-soft)]">
        <div className="space-y-1 text-xs">
          <p className="text-[var(--text-muted)] font-medium">{result?.name}</p>
          <p className="text-[var(--text-muted)]">{result?.type} · {result?.startTime} – {result?.endTime}</p>
          {result?.durationH && <p className="text-[var(--text-muted)]">{t("m.h8.29", { durationH: result.durationH })}</p>}
        </div>
      </CardWrapper>
    );
  }

  // get_shifts — smenalar ro'yxati
  if (toolName === "get_shifts") {
    return <ShiftsCard result={result} />;
  }

  // Xodimlar
  if (toolName === "get_employees" || toolName === "get_employee") {
    return <EmployeesCard result={result} />;
  }

  // Davomat
  if (toolName === "get_attendance_daily" || toolName === "get_attendance_employee") {
    return <AttendanceCard result={result} />;
  }

  // Maosh
  if (toolName === "get_payroll_list" || toolName === "get_payroll_employee" || toolName === "preview_payroll") {
    return <PayrollCard result={result} />;
  }

  // Jadval
  if (toolName === "get_schedule_monthly" || toolName === "get_schedule_employee") {
    return <ScheduleCard result={result} />;
  }

  // Jadval yaratish
  if (toolName === "create_schedule_employee" || toolName === "create_schedule_bulk") {
    return (
      <CardWrapper icon="✅" label={t("m.h8.30")} color="border-[var(--success-soft)] bg-[var(--success-soft)]">
        <div className="space-y-1 text-xs">
          {result?.summary ? (
            <>
              <p className="text-[var(--text-muted)]">{t("m.h8.12")} <span className="text-[var(--success-strong)] font-semibold">{result.summary.total}</span> {t("m.q19.1")}</p>
              <p className="text-[var(--text-muted)]">{t("m.h8.31")} <span className="text-[var(--success-strong)]">{result.summary.success}</span> {t("m.h8.32")} <span className="text-[var(--danger-strong)]">{result.summary.failed}</span></p>
            </>
          ) : (
            <p className="text-[var(--text-muted)]">{t("m.h8.33")} <span className="text-[var(--success-strong)] font-semibold">{result?.created}</span> {t("m.r4.1")}</p>
          )}
        </div>
      </CardWrapper>
    );
  }

  // Dashboard
  if (toolName === "get_dashboard_overview" || toolName === "get_dashboard_analytics") {
    return <DashboardCard result={result} />;
  }

  // Ta'til
  if (toolName === "get_leave_requests" || toolName === "get_employees_on_leave") {
    return <LeaveCard result={result} />;
  }

  // Bo'limlar
  if (toolName === "get_departments") {
    return (
      <CardWrapper icon="🏢" label={t("m.h8.34")} color="border-[var(--border)] bg-[var(--bg-soft)]">
        <div className="space-y-1.5 max-h-48 overflow-y-auto">
          {(Array.isArray(result) ? result : result?.data ?? []).map((d: any, i: number) => (
            <div key={i} className="flex items-center justify-between p-1.5 rounded-lg bg-[var(--bg-soft)]">
              <span className="text-[11px] text-[var(--text-muted)]">{d.name}</span>
              <span className="text-[10px] text-[var(--text-muted)] font-mono">{d.code}</span>
            </div>
          ))}
        </div>
      </CardWrapper>
    );
  }

  // Fallback
  return (
    <div className="mt-2 overflow-hidden rounded-[14px] border border-[var(--border)] bg-[var(--bg-card)]">
      <div className="flex items-center gap-2 px-3 py-2 border-b border-[var(--border)]">
        <span>🔧</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider opacity-70">{toolName}</span>
        <span className="ml-auto text-[10px] opacity-40">{t("m.h8.10")}</span>
      </div>
      <pre className="p-3 overflow-auto max-h-48 text-[var(--text-muted)] text-[11px] leading-relaxed whitespace-pre-wrap">
        {JSON.stringify(result, null, 2)}
      </pre>
    </div>
  );
}