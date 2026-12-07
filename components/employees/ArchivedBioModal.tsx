/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @next/next/no-img-element */
"use client";

import { useQuery } from "@tanstack/react-query";
import { employeesApi, payrollApi, photoUrl as buildPhotoUrl } from "@/lib/api";
import { getInitials, getAvatarColor, formatMoney, cn } from "@/lib/utils";
import {
  X, Archive, Phone, Hash, Building2, Calendar, Clock,
  DollarSign, TrendingUp, AlertTriangle, CheckCircle2,
  XCircle, UserX, MapPin
} from "lucide-react";
import dayjs from "dayjs";

const FIRE_REASON_LABELS: Record<string, { label: string; color: string; bg: string; border: string; icon: string }> = {
  RESIGNED:    { label: "O'z xohishi bilan ketgan", color: "text-[var(--brand-strong)]",    bg: "bg-[var(--brand-soft)]",    border: "border-[var(--brand)]",    icon: "🚶" },
  FIRED:       { label: "Ishdan bo'shatilgan",       color: "text-[var(--danger-strong)]",   bg: "bg-[var(--danger-soft)]",   border: "border-[var(--danger)]",   icon: "❌" },
  RETIRED:     { label: "Pensiyaga chiqqan",         color: "text-[var(--brand-strong)]", bg: "bg-[var(--brand-soft)]", border: "border-[var(--brand)]", icon: "🎖" },
  TRANSFERRED: { label: "Boshqa joyga o'tkazilgan",  color: "text-[var(--warning-strong)]",  bg: "bg-[var(--warning-soft)]",  border: "border-[var(--warning)]",  icon: "🔄" },
  OTHER:       { label: "Boshqa sabab",             color: "text-[var(--text-primary)]", bg: "bg-[var(--bg-soft)]", border: "border-[var(--border)]", icon: "📋" },
};

function calcDuration(hiredAt: string, firedAt: string): string {
  if (!hiredAt || !firedAt) return "—";
  const start   = dayjs(hiredAt);
  const end     = dayjs(firedAt);
  const months  = end.diff(start, "month");
  const years   = Math.floor(months / 12);
  const rem     = months % 12;
  if (years > 0 && rem > 0) return `${years} yil ${rem} oy`;
  if (years > 0) return `${years} yil`;
  if (months > 0) return `${months} oy`;
  return `${end.diff(start, "day")} kun`;
}

const UZ_MONTHS = ["", "Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentyabr", "Oktyabr", "Noyabr", "Dekabr"];

interface ArchivedBioModalProps {
  empId:   string;
  onClose: () => void;
}

export function ArchivedBioModal({ empId, onClose }: ArchivedBioModalProps) {
  const { data: emp, isLoading } = useQuery({
    queryKey: ["archived-employee", empId],
    queryFn:  () => employeesApi.getArchived(empId),
    enabled:  !!empId,
  });

  const { data: payrollHistory = [] } = useQuery({
    queryKey: ["archived-payroll-history", empId],
    queryFn: async () => {
      const months = Array.from({ length: 6 }, (_, i) => {
        const d = dayjs().subtract(i, "month");
        return { month: d.month() + 1, year: d.year() };
      });
      const results = await Promise.all(
        months.map(({ month, year }) =>
          payrollApi.employee(empId, { month, year }).catch(() => null)
        )
      );
      return results
        .map((r, i) => r ? { ...r, month: months[i].month, year: months[i].year } : null)
        .filter(Boolean);
    },
    enabled: !!empId,
  });

  // ── Loading ──
  if (isLoading) return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[var(--bg-soft)] backdrop-blur-md animate-in fade-in" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] border border-[var(--border)] rounded-3xl p-10 flex flex-col items-center justify-center gap-3 shadow-2xl z-10">
        <div className="w-10 h-10 border-3 border-[var(--brand)] border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-medium text-[var(--text-muted)]">Arxiv ma&apos;lumotlari yuklanmoqda...</p>
      </div>
    </div>
  );

  if (!emp) return null;

  const reason        = FIRE_REASON_LABELS[emp.fireReason] ?? FIRE_REASON_LABELS.OTHER;
  const duration      = calcDuration(emp.hiredAt, emp.firedAt);
  const att           = emp.attendanceStats ?? {};
  const totalAtt      = (att.present ?? 0) + (att.late ?? 0) + (att.absent ?? 0) + (att.earlyLeave ?? 0);
  const attendancePct = totalAtt > 0
    ? Math.round(((att.present ?? 0) + (att.late ?? 0)) / totalAtt * 100)
    : 0;

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center sheet-safe justify-center p-0 sm:p-4 sm:py-6 font-sans">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-[var(--bg-soft)] backdrop-blur-md transition-opacity duration-200" onClick={onClose} />

      {/* Modal Card Container */}
      <div className="relative w-full sm:max-w-2xl max-h-[92vh] sm:max-h-[88vh] bg-[var(--bg-card)] border border-[var(--border)] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden z-10 animate-in fade-in slide-in-from-bottom-5 duration-200">
        
        {/* Sticky Header */}
        <div className="sticky top-0 bg-white/95 backdrop-blur-xl z-20 px-6 py-4 border-b border-[var(--border)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[var(--brand-soft)] border border-[var(--brand)] flex items-center justify-center text-[var(--brand-strong)]">
              <Archive className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">Arxiv xodim fayli</h3>
              <p className="text-[11px] text-[var(--text-muted)]">Tafsilotlar va faoliyat tarixi</p>
            </div>
          </div>
          
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-[var(--bg-soft)] border border-[var(--border)] hover:bg-[var(--bg-soft)] text-[var(--text-muted)] hover:text-[var(--text-primary)] dark:hover:text-white flex items-center justify-center transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 space-y-6 overflow-y-auto custom-scrollbar">

          {/* Bio Main Card */}
          <div className="relative flex flex-col sm:flex-row items-start sm:items-center gap-5 p-5 rounded-2xl bg-[var(--bg-soft)] dark: border border-[var(--border)] overflow-hidden shadow-sm dark:shadow-lg">
            <div className="absolute top-0 right-0 w-40 h-40 bg-[var(--brand-soft)] rounded-full blur-3xl pointer-events-none" />

            {/* Avatar */}
            <div className="relative flex-shrink-0 w-20 h-20 sm:w-24 sm:h-24">
              {emp.photoUrl ? (
                <img
                  src={buildPhotoUrl(emp.photoUrl)}
                  alt={emp.fullName}
                  className="w-full h-full rounded-2xl object-cover ring-2 ring-[var(--brand)] shadow-md" loading="lazy" decoding="async" />
              ) : (
                <div className={cn(
                  "w-full h-full rounded-2xl flex items-center justify-center text-2xl font-bold text-white shadow-md ring-2 ring-[var(--brand)]",
                  getAvatarColor(emp.fullName)
                )}>
                  {getInitials(emp.fullName)}
                </div>
              )}
            </div>

            {/* Employee Details */}
            <div className="flex-1 min-w-0 space-y-1.5 z-10">
              <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight truncate">{emp.fullName}</h2>
              
              <div className="flex items-center gap-2 flex-wrap text-xs font-medium">
                <span className="bg-[var(--brand-soft)] text-[var(--brand-strong)] px-2.5 py-0.5 rounded-md border border-[var(--brand)]">
                  {emp.position?.name || "Lavozim yo'q"}
                </span>
                <span className="text-[var(--text-muted)]">•</span>
                <span className="text-[var(--text-muted)]">{emp.department?.name || "Bo'lim ko'rsatilmadi"}</span>
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-2 pt-2 text-xs">
                {emp.phone && (
                  <span className="flex items-center gap-1.5 text-[var(--text-primary)] bg-[var(--bg-card)] px-2.5 py-1 rounded-lg border border-[var(--border)] shadow-sm">
                    <Phone className="w-3.5 h-3.5 text-[var(--brand-strong)]" /> {emp.phone}
                  </span>
                )}
                {emp.employeeNo && (
                  <span className="flex items-center gap-1.5 text-[var(--text-primary)] font-mono bg-[var(--bg-card)] px-2.5 py-1 rounded-lg border border-[var(--border)] shadow-sm">
                    <Hash className="w-3.5 h-3.5 text-[var(--brand-strong)]" /> ID: {emp.employeeNo}
                  </span>
                )}
                {emp.birthDate && (
                  <span className="flex items-center gap-1.5 text-[var(--text-muted)] px-1 py-1">
                    🎂 {dayjs(emp.birthDate).format("DD.MM.YYYY")}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Oldingi Ish Joyi (Hospital Info) */}
          <div className="p-4 rounded-2xl bg-[var(--bg-soft)] border border-[var(--border)] space-y-1.5">
            <p className="text-[11px] font-bold text-[var(--brand-strong)] uppercase tracking-wider flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" /> Ishlagan kasalxonasi
            </p>
            <p className="font-semibold text-[var(--text-primary)] text-sm">{emp.hospital?.name || "—"}</p>
            {emp.hospital?.address && (
              <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[var(--text-muted)] flex-shrink-0" /> {emp.hospital.address}
              </p>
            )}
          </div>

          {/* Ishlash Muddati Info Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-2xl bg-[var(--bg-soft)] border border-[var(--border)] space-y-1">
              <p className="text-[11px] font-medium text-[var(--text-muted)] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[var(--brand-strong)]" /> Ishga kirgan
              </p>
              <p className="font-bold text-[var(--text-primary)] font-mono text-sm">
                {dayjs(emp.hiredAt).format("DD.MM.YYYY")}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[var(--bg-soft)] border border-[var(--border)] space-y-1">
              <p className="text-[11px] font-medium text-[var(--text-muted)] flex items-center gap-1.5">
                <UserX className="w-3.5 h-3.5 text-[var(--danger-strong)]" /> Ketgan sana
              </p>
              <p className="font-bold text-[var(--text-primary)] font-mono text-sm">
                {dayjs(emp.firedAt).format("DD.MM.YYYY")}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[var(--brand-soft)] border border-[var(--brand)] flex flex-col justify-center space-y-0.5">
              <span className="text-[11px] text-[var(--brand-strong)] font-medium">Ishlagan muddati</span>
              <span className="font-semibold text-[var(--brand-strong)] text-base">{duration}</span>
            </div>
          </div>

          {/* Ketish Sababi Badge & Note */}
          <div className={cn("p-4 rounded-2xl border flex items-start gap-3.5 backdrop-blur-md", reason.bg, reason.border)}>
            <span className="text-2xl flex-shrink-0">{reason.icon}</span>
            <div className="space-y-0.5">
              <p className={cn("font-bold text-sm", reason.color)}>{reason.label}</p>
              {emp.fireNote ? (
                <p className="text-xs text-[var(--text-primary)] leading-relaxed pt-0.5">{emp.fireNote}</p>
              ) : (
                <p className="text-[11px] text-[var(--text-muted)] italic">Qo&apos;shimcha izoh kiritilmagan</p>
              )}
            </div>
          </div>

          {/* Oxirgi Maosh */}
          <div className="p-4 rounded-2xl bg-[var(--bg-soft)] border border-[var(--border)] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[var(--success-soft)] border border-[var(--success)] flex items-center justify-center text-[var(--success-strong)]">
                <DollarSign className="w-4 h-4" />
              </div>
              <span className="text-xs font-semibold text-[var(--text-primary)]">Oxirgi tayinlangan maoshi</span>
            </div>
            <span className="font-semibold text-[var(--success-strong)] text-lg font-mono">{formatMoney(emp.baseSalary)}</span>
          </div>

          {/* Davomat Statistikasi */}
          <div className="space-y-3">
            <p className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-[var(--brand-strong)]" /> Davomat statistikasi (Umumiy)
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: "Keldi",      value: att.present    ?? 0, icon: <CheckCircle2 className="w-4 h-4" />, color: "text-[var(--success-strong)]", bg: "bg-[var(--success-soft)]", border: "border-[var(--success)]" },
                { label: "Kech keldi", value: att.late       ?? 0, icon: <Clock className="w-4 h-4" />,        color: "text-[var(--warning-strong)]",   bg: "bg-[var(--warning-soft)]",   border: "border-[var(--warning)]" },
                { label: "Kelmadi",    value: att.absent     ?? 0, icon: <XCircle className="w-4 h-4" />,      color: "text-[var(--danger-strong)]",    bg: "bg-[var(--danger-soft)]",    border: "border-[var(--danger)]" },
                { label: "Erta ketdi", value: att.earlyLeave ?? 0, icon: <AlertTriangle className="w-4 h-4" />,color: "text-[var(--warning-strong)]",  bg: "bg-[var(--warning-soft)]",  border: "border-[var(--warning)]" },
              ].map((s) => (
                <div key={s.label} className={cn("p-3 rounded-2xl border text-center backdrop-blur-md shadow-sm", s.bg, s.border)}>
                  <div className={cn("flex justify-center mb-1", s.color)}>{s.icon}</div>
                  <p className={cn("text-lg font-semibold font-mono", s.color)}>{s.value}</p>
                  <p className="text-[11px] font-medium text-[var(--text-muted)] mt-0.5">{s.label}</p>
                </div>
              ))}
            </div>

            {totalAtt > 0 && (
              <div className="p-3.5 rounded-2xl bg-[var(--bg-soft)] border border-[var(--border)] space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-[var(--text-muted)] font-medium">Umumiy davomat intizomi</span>
                  <span className="font-bold text-[var(--text-primary)] font-mono">{attendancePct}%</span>
                </div>
                <div className="h-2 bg-[var(--bg-soft)] rounded-full overflow-hidden p-0.5">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${attendancePct}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Maosh Tarixi (So'nggi 6 oy) */}
          {(payrollHistory as any[]).length > 0 && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-[var(--success-strong)]" /> Maosh tarixi (so&apos;nggi 6 oy)
              </p>
              
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] divide-y divide-[var(--border)] overflow-hidden shadow-sm">
                {(payrollHistory as any[]).map((h: any, i: number) => {
                  const totalDed = Number(h.lateDeduction ?? 0) + Number(h.absenceDeduction ?? 0) + Number(h.earlyLeaveDeduction ?? 0);
                  return (
                    <div key={i} className="flex items-center justify-between p-3.5 hover:bg-[var(--bg-soft)] transition-colors">
                      <div>
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          {UZ_MONTHS[h.month]} {h.year}
                        </p>
                        {totalDed > 0 && (
                          <p className="text-[11px] text-[var(--danger-strong)] font-mono mt-0.5">−{formatMoney(totalDed)} jarima</p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-bold text-[var(--success-strong)] font-mono">{formatMoney(h.netSalary)}</p>
                        {h.status === "APPROVED" && (
                          <p className="text-[10px] text-[var(--success-strong)] font-medium">✓ Tasdiqlangan</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Ta'til Tarixi */}
          {(emp.leaveRequests ?? []).length > 0 && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[var(--brand-strong)]" /> Ta&apos;til va mehnat ta&apos;tillari
              </p>
              
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] divide-y divide-[var(--border)] overflow-hidden shadow-sm">
                {(emp.leaveRequests as any[]).slice(0, 5).map((l: any) => (
                  <div key={l.id} className="flex items-center justify-between p-3.5 hover:bg-[var(--bg-soft)] transition-colors">
                    <div>
                      <p className="text-xs font-semibold text-[var(--text-primary)]">{l.type}</p>
                      <p className="text-[11px] text-[var(--text-muted)] font-mono mt-0.5">
                        {dayjs(l.startDate).format("DD.MM.YYYY")} – {dayjs(l.endDate).format("DD.MM.YYYY")}
                      </p>
                    </div>
                    <span className={cn(
                      "text-[10px] font-bold px-2.5 py-1 rounded-lg border",
                      l.status === "APPROVED"  ? "bg-[var(--success-soft)] text-[var(--success-strong)] border-[var(--success)]" :
                      l.status === "COMPLETED" ? "bg-[var(--brand-soft)] text-[var(--brand-strong)] border-[var(--brand)]"   :
                      l.status === "REJECTED"  ? "bg-[var(--danger-soft)] text-[var(--danger-strong)] border-[var(--danger)]"         :
                      "bg-[var(--bg-soft)] text-[var(--text-muted)] border-[var(--border)]"
                    )}>
                      {l.daysCount} kun
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}