/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @next/next/no-img-element */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { EmployeeTerminalBadge, EmployeeTerminalBadgeIcon } from "@/components/employees/EmployeeTerminalBadge";
import { useState, useEffect, useRef, useCallback, memo, useMemo, useTransition } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { employeesApi, departmentsApi, positionsApi, attendanceApi, leaveApi, downloadBlob, photoUrl as buildPhotoUrl, photoThumbUrl } from "@/lib/api";
import { compressImage, formatBytes } from "@/lib/image";
import { Topbar } from "@/components/layout/Topbar";
import { getInitials, getAvatarColor, formatMoney, cn, isSuperLike } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import {
  Plus, Search, Download, Upload, Camera, ImageIcon,
  Trash2, X, FileSpreadsheet, Coffee, Building2, 
  CheckSquare, Square, Eye, EyeOff, KeyRound, Palmtree, ChevronRight, ChevronDown, FolderInput, UserX, AlertTriangle
} from "lucide-react";
import dayjs from "dayjs";
import { useForm } from "react-hook-form";
import { ArchivedBioModal } from "@/components/employees/ArchivedBioModal";
import { useConfirmation } from "@/components/ui";
import { WorkSiteChips } from "@/components/employees/EmployeeWorkSites";

const LIMIT = 20;

function normalizeStr(str: string): string {
  const cyr: Record<string, string> = {
    'а':'a','б':'b','в':'v','г':'g','д':'d','е':'e','ё':'yo','ж':'j','з':'z',
    'и':'i','й':'y','к':'k','л':'l','м':'m','н':'n','о':'o','п':'p','р':'r',
    'с':'s','т':'t','у':'u','ф':'f','х':'x','ц':'c','ч':'ch','ш':'sh',
    'ъ':"'",'ь':"'",'э':'e','ю':'yu','я':'ya',
    'ғ':'g','қ':'q','ҳ':'h','ў':'o',
  };
  return str.toLowerCase().split('').map(c => cyr[c] || c).join('');
}

const LEAVE_LABELS: Record<string, { label: string; emoji: string }> = {
  VACATION:  { label: "Yillik ta'til",  emoji: "🏖" },
  SICK:      { label: "Kasallik",        emoji: "🤒" },
  PERSONAL:  { label: "Shaxsiy sabab",   emoji: "🏠" },
  MATERNITY: { label: "Tug'ruq ta'tili", emoji: "🤱" },
  UNPAID:    { label: "Haqsiz ta'til",   emoji: "📋" },
};

type EmpForm = {
  fullName:     string;
  gender:       "MALE" | "FEMALE";
  phone:        string;
  employeeNo:   string;
  baseSalary:   number;
  departmentId: string;
  positionId:   string;
  username:     string;
  password:     string;
  birthDate?:   string;
  /** JSHSHIR (PINFL) — ixtiyoriy, 14 raqam */
  pinfl:        string;
};

/** JSHSHIR'ni ko'ra va tahrirlay oladigan rollar (backend bilan bir xil) */
const PINFL_ROLES = ["SUPER_ADMIN", "ASSISTANT_ADMIN", "ADMIN", "DIRECTOR"];

// ── Employee Form Modal ──────────────────────────
function EmployeeModal({
  open, onClose, employee, departments, positions, targetHospitalId,
}: {
  open: boolean;
  onClose: () => void;
  employee?: any;
  departments: any[];
  positions: any[];
  targetHospitalId?: string;
  currentUserRole?: string;
}) {
  const { register, handleSubmit, reset, watch, setValue, formState: { errors, dirtyFields } } = useForm<EmpForm>({
    defaultValues: { gender: "FEMALE" },
  });
  const { user } = useAuthStore();
  const canSeePinfl = PINFL_ROLES.includes(user?.role ?? "");
  const pinflParams = targetHospitalId ? { targetHospitalId } : undefined;
  // Ro'yxatdagi xodim obyektida JSHSHIR yo'q (shaxsiy ma'lumot) — kartochka
  // ochilganda alohida olinadi.
  const { data: employeeDetail } = useQuery({
    queryKey: ["employee-detail", employee?.id, targetHospitalId],
    queryFn: () => employeesApi.get(employee.id, pinflParams),
    enabled: open && !!employee?.id && canSeePinfl,
  });
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [showPhotoMenu, setShowPhotoMenu] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const photoRef       = useRef<HTMLInputElement>(null);
  const photoRefCamera = useRef<HTMLInputElement>(null);
  const [lookupResults, setLookupResults] = useState<any[]>([]);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [showLookup, setShowLookup]       = useState(false);
  const lookupDebounceRef = useRef<ReturnType<typeof setTimeout>>();
  const [bioEmpId, setBioEmpId] = useState<string | null>(null);

  const qc = useQueryClient();

  const watchedName = watch("fullName");
  const watchedBirthDate = watch("birthDate");

  useEffect(() => {
    if (employee) return;
    if (!watchedName || watchedName.trim().length < 3) {
      setLookupResults([]);
      setShowLookup(false);
      return;
    }

    clearTimeout(lookupDebounceRef.current);
    lookupDebounceRef.current = setTimeout(async () => {
      setLookupLoading(true);
      try {
        const results = await employeesApi.lookup({
          fullName:  watchedName.trim(),
          birthDate: watchedBirthDate || undefined,
          ...(targetHospitalId ? { targetHospitalId } : {}),
        });
        setLookupResults(results ?? []);
        setShowLookup((results ?? []).length > 0);
      } catch {
        setLookupResults([]);
      } finally {
        setLookupLoading(false);
      }
    }, 600);

    return () => clearTimeout(lookupDebounceRef.current);
  }, [watchedName, watchedBirthDate, employee, targetHospitalId]);

  const hasAccount = !!employee?.user?.username;

  useEffect(() => {
    if (employee) {
      reset({
        fullName:     employee.fullName,
        gender:       employee.gender,
        phone:        employee.phone || "",
        employeeNo:   employee.employeeNo || "",
        baseSalary:   Number(employee.baseSalary) || 0,
        departmentId: employee.departmentId,
        positionId:   employee.positionId,
        username:     employee.user?.username || "",
        password:     "",
        birthDate:    employee.birthDate ? employee.birthDate.split('T')[0] : "",
        pinfl:        "",
      });
    } else {
      reset({ 
        gender: "FEMALE", 
        fullName: "", 
        phone: "", 
        employeeNo: "", 
        baseSalary: 0, 
        departmentId: "", 
        positionId: "", 
        username: "", 
        password: "",
        birthDate: employee?.birthDate
          ? new Date(employee.birthDate).toISOString().slice(0, 10)
          : "",
        pinfl: "",
      });
    }
    setPhotoFile(null);
    setPhotoPreview(null);
    setShowPassword(false);
  }, [employee, reset, open]);

  // Kartochkadan kelgan JSHSHIR — "o'zgartirilmagan" holatda qo'yiladi.
  useEffect(() => {
    if (employeeDetail && employeeDetail.id === employee?.id) {
      setValue("pinfl", employeeDetail.pinfl ?? "", { shouldDirty: false });
    }
  }, [employeeDetail, employee?.id, setValue]);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const params = targetHospitalId ? { targetHospitalId } : undefined;

  const mutation = useMutation({
    mutationFn: async (data: EmpForm) => {
      const { birthDate, pinfl, ...rest } = data;
      // JSHSHIR faqat foydalanuvchi o'zgartirganda yuboriladi — aks holda
      // (masalan ruxsati yo'q rol) mavjud qiymat tasodifan o'chib ketmaydi.
      const pinflPatch = canSeePinfl && dirtyFields.pinfl
        ? { pinfl: (pinfl ?? "").replace(/[\s-]/g, "") }
        : {};
      const emp = employee
        ? await employeesApi.update(
            employee.id,
            { ...rest, birthDate: birthDate || undefined, ...pinflPatch },
            params
          )
        : await employeesApi.create(
            { ...rest, birthDate: birthDate || undefined, ...pinflPatch },
            params
          );
      if (photoFile) {
        // Modal orqali saqlanganda ham rasm oldin kichraytiriladi
        const prepared = await compressImage(photoFile);
        await employeesApi.uploadPhoto(emp.id, prepared, params);
      }
      return emp;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["employees"] });
      qc.invalidateQueries({ queryKey: ["employee-detail"] });
      toast.success(employee ? "Xodim yangilandi" : "Xodim qo'shildi");
      onClose();
      reset();
    },
    onError: (e: any) =>
      toast.error(describeUploadError(e), { duration: 8000 }),
  });

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center sheet-safe justify-center p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="absolute inset-0 bg-[rgba(23,32,40,.45)] backdrop-blur-[6px] dark:bg-[rgba(4,7,12,.7)]" onClick={onClose} />
      <div className="relative card w-full sm:max-w-lg max-h-[92vh] sm:max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[var(--border)] shadow-2xl bg-[var(--bg-card)] text-[var(--text-primary)]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)] sticky top-0 bg-[var(--bg-card)]/90 backdrop-blur-md z-10">
          <h2 className="font-bold text-lg text-[var(--text-primary)]">
            {employee ? "Xodimni tahrirlash" : "Yangi xodim qo'shish"}
          </h2>
          <button onClick={onClose} className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="p-6 space-y-4">
          <div className="flex items-center gap-4 p-3 rounded-xl bg-[var(--bg-hover)]/40 border border-[var(--border)]/50">
            <div
              onClick={() => setShowPhotoMenu(true)}
              className="relative group w-16 h-16 rounded-full flex-shrink-0 overflow-hidden border-2 border-dashed border-[var(--border)] hover:border-[var(--brand)] cursor-pointer transition-all flex items-center justify-center bg-[var(--bg-hover)]"
            >
              {photoPreview ? (
                <img src={photoPreview} alt="preview" className="w-full h-full object-cover" loading="lazy" decoding="async" />
              ) : employee?.photoUrl ? (
                <img src={buildPhotoUrl(employee.photoUrl)} alt="photo" className="w-full h-full object-cover" loading="lazy" decoding="async" />
              ) : (
                <Camera className="w-6 h-6 text-[var(--text-muted)] group-hover:text-[var(--brand-strong)] transition-colors" />
              )}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                <Camera className="w-5 h-5 text-white" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold text-[var(--text-primary)]">Profil rasmi</p>
                {employee?.id && !photoPreview && ["SUPER_ADMIN", "ASSISTANT_ADMIN", "DIRECTOR", "ADMIN"].includes(user?.role ?? "") && <EmployeeTerminalBadge hospitalId={targetHospitalId || employee.hospitalId || user?.hospitalId || undefined} employeeId={employee.id} photoUrl={employee.photoUrl} />}
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">JPG yoki PNG formatda</p>
              <button
                type="button"
                onClick={() => setShowPhotoMenu(true)}
                className="btn-secondary text-xs px-3 py-1 mt-2 inline-flex items-center gap-1.5"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                {photoFile ? photoFile.name.substring(0, 16) + "..." : "Rasm tanlash"}
              </button>
            </div>
            <input ref={photoRef}       type="file" accept="image/*"                    className="hidden" onChange={handlePhotoSelect} />
            <input ref={photoRefCamera} type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePhotoSelect} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">F.I.O *</label>
              <input
                {...register("fullName", { required: "Ism kiritish shart", minLength: { value: 2, message: "Kamida 2 harf" } })}
                className="input-field w-full text-[var(--text-primary)] font-medium"
                placeholder="Masalan: Aziza Karimova"
              />
              {errors.fullName && <p className="text-xs text-[var(--danger-strong)] mt-1 font-semibold">{errors.fullName.message}</p>}
            </div>

            {!employee && (
              <div className="col-span-2">
                {lookupLoading && (
                  <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--bg-hover)] text-xs text-[var(--text-muted)]">
                    <div className="w-3 h-3 border border-[var(--brand)] border-t-transparent rounded-full animate-spin" />
                    Arxivdan mos keluvchi xodimlar qidirilmoqda...
                  </div>
                )}

                {showLookup && lookupResults.length > 0 && (
                  <div className="space-y-2.5 p-3 rounded-xl border border-[var(--warning-soft)] bg-[var(--warning-soft)]">
                    <p className="text-xs font-bold text-[var(--warning-strong)] flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" /> Mos keluvchi arxiv yozuvlari topildi:
                    </p>
                    {lookupResults.map((r) => {
                      const confidenceColor =
                        r.confidence === 'HIGH'   ? 'border-[var(--danger-soft)] bg-[var(--danger-soft)]'    :
                        r.confidence === 'MEDIUM' ? 'border-[var(--warning-soft)] bg-[var(--warning-soft)]' :
                                          'border-[var(--border)] bg-[var(--bg-soft)]';
                      const confidenceLabel =
                        r.confidence === 'HIGH'   ? '🔴 Yuqori moslik' :
                        r.confidence === 'MEDIUM' ? '🟡 O\'rta moslik'  :
                                          '⚪ Past moslik';

                      return (
                        <div key={r.id} className={`rounded-xl border p-3 space-y-2 ${confidenceColor}`}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              {r.photoUrl ? (
                                <img
                                  src={photoThumbUrl(r.photoUrl)}
                                  alt={r.fullName}
                                  className="w-9 h-9 rounded-full object-cover flex-shrink-0" loading="lazy" decoding="async" />
                              ) : (
                                <div className={cn("w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0", getAvatarColor(r.fullName))}>
                                  {getInitials(r.fullName)}
                                </div>
                              )}
                              <div>
                                <p className="text-sm font-bold text-[var(--text-primary)]">{r.fullName}</p>
                                <p className="text-xs text-[var(--text-muted)] font-medium">{r.position} · {r.department}</p>
                              </div>
                            </div>
                            <span className="text-[10px] font-bold text-[var(--text-muted)] whitespace-nowrap">
                              {confidenceLabel}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-[var(--text-muted)] pt-1 border-t border-[var(--border)] font-medium">
                            <span>🏥 {r.hospital?.name}</span>
                            <span>⏱ {r.duration}</span>
                            <span>💰 {formatMoney(r.lastSalary)}</span>
                            {r.fireReason && (
                            <span>🚪 {
                              r.fireReason === 'RESIGNED'    ? "O'z xohishi" :
                              r.fireReason === 'FIRED'       ? "Bo'shatildi"  :
                              r.fireReason === 'RETIRED'     ? "Pensiya"      :
                              r.fireReason === 'TRANSFERRED' ? "O'tkazildi"   : "Boshqa"
                            }</span>
                          )}
                          {r.hospital?.phone && <span>📞 {r.hospital.phone}</span>}
                        </div>
                        <button 
                          type="button" 
                          onClick={() => setBioEmpId(r.id)} 
                          className="w-full mt-2 text-xs text-[var(--brand-strong)] hover:underline font-bold py-1.5 rounded-lg bg-[var(--brand-soft)] hover:bg-[var(--brand-soft)] transition-colors flex items-center justify-center gap-1"
                        >
                          Batafsil bio ko&apos;rish <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                   })}
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">Jinsi</label>
              <select {...register("gender")} className="input-field w-full font-medium">
                <option value="FEMALE">Ayol</option>
                <option value="MALE">Erkak</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">Terminal ID</label>
              <input {...register("employeeNo")} className="input-field w-full font-mono font-medium" placeholder="Avtomatik" />
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">Telefon</label>
              <input {...register("phone")} className="input-field w-full font-medium" placeholder="+998901234567" />
            </div>

            {canSeePinfl && (
              <div>
                <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
                  JSHSHIR <span className="normal-case font-medium text-[var(--text-muted)]">(ixtiyoriy)</span>
                </label>
                <input
                  {...register("pinfl", {
                    validate: (value) =>
                      !value || /^\d{14}$/.test(value.replace(/[\s-]/g, "")) || "JSHSHIR 14 ta raqamdan iborat bo‘lishi kerak",
                  })}
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={20}
                  className="input-field w-full font-mono font-medium"
                  placeholder="14 ta raqam"
                />
                {errors.pinfl && <p className="mt-1 text-xs text-[var(--danger-strong)]">{errors.pinfl.message}</p>}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">Tug&apos;ilgan sana</label>
              <input
                {...register("birthDate")}
                type="date"
                className="input-field w-full font-medium"
                max={new Date().toISOString().slice(0, 10)}
              />
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">Asosiy maosh</label>
              <input
                {...register("baseSalary", { valueAsNumber: true })}
                type="number"
                className="input-field w-full font-semibold"
                placeholder="0"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">Bo&apos;lim *</label>
              <select {...register("departmentId", { required: "Bo'lim tanlash shart" })} className="input-field w-full font-medium">
                <option value="">Tanlang</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              {errors.departmentId && <p className="text-xs text-[var(--danger-strong)] mt-1 font-semibold">{errors.departmentId.message}</p>}
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">Lavozim *</label>
              <select {...register("positionId", { required: "Lavozim tanlash shart" })} className="input-field w-full font-medium">
                <option value="">Tanlang</option>
                {positions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              {errors.positionId && <p className="text-xs text-[var(--danger-strong)] mt-1 font-semibold">{errors.positionId.message}</p>}
            </div>
          </div>

          <div className="border border-[var(--border)] rounded-2xl p-4 space-y-3 bg-[var(--bg-hover)]/30">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[var(--brand-strong)]" />
                <span className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider">Mobil Kirish (Login)</span>
              </div>
              {hasAccount && (
                <span className="text-[10px] bg-[var(--success-soft)] text-[var(--success-strong)] px-2 py-0.5 rounded-full font-bold">
                  Mavjud: {employee?.user?.username}
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-muted)] font-medium">
              {hasAccount
                ? "Username yoki parolni o'zgartirish uchun kiriting (aks holda o'zgarmaydi)"
                : "Xodim mobil ilovaga kirishi uchun login ma'lumotlarini yarating"}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[var(--text-primary)] mb-1.5">Username</label>
                <input
                  {...register("username")}
                  className="input-field w-full font-medium"
                  placeholder={hasAccount ? employee?.user?.username : "emp001"}
                  autoComplete="off"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[var(--text-primary)] mb-1.5">Parol</label>
                <div className="relative">
                  <input
                    {...register("password")}
                    type={showPassword ? "text" : "password"}
                    className="input-field w-full pr-9 font-medium"
                    placeholder={hasAccount ? "••••••••" : "min 6 belgi"}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(v => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="flex gap-3 pt-3">
            <button type="button" onClick={onClose} className="btn-secondary flex-1 py-2.5 font-bold">Bekor</button>
            <button type="submit" disabled={mutation.isPending} className="btn-primary flex-1 py-2.5 font-bold">
              {mutation.isPending ? "Saqlanmoqda..." : (employee ? "Yangilash" : "Qo'shish")}
            </button>
          </div>
        </form>
      </div>

      {showPhotoMenu && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center" onClick={() => setShowPhotoMenu(false)}>
          <div className="w-full max-w-lg bg-[var(--bg-card)] rounded-t-2xl border-t border-[var(--border)] p-4 pb-8 space-y-2 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="w-12 h-1.5 rounded-full bg-[var(--border)] mx-auto mb-3 opacity-60" />
            <button type="button"
              className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl hover:bg-[var(--bg-hover)] text-[var(--text-primary)] font-bold transition-colors"
              onClick={() => { setShowPhotoMenu(false); photoRefCamera.current?.click(); }}>
              <Camera className="w-5 h-5 text-[var(--brand-strong)]" />
              <span>Kameradan rasmga olish</span>
            </button>
            <button type="button"
              className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl hover:bg-[var(--bg-hover)] text-[var(--text-primary)] font-bold transition-colors"
              onClick={() => { setShowPhotoMenu(false); photoRef.current?.click(); }}>
              <ImageIcon className="w-5 h-5 text-[var(--brand-strong)]" />
              <span>Galereyadan tanlash</span>
            </button>
          </div>
        </div>
      )}
      {bioEmpId && (
        <ArchivedBioModal
          empId={bioEmpId}
          onClose={() => setBioEmpId(null)}
        />
      )}
    </div>
  );
}

const FIRE_REASONS = [
  { value: "RESIGNED",    label: "O'z xohishi bilan ketdi" },
  { value: "FIRED",       label: "Ishdan bo'shatildi"       },
  { value: "RETIRED",     label: "Pensiyaga chiqdi"         },
  { value: "TRANSFERRED", label: "Boshqa joyga o'tdi"       },
  { value: "OTHER",       label: "Boshqa sabab"             },
];

function FireModal({
  open,
  onClose,
  employee,
  targetHospitalId,
}: {
  open: boolean;
  onClose: () => void;
  employee: any;
  targetHospitalId?: string;
}) {
  const qc = useQueryClient();
  const [reason,  setReason]  = useState("RESIGNED");
  const [note,    setNote]    = useState("");
  const [firedAt, setFiredAt] = useState(dayjs().format("YYYY-MM-DD"));

  useEffect(() => {
    if (open) {
      setReason("RESIGNED");
      setNote("");
      setFiredAt(dayjs().format("YYYY-MM-DD"));
    }
  }, [open]);

  const mutation = useMutation({
    mutationFn: () =>
      employeesApi.fire(
        employee.id,
        { fireReason: reason, fireNote: note || undefined, firedAt },
        targetHospitalId ? { targetHospitalId } : undefined,
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["employees"] });
      toast.success(`${employee.fullName} ishdan bo'shatildi`);
      onClose();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Xatolik"),
  });

  if (!open || !employee) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center sheet-safe justify-center p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="absolute inset-0 bg-[rgba(23,32,40,.45)] backdrop-blur-[6px] dark:bg-[rgba(4,7,12,.7)]" onClick={onClose} />
      <div className="relative card w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-[var(--border)] shadow-2xl bg-[var(--bg-card)] text-[var(--text-primary)]">
        
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[var(--warning-soft)] border border-[var(--warning-soft)] flex items-center justify-center text-[var(--warning-strong)]">
              <UserX className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-[var(--text-primary)] text-base">Ishdan bo&apos;shatish</h2>
              <p className="text-xs text-[var(--text-muted)] font-medium">{employee.fullName}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex items-center gap-3 p-3.5 rounded-xl bg-[var(--bg-hover)]/40 border border-[var(--border)]">
            {employee.photoUrl ? (
              <img
                src={buildPhotoUrl(employee.photoUrl)}
                alt={employee.fullName}
                className="w-11 h-11 rounded-full object-cover flex-shrink-0" loading="lazy" decoding="async" />
            ) : (
              <div className={cn("w-11 h-11 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0", getAvatarColor(employee.fullName))}>
                {getInitials(employee.fullName)}
              </div>
            )}
            <div>
              <p className="font-bold text-[var(--text-primary)] text-sm">{employee.fullName}</p>
              <p className="text-xs text-[var(--text-muted)] font-medium mt-0.5">
                {employee.department?.name} · {employee.position?.name}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] font-semibold opacity-90 mt-0.5">
                Ishga kirgan: {dayjs(employee.hiredAt).format("DD.MM.YYYY")}
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
              Ketish sababi *
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="input-field w-full font-medium"
            >
              {FIRE_REASONS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
              Ketgan sana *
            </label>
            <input
              type="date"
              value={firedAt}
              onChange={(e) => setFiredAt(e.target.value)}
              className="input-field w-full font-medium"
              max={dayjs().format("YYYY-MM-DD")}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
              Qo&apos;shimcha izoh <span className="normal-case opacity-60 font-normal">(ixtiyoriy)</span>
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="input-field w-full resize-none font-medium"
              rows={3}
              placeholder="Masalan: Shaxsiy sabablarga ko'ra..."
            />
          </div>

          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--warning-soft)] border border-[var(--warning-soft)] text-[var(--warning-strong)] font-medium">
            <AlertTriangle className="w-4 h-4 text-[var(--warning-strong)] flex-shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed">
              Xodim ishdan bo&apos;shatilgach arxivga o&apos;tkaziladi. 
              Barcha tarixi (davomat, maosh) saqlanadi.
            </p>
          </div>
        </div>

        <div className="flex gap-3 px-6 pb-6">
          <button
            onClick={onClose}
            className="btn-secondary flex-1 py-2.5 font-bold"
          >
            Bekor
          </button>
          <button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
            className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--warning-strong)] hover:opacity-90 text-[var(--bg-card)] text-sm font-bold transition-colors disabled:opacity-50"
          >
            {mutation.isPending ? "Saqlanmoqda..." : "Bo'shatishni tasdiqlash"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Memoized table row ────────────────────────────
const EmpRow = memo(function EmpRow({
  emp, lunchLate, onLeave, onEdit, onFire, onDelete, onPhoto, uploadingId, router, selected, onSelect,
}: {
  emp: any;
  lunchLate?: number;
  onLeave: any;
  onEdit: (emp: any) => void;
  onDelete: (id: string) => void;
  onFire: (emp: any) => void;
  onPhoto: (id: string) => void;
  uploadingId: string | null;
  router: any;
  selected: boolean;
  onSelect: (id: string, checked: boolean) => void;
  // EmpRow ichida vaqtinchalik
}) {
  return (
    <tr className={cn(
      "border-b border-[var(--border)] transition-colors hover:bg-[var(--bg-soft)]",
      selected && "bg-[var(--brand-soft)] hover:bg-[var(--brand-soft)]"
    )}>
      <td className="pl-5 pr-2 py-3.5 w-10">
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onSelect(emp.id, !selected); }}
          className="text-[var(--text-muted)] hover:text-[var(--brand-strong)] transition-colors"
        >
          {selected
            ? <CheckSquare className="w-4 h-4 text-[var(--brand-strong)]" />
            : <Square className="w-4 h-4" />}
        </button>
      </td>
      <td className="px-5 py-3.5">
        <div className="flex items-center gap-3">
          <div className="relative flex-shrink-0"><button onClick={(e) => { e.stopPropagation(); onPhoto(emp.id); }} className="relative group block">
            {emp.photoUrl ? (
              <img src={photoThumbUrl(emp.photoUrl)} alt={emp.fullName} className="w-10 h-10 rounded-full object-cover border border-[var(--border)]" loading="lazy" decoding="async" />
            ) : (
              <div className={cn("w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold text-white shadow-inner", getAvatarColor(emp.fullName))}>
                {getInitials(emp.fullName)}
              </div>
            )}
            <div className="absolute inset-0 rounded-full bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <Camera className="w-4 h-4 text-white" />
            </div>
            {uploadingId === emp.id && (
              <div className="absolute inset-0 rounded-full bg-black/70 flex items-center justify-center">
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              </div>
            )}
          </button>
            {emp.photoUrl && uploadingId !== emp.id && <span className="absolute -bottom-0.5 -right-0.5"><EmployeeTerminalBadgeIcon status={emp.terminalPhotoStatus} hospitalId={emp.hospitalId} employeeId={emp.id} compact /></span>}
          </div>
          <div className="min-w-0">
          <button onClick={() => router.push(`/dashboard/employees/${emp.id}`)} className="block text-left group/name">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-bold text-sm text-[var(--text-primary)] group-hover/name:text-[var(--brand-strong)] dark:group-hover/name:text-[var(--brand-strong)] transition-colors">{emp.fullName}</p>
              {lunchLate && lunchLate > 0 ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--warning-soft)] border border-[var(--warning-soft)] text-[var(--warning-strong)] whitespace-nowrap">
                  <Coffee className="w-3 h-3" />+{lunchLate}m
                </span>
              ) : null}
              {onLeave && (
                <span
                  title={`${LEAVE_LABELS[onLeave.type]?.label ?? onLeave.type} · ${onLeave.startDate?.slice(0,10)} – ${onLeave.endDate?.slice(0,10)}`}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--success-soft)] text-[var(--success-strong)] whitespace-nowrap cursor-help"
                >
                  <Palmtree className="w-3 h-3" />
                  {LEAVE_LABELS[onLeave.type]?.emoji} Ta&apos;tilda
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-muted)] font-medium mt-0.5">{emp.phone || "—"}</p>
          </button>
          <WorkSiteChips
            sites={emp.workSites}
            legacy={emp.gpsLat != null && emp.gpsLng != null}
            href={`/dashboard/employees/${emp.id}?tab=gps`}
          />
          </div>
        </div>
      </td>
      <td className="px-5 py-3.5 font-bold text-[var(--text-primary)]">{emp.department?.name || "—"}</td>
      <td className="px-5 py-3.5 text-[var(--text-muted)] font-semibold">{emp.position?.name || "—"}</td>
      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[var(--text-muted)]">{emp.employeeNo || <span className="opacity-30">—</span>}</td>
      <td className="px-5 py-3.5 font-semibold text-[var(--text-primary)]">{emp.baseSalary == null ? "—" : formatMoney(emp.baseSalary)}</td>
      <td className="px-5 py-3.5">
      {emp.firedAt || emp.status === 'FIRED'
        ? <span className="inline-flex items-center text-[11.5px] font-semibold px-[9px] py-[3px] rounded-full bg-[var(--danger-soft)] text-[var(--danger-strong)]">Ketgan</span>
        : emp.status === 'ON_LEAVE'
        ? <span className="inline-flex items-center text-[11.5px] font-semibold px-[9px] py-[3px] rounded-full bg-[var(--brand-soft)] text-[var(--brand-strong)]">Ta&apos;tilda</span>
        : <span className="inline-flex items-center text-[11.5px] font-semibold px-[9px] py-[3px] rounded-full bg-[var(--success-soft)] text-[var(--success-strong)]">Faol</span>
      }
      </td>
      <td className="px-5 py-3.5">
        <div className="flex items-center gap-1 justify-end">
          <button onClick={() => onEdit(emp)} 
            className="text-[var(--brand-strong)] hover:text-[var(--brand-strong)] hover:bg-[var(--brand-soft)] px-2.5 py-1 rounded-lg text-xs font-bold transition-colors">
            Tahrirlash
          </button>
          {!emp.firedAt && (
            <button
              onClick={() => onFire(emp)}
              className="px-2.5 py-1 rounded-lg text-xs font-bold text-[var(--warning-strong)] hover:text-[var(--warning-strong)] hover:bg-[var(--warning-soft)] transition-colors"
              title="Ishdan bo'shatish">
              Bo&apos;shatish
            </button>
          )}
          <button
            onClick={() => onDelete(emp.id)}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger-strong)] hover:bg-[var(--danger-soft)] transition-colors">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </td>
    </tr>
  );
});

// ── Import menyusi (dizayn: CSV import, shablon va ID tuzatish bitta menyuda) ──
function ImportMenu({ importing, fixing, onImport, onTemplate, onFixNumbers }: {
  importing: boolean; fixing: boolean; onImport: () => void; onTemplate: () => void; onFixNumbers: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  const items = [
    { icon: <Upload className="h-4 w-4" />, title: importing ? "Import..." : "CSV import", hint: "Ko'p xodimni bir vaqtda qo'shish", run: onImport, disabled: importing },
    { icon: <Download className="h-4 w-4" />, title: "CSV shablon", hint: "Import uchun namuna fayl", run: onTemplate, disabled: false },
    { icon: <b className="w-4 text-center font-mono text-sm">#</b>, title: fixing ? "Tuzatilmoqda..." : "Terminal ID tuzatish", hint: "Eski EMP-XXXXXX ID'larni raqamli formatga o'tkazish", run: onFixNumbers, disabled: fixing },
  ];
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} className="btn-secondary min-h-10 px-3 text-[13px]">
        <FolderInput className="h-4 w-4" aria-hidden />
        <span className="hidden sm:inline">Import</span>
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-30 mt-1.5 w-72 rounded-[14px] border border-[var(--border)] bg-[var(--bg-card)] p-1.5 shadow-dialog">
          {items.map((it) => (
            <button
              key={it.hint}
              type="button"
              role="menuitem"
              disabled={it.disabled}
              onClick={() => { setOpen(false); it.run(); }}
              className="flex w-full items-start gap-2.5 rounded-[10px] px-2.5 py-2 text-left hover:bg-[var(--bg-soft)] disabled:opacity-50"
            >
              <span className="mt-0.5 text-[var(--text-muted)]">{it.icon}</span>
              <span className="min-w-0">
                <b className="block text-[13px] font-semibold">{it.title}</b>
                <small className="block text-xs text-[var(--text-muted)]">{it.hint}</small>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Rasmli xodimlar foizi — aylana ko'rinishida */
function PhotoRing({ pct, loading }: { pct: number; loading: boolean }) {
  const C = 2 * Math.PI * 22;
  return (
    <svg viewBox="0 0 54 54" className={cn("h-[54px] w-[54px] flex-shrink-0", loading && "animate-pulse")} role="img" aria-label={`${pct}% xodimning rasmi bor`}>
      <circle cx="27" cy="27" r="22" fill="none" stroke="var(--bg-soft)" strokeWidth="6" />
      <circle
        cx="27" cy="27" r="22" fill="none" stroke="var(--success)" strokeWidth="6" strokeLinecap="round"
        strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} transform="rotate(-90 27 27)"
        className="transition-[stroke-dashoffset] duration-700"
      />
      <text x="27" y="31" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--text-primary)">{pct}%</text>
    </svg>
  );
}

// ── Main Page ────────────────────────────────────

/**
 * Rasm yuklash natijasini ko'rsatadi.
 *
 * Rasm bazaga saqlanadi va terminalga FONDA yuboriladi — foydalanuvchi
 * terminalni kutmaydi. Terminal o'chiq bo'lsa rasm baribir saqlanadi va
 * keyinroq Muassasalar sahifasidagi "Sync" tugmasi bilan yuboriladi.
 */
function showPhotoResult(_updatedEmp: any, toastId: string | number) {
  toast.success("Rasm saqlandi", { id: toastId });
}

/** Yuklash umuman o'tmagan holat uchun tushunarli izoh */
function describeUploadError(err: any): string {
  const serverMsg = err?.response?.data?.message;
  if (serverMsg) return serverMsg;

  if (err?.code === "ECONNABORTED") {
    return "Rasm yuklash juda uzoq davom etdi. Rasm saqlangan bo'lishi mumkin — sahifani yangilab tekshiring.";
  }
  if (err?.response?.status === 413) {
    return "Rasm hajmi juda katta. Kichikroq rasm tanlang.";
  }
  if (!err?.response) {
    return "Serverga ulanib bo'lmadi. Internet aloqasini tekshiring.";
  }
  return "Rasm yuklashda xatolik. Qayta urinib ko'ring.";
}

export default function EmployeesPage() {
  const qc = useQueryClient();
  const router = useRouter();
  const { confirm } = useConfirmation();
  const { user, selectedHospital } = useAuthStore();

  const targetHospitalId = isSuperLike(user?.role)
    ? (selectedHospital?.id || undefined)
    : undefined;
  const params = targetHospitalId ? { targetHospitalId } : undefined;

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch]           = useState("");
  const [deptFilter, setDeptFilter]   = useState("");
  const [photoFilter, setPhotoFilter] = useState<"all" | "with" | "without">("all");
  const [modalOpen, setModalOpen]     = useState(false);
  const [editEmp, setEditEmp]         = useState<any>(null);
  const [uploadingEmpId, setUploadingEmpId]     = useState<string | null>(null);
  const [showPhotoMenuMain, setShowPhotoMenuMain] = useState(false);
  const [importing, setImporting]     = useState(false);
  const [fixing, setFixing]           = useState(false);
  const [fireModalOpen, setFireModalOpen] = useState(false);
  const [fireEmp, setFireEmp]         = useState<any>(null);
  const [statusFilter, setStatusFilter] = useState("");

  const [selectedIds, setSelectedIds]   = useState<string[]>([]);
  const [showBulkDept, setShowBulkDept] = useState(false);
  const [bulkDeptId, setBulkDeptId]     = useState("");
  const [isPending, startTransition] = useTransition();

  const photoInputRef      = useRef<HTMLInputElement>(null);
  const photoInputCameraRef = useRef<HTMLInputElement>(null);
  const csvInputRef        = useRef<HTMLInputElement>(null);
  const sentinelRef        = useRef<HTMLDivElement>(null);
  const mobileSentinelRef  = useRef<HTMLDivElement>(null);
  const tableContainerRef  = useRef<HTMLDivElement>(null);

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
  } = useInfiniteQuery({
    queryKey: ["employees", search, deptFilter, statusFilter, targetHospitalId],

    queryFn: ({ pageParam = 1 }) =>
      employeesApi.list({
        search,
        departmentId: deptFilter || undefined,
        employeeStatus: statusFilter || undefined,
        page: pageParam as number,
        limit: LIMIT,
        ...(params || {}),
      }),
    getNextPageParam: (lastPage: any) => {
      const meta = lastPage?.meta;
      if (!meta) return undefined;
      return meta.page < meta.totalPages ? meta.page + 1 : undefined;
    },
    initialPageParam: 1,
    refetchInterval: q => q.state.data?.pages.some((p: any) => p.data?.some((e: any) => e.terminalPhotoStatus === "WAITING")) ? 15000 : false,
  });

  const allLoaded  = data?.pages.flatMap((p: any) => p?.data ?? []) ?? [];
  const total      = data?.pages[0]?.meta?.total ?? 0;

  const { data: statsRaw, isLoading: statsLoading } = useQuery({
    queryKey: ["employees-photo-stats", deptFilter, targetHospitalId],
    queryFn: () => employeesApi.list({
      limit: 2000,
      page: 1,
      departmentId: deptFilter || undefined,
      ...(params || {}),
    }),
    staleTime: 60_000,
    select: (d: any) => {
      const list: any[] = d?.data ?? [];
      const withPhoto = list.filter((e) => !!e.photoUrl).length;
      return {
        total:       d?.meta?.total ?? list.length,
        withPhoto,
        withoutPhoto: list.length - withPhoto,
        pct: list.length > 0 ? Math.round((withPhoto / list.length) * 100) : 0,
      };
    },
  });

  const photoStats = statsRaw ?? { total: 0, withPhoto: 0, withoutPhoto: 0, pct: 0 };

  const employees = photoFilter === "with"
    ? allLoaded.filter((e: any) => !!e.photoUrl)
    : photoFilter === "without"
    ? allLoaded.filter((e: any) => !e.photoUrl)
    : allLoaded;

  const handleObserver = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
        fetchNextPage();
      }
    },
    [fetchNextPage, hasNextPage, isFetchingNextPage],
  );

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(handleObserver, {
      root: tableContainerRef.current,
      threshold: 0.1,
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [handleObserver]);

  useEffect(() => {
    const el = mobileSentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(handleObserver, { threshold: 0.1 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [handleObserver]);

  useEffect(() => {
    startTransition(() => {
      setDeptFilter("");
      setSearchInput("");
      setSearch("");
      setPhotoFilter("all");
      setStatusFilter("");
      setSelectedIds([]);
    });
  }, [targetHospitalId]);

  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  const handleSearchChange = (val: string) => {
    setSearchInput(val);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setSearch(val.trim());
    }, 350);
  };

  useEffect(() => () => clearTimeout(debounceRef.current), []);

  useEffect(() => { window.scrollTo(0, 0); }, [search, deptFilter, targetHospitalId]);

  const { data: departments = [] } = useQuery({
    queryKey: ["departments", targetHospitalId],
    queryFn: () => departmentsApi.list(params),
  });

  const { data: positions = [] } = useQuery({
    queryKey: ["positions", targetHospitalId],
    queryFn: () => positionsApi.list(params),
  });

  const today = dayjs().format("YYYY-MM-DD");
  const { data: todayAttRaw } = useQuery({
    queryKey: ["attendance-daily-lunch", today, targetHospitalId],
    queryFn: () => attendanceApi.daily({ date: today, targetHospitalId }),
    staleTime: 2 * 60 * 1000,
  });

  const lunchLateMap = new Map<string, number>();
  if (Array.isArray(todayAttRaw)) {
    for (const r of todayAttRaw) {
      if (r.employeeId && (r.lunchLateMin ?? 0) > 0) lunchLateMap.set(r.employeeId, r.lunchLateMin);
    }
  }

  const { data: onLeaveRecords = [] } = useQuery({
    queryKey: ["employees-on-leave", today, targetHospitalId],
    queryFn: async () => {
      const data = await leaveApi.list({
        status: "APPROVED",
        limit: 500,
        ...(targetHospitalId ? { targetHospitalId } : {}),
      });
      const records: any[] = data?.records ?? [];
      return records.filter((r: any) => {
        const start = r.startDate?.slice(0, 10);
        const end   = r.endDate?.slice(0, 10);
        return today >= start && today <= end;
      });
    },
    staleTime: 5 * 60_000,
  });

  const onLeaveMap = useMemo(() => {
    const map = new Map<string, any>();
    for (const r of onLeaveRecords) {
      map.set(r.employeeId, r);
    }
    return map;
  }, [onLeaveRecords]);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => employeesApi.delete(id, params),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["employees"] }); toast.success("Xodim o'chirildi"); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "O'chirishda xatolik"),
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: () => employeesApi.bulkDelete(selectedIds, params),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["employees"] });
      toast.success(`${selectedIds.length} ta xodim o'chirildi`);
      setSelectedIds([]);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "O'chirishda xatolik"),
  });

  const bulkDeptMutation = useMutation({
    mutationFn: (deptId: string) => employeesApi.bulkMoveDepartment(selectedIds, deptId, params),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["employees"] });
      toast.success(`${selectedIds.length} ta xodim bo'limi o'zgartirildi`);
      setSelectedIds([]);
      setShowBulkDept(false);
      setBulkDeptId("");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Xatolik"),
  });

  const handleDeleteEmployee = async (id: string) => {
    const approved = await confirm({
      title: "Xodim o‘chirilsinmi?",
      description: "Tanlangan xodimni o‘chirishni tasdiqlang. Bog‘liq ma’lumot bo‘lsa tizim amalni rad etishi mumkin.",
      confirmLabel: "O‘chirish",
      tone: "danger",
    });
    if (approved) deleteMutation.mutate(id);
  };

  const handleBulkDelete = async () => {
    const approved = await confirm({
      title: `${selectedIds.length} ta xodim o‘chirilsinmi?`,
      description: "Bu amalni qaytarib bo‘lmaydi. Tanlangan xodimlar va ularga bog‘liq ruxsat etilgan ma’lumotlar o‘chiriladi.",
      confirmLabel: "Barchasini o‘chirish",
      tone: "danger",
    });
    if (approved) bulkDeleteMutation.mutate();
  };

  const toggleSelect = (id: string, checked: boolean) => {
    setSelectedIds(prev => checked ? [...prev, id] : prev.filter(x => x !== id));
  };
  const isAllSelected = employees.length > 0 && employees.every((e: any) => selectedIds.includes(e.id));
  const toggleSelectAll = () => {
    setSelectedIds(isAllSelected ? [] : employees.map((e: any) => e.id));
  };

  const handleExcel = async () => {
    try {
      const res = await employeesApi.exportExcel(params);
      downloadBlob(res.data, "xodimlar.xlsx");
    } catch { toast.error("Export xatoligi"); }
  };

  const handleFixNumbers = async () => {
    setFixing(true);
    try {
      const res = await employeesApi.fixEmployeeNumbers(params);
      const result = res?.data ?? res;
      qc.invalidateQueries({ queryKey: ["employees"] });
      toast.success(`Terminal ID tuzatildi: ${result?.fixed ?? 0} ta | o'tkazildi: ${result?.skipped ?? 0} ta`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Xatolik");
    } finally { setFixing(false); }
  };

  const handleCsvChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setImporting(true);
    try {
      const result = await employeesApi.importCsv(file, params);
      qc.invalidateQueries({ queryKey: ["employees"] });
      qc.invalidateQueries({ queryKey: ["departments"] });
      qc.invalidateQueries({ queryKey: ["positions"] });
      const imported   = result?.imported ?? 0;
      const newDepts   = result?.created?.departments ?? [];
      const newPos     = result?.created?.positions ?? [];
      const errs       = result?.errors ?? [];
      // Backend allaqachon bazada bor xodimlarni o'tkazib yuboradi
      const duplicates = result?.duplicates ?? [];

      if (imported > 0) {
        const extras: string[] = [];
        if (newDepts.length > 0) extras.push(`${newDepts.length} yangi bo'lim`);
        if (newPos.length > 0)   extras.push(`${newPos.length} yangi lavozim`);
        toast.success(`${imported} ta xodim import qilindi${extras.length ? ` (${extras.join(", ")} yaratildi)` : ""}`);
      } else if (duplicates.length > 0) {
        toast.warning(
          `Yangi xodim qo'shilmadi — ${duplicates.length} tasi allaqachon bazada bor`,
        );
      } else {
        toast.warning("Hech qanday xodim import qilinmadi");
      }

      // Dublikatlar — xato emas, lekin ko'rinishi kerak
      if (duplicates.length > 0 && imported > 0) {
        toast.warning(
          `${duplicates.length} ta xodim o'tkazib yuborildi (allaqachon bazada bor): ` +
            `${duplicates.slice(0, 2).join("; ")}${duplicates.length > 2 ? " ..." : ""}`,
          { duration: 10000 },
        );
      }

      if (errs.length > 0) toast.error(`${errs.length} ta xatolik: ${errs.slice(0, 2).join("; ")}${errs.length > 2 ? " ..." : ""}`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Import xatoligi");
    } finally { setImporting(false); }
  };

  const handlePhotoClick = (empId: string) => {
    setUploadingEmpId(empId);
    setShowPhotoMenuMain(true);
  };

const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !uploadingEmpId) return;
    e.target.value = "";
    const toastId = toast.loading("Rasm tayyorlanmoqda...");
    try {
      // ⚠️ Xom kamera fayli 3-10 MB bo'ladi va sekin internetda yuklash
      //    1-2 daqiqa davom etardi. Server uni baribir 800x800 ga siqadi,
      //    shuning uchun brauzerda oldindan kichraytiramiz.
      const original = file;
      const prepared = await compressImage(file);
      if (prepared.size < original.size) {
        console.info(
          `Rasm siqildi: ${formatBytes(original.size)} → ${formatBytes(prepared.size)}`,
        );
      }

      toast.loading("Rasm yuklanmoqda...", { id: toastId });
      const updatedEmp = await employeesApi.uploadPhoto(uploadingEmpId, prepared, params);
  
      qc.setQueriesData({ queryKey: ["employees"] }, (old: any) => {
        if (!old?.pages) return old;
        return {
          ...old,
          pages: old.pages.map((page: any) => ({
            ...page,
            data: page.data.map((e: any) =>
              e.id === uploadingEmpId ? { ...e, photoUrl: updatedEmp?.photoUrl, terminalPhotoStatus: "WAITING" } : e
            ),
          })),
        };
      });
  
      void qc.invalidateQueries({ queryKey: ["employees"] });
      showPhotoResult(updatedEmp, toastId);
    } catch (err: any) {
      toast.error(describeUploadError(err), { id: toastId, duration: 8000 });
    } finally {
      setUploadingEmpId(null);
    }
  };

  return (
    <div className="min-h-screen">
      <Topbar title="Xodimlar" subtitle={`Jami ${total} nafar xodim`} clock />

      <input ref={csvInputRef}         type="file" accept=".csv"    className="hidden" onChange={handleCsvChange} />
      <input ref={photoInputRef}       type="file" accept="image/*"                    className="hidden" onChange={handlePhotoChange} />
      <input ref={photoInputCameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePhotoChange} />

      <div className="p-4 lg:p-6 space-y-5 max-w-[1600px] mx-auto">
        {isSuperLike(user?.role) && !selectedHospital && (
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[var(--warning-soft)] border border-[var(--warning-soft)] text-[var(--warning-strong)] text-sm font-semibold shadow-sm">
            <AlertTriangle className="w-5 h-5 flex-shrink-0 text-[var(--warning-strong)]" />
            <span>Kasalxona tanlanmagan. <a href="/dashboard/hospitals" className="underline font-bold hover:text-[var(--warning-strong)]">Tanlash →</a></span>
          </div>
        )}

        {/* ── Qidiruv, filtrlar va amallar ── */}
        <section className="card flex flex-wrap items-center gap-2.5 p-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden />
            <input
              value={searchInput}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Ism, familiya, ID..."
              aria-label="Xodim qidirish"
              className="input-field w-full !pl-10 !pr-9"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => handleSearchChange("")}
                aria-label="Qidiruvni tozalash"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} aria-label="Bo'lim" className="input-field w-full sm:w-48">
            <option value="">Barcha bo&apos;limlar</option>
            {(departments as any[]).map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>

          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Holat" className="input-field w-full sm:w-40">
            <option value="">Barcha holat</option>
            <option value="ACTIVE">Faol</option>
            <option value="ON_LEAVE">Ta&apos;tilda</option>
            <option value="FIRED">Ketgan</option>
          </select>

          <span className="hidden h-7 w-px bg-[var(--border)] lg:block" aria-hidden />

          <div className="flex items-center gap-2">
            <button type="button" onClick={handleExcel} className="btn-secondary min-h-10 px-3 text-[13px]">
              <FileSpreadsheet className="h-4 w-4 text-[var(--success-strong)]" aria-hidden />
              <span className="hidden sm:inline">Excel</span>
            </button>

            <ImportMenu
              importing={importing}
              fixing={fixing}
              onImport={() => csvInputRef.current?.click()}
              onTemplate={async () => {
                try {
                  const res = await employeesApi.csvTemplate();
                  downloadBlob(res.data, "hodimlar_shablon.csv");
                } catch { toast.error("Shablon yuklab bo'lmadi"); }
              }}
              onFixNumbers={handleFixNumbers}
            />

            <button type="button" onClick={() => { setEditEmp(null); setModalOpen(true); }} className="btn-primary min-h-10 whitespace-nowrap px-3.5 text-[13px]">
              <Plus className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">Xodim</span> qo&apos;shish
            </button>
          </div>
        </section>

        {/* ── Profil rasmi holati ── */}
        {(statsLoading || photoStats.total > 0) && (
          <section className="card flex flex-wrap items-center gap-4 px-[18px] py-3.5">
            <PhotoRing pct={statsLoading ? 0 : photoStats.pct} loading={statsLoading} />
            <div className="min-w-0 flex-1">
              <b className="block text-sm font-semibold">Profil rasmi holati</b>
              <span className="text-[12.5px] text-[var(--text-muted)] tabular-nums">
                {statsLoading
                  ? "yuklanmoqda..."
                  : `${photoStats.withPhoto} ta rasmli (${photoStats.pct}%) · ${photoStats.withoutPhoto} ta rasmsiz`}
              </span>
            </div>
            <div className="flex rounded-[12px] bg-[var(--bg-soft)] p-1" role="radiogroup" aria-label="Rasm bo'yicha filtr">
              {([
                { v: "all", l: "Barchasi", count: photoStats.total },
                { v: "with", l: "Rasmli", count: photoStats.withPhoto },
                { v: "without", l: "Rasmsiz", count: photoStats.withoutPhoto },
              ] as const).map((pf) => (
                <button
                  key={pf.v}
                  type="button"
                  role="radio"
                  aria-checked={photoFilter === pf.v}
                  onClick={() => setPhotoFilter(pf.v)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-[9px] px-3 py-1.5 text-[12.5px] font-semibold transition-colors",
                    photoFilter === pf.v ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                  )}
                >
                  {pf.l}
                  <em className="not-italic rounded-full bg-[var(--bg-soft)] px-1.5 text-[11px] tabular-nums">{pf.count}</em>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* ── Mobile cards ── */}
        <div className="sm:hidden space-y-3">
          {(isLoading || isPending) && [...Array(5)].map((_, i) => (
            <div key={i} className="card p-4 animate-pulse space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[var(--bg-hover)]" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 rounded bg-[var(--bg-hover)] w-3/4" />
                  <div className="h-3 rounded bg-[var(--bg-hover)] w-1/2" />
                </div>
              </div>
            </div>
          ))}
          {!isLoading && !isPending && employees.length === 0 && (
            <div className="card p-8 text-center text-[var(--text-muted)] font-medium text-sm border border-[var(--border)]">Xodimlar topilmadi</div>
          )}
          {employees.map((emp: any) => (
            <div key={emp.id} className={cn("card p-4 transition-all", selectedIds.includes(emp.id) && "ring-2 ring-[var(--brand)]")}>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => toggleSelect(emp.id, !selectedIds.includes(emp.id))}
                  className="text-[var(--text-muted)] hover:text-[var(--brand-strong)] transition-colors flex-shrink-0"
                >
                  {selectedIds.includes(emp.id)
                    ? <CheckSquare className="w-5 h-5 text-[var(--brand-strong)]" />
                    : <Square className="w-5 h-5" />}
                </button>

                <div className="relative flex-shrink-0"><button onClick={() => handlePhotoClick(emp.id)} className="relative group block">
                  {emp.photoUrl
                    ? <img src={photoThumbUrl(emp.photoUrl)} alt={emp.fullName} className="w-11 h-11 rounded-full object-cover border border-[var(--border)]" loading="lazy" decoding="async" />
                    : <div className={cn("w-11 h-11 rounded-full flex items-center justify-center text-xs font-bold text-white shadow-inner", getAvatarColor(emp.fullName))}>
                        {getInitials(emp.fullName)}
                      </div>
                  }
                  <div className="absolute inset-0 rounded-full bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <Camera className="w-4 h-4 text-white" />
                  </div>
                </button>
                  {emp.photoUrl && uploadingEmpId !== emp.id && <span className="absolute -bottom-0.5 -right-0.5"><EmployeeTerminalBadgeIcon status={emp.terminalPhotoStatus} hospitalId={emp.hospitalId} employeeId={emp.id} compact /></span>}
                </div>

                <button className="flex-1 min-w-0 text-left" onClick={() => router.push(`/dashboard/employees/${emp.id}`)}>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="font-bold text-sm text-[var(--text-primary)]">{emp.fullName}</p>
                    {lunchLateMap.has(emp.id) && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[var(--warning-soft)] text-[var(--warning-strong)]">
                        <Coffee className="w-2.5 h-2.5" />+{lunchLateMap.get(emp.id)}m
                      </span>
                    )}
                    {onLeaveMap.has(emp.id) && (
                      <span
                        className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[var(--success-soft)] text-[var(--success-strong)]"
                      >
                        <Palmtree className="w-2.5 h-2.5" />
                        {LEAVE_LABELS[onLeaveMap.get(emp.id)?.type]?.emoji} Ta&apos;tilda
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-muted)] font-medium truncate mt-0.5">{emp.department?.name} · {emp.position?.name}</p>
                </button>

                {emp.firedAt || emp.status === 'FIRED'
                  ? <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--danger-soft)] text-[var(--danger-strong)] flex-shrink-0">Ketgan</span>
                  : emp.status === 'ON_LEAVE'
                  ? <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--brand-soft)] text-[var(--brand-strong)] flex-shrink-0">Ta&apos;tilda</span>
                  : <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--success-soft)] text-[var(--success-strong)] flex-shrink-0">Faol</span>
                }
              </div>

              <div className="mt-2 pl-[3.25rem] empty:hidden">
                <WorkSiteChips
                  sites={emp.workSites}
                  legacy={emp.gpsLat != null && emp.gpsLng != null}
                  href={`/dashboard/employees/${emp.id}?tab=gps`}
                  compact
                />
              </div>

              <div className="flex items-center gap-3 mt-3 pt-3 border-t border-[var(--border)]">
                <span className="font-mono text-xs font-semibold text-[var(--text-muted)]">{emp.employeeNo || "—"}</span>
                <span className="text-xs font-bold text-[var(--text-primary)] whitespace-nowrap">{emp.baseSalary == null ? "—" : formatMoney(emp.baseSalary)}</span>
                <div className="ml-auto flex items-center gap-1">
                  <button
                    onClick={() => { setEditEmp(emp); setModalOpen(true); }}
                    className="text-[var(--brand-strong)] hover:text-[var(--brand-strong)] px-2 py-1 rounded text-xs font-bold"
                  >
                    Tahrirlash
                  </button>
                  {!emp.firedAt && emp.status !== 'FIRED' && (
                    <button
                      onClick={() => { setFireEmp(emp); setFireModalOpen(true); }}
                      className="text-[var(--warning-strong)] hover:text-[var(--warning-strong)] px-2 py-1 rounded text-xs font-bold"
                    >
                      Bo&apos;shatish
                    </button>
                  )}
                  <button
                    onClick={() => void handleDeleteEmployee(emp.id)}
                    className="p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--danger-strong)] hover:bg-[var(--danger-soft)]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div ref={mobileSentinelRef} className="h-4 sm:hidden" />
        {isFetchingNextPage && (
          <div className="flex justify-center py-3 sm:hidden">
            <div className="w-5 h-5 border-2 border-[var(--brand)] border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {/* ── Desktop Table ── */}
        <div className="hidden sm:block card overflow-hidden">
          <div ref={tableContainerRef} className="overflow-x-auto overflow-y-auto max-h-[calc(100vh-250px)]">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-20">
                <tr className="bg-[var(--bg-soft)]">
                  <th className="pl-5 pr-2 py-3.5 w-10">
                    <button type="button" onClick={toggleSelectAll} className="text-[var(--text-muted)] hover:text-[var(--brand-strong)] transition-colors">
                      {isAllSelected
                        ? <CheckSquare className="w-4 h-4 text-[var(--brand-strong)]" />
                        : selectedIds.length > 0
                        ? <Square className="w-4 h-4 text-[var(--brand-strong)]" />
                        : <Square className="w-4 h-4" />}
                    </button>
                  </th>
                  {["Xodim", "Bo'lim", "Lavozim", "Terminal ID", "Asosiy maosh", "Holat", ""].map((h) => (
                    <th key={h} className="text-left px-5 py-[11px] text-[11.5px] font-semibold text-[var(--text-muted)] whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(isLoading || isPending) && [...Array(6)].map((_, i) => (
                  <tr key={i} className="border-b border-[var(--border)]">
                    {[...Array(8)].map((_, j) => (
                      <td key={j} className="px-5 py-4">
                        <div className="h-4 rounded bg-[var(--bg-hover)] animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))}

                {!isLoading && !isPending && employees.map((emp: any) => (
                  <EmpRow
                    key={emp.id}
                    emp={emp}
                    lunchLate={lunchLateMap.get(emp.id)}
                    onLeave={onLeaveMap.get(emp.id)}
                    onEdit={(e) => { setEditEmp(e); setModalOpen(true); }}
                    onDelete={(id) => void handleDeleteEmployee(id)}
                    onFire={(e) => { setFireEmp(e); setFireModalOpen(true); }}
                    onPhoto={handlePhotoClick}
                    uploadingId={uploadingEmpId}
                    router={router}
                    selected={selectedIds.includes(emp.id)}
                    onSelect={toggleSelect}
                  />
                ))}

                {!isLoading && !isPending && employees.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-5 py-12 text-center text-[var(--text-muted)] text-sm font-bold">
                      Xodimlar topilmadi
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div ref={sentinelRef} className="h-4" />
            {isFetchingNextPage && (
              <div className="flex justify-center py-4">
                <div className="w-6 h-6 border-2 border-[var(--brand)] border-t-transparent rounded-full animate-spin" />
              </div>
            )}
            {!hasNextPage && employees.length > 0 && !isLoading && (
              <p className="text-center text-xs text-[var(--text-muted)] font-bold py-3 border-t border-[var(--border)]">
                Barcha {total} ta xodim yuklandi ✓
              </p>
            )}
          </div>

          {employees.length > 0 && (
            <div className="px-5 py-3 border-t border-[var(--border)] bg-[var(--bg-card)]/50 text-xs font-bold text-[var(--text-muted)]">
              {employees.length} / {total} ta ko&apos;rsatilmoqda
            </div>
          )}
        </div>
      </div>

      <EmployeeModal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setEditEmp(null); }}
        employee={editEmp}
        departments={departments}
        positions={positions}
        targetHospitalId={targetHospitalId}
        currentUserRole={user?.role}
      />
      <FireModal 
        open={fireModalOpen} 
        onClose={() => { setFireModalOpen(false); setFireEmp(null); }} 
        employee={fireEmp} 
        targetHospitalId={targetHospitalId}
      />

      {/* ── Bulk Action Floating Bar ── */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 inset-x-4 z-50 max-w-xl mx-auto animate-in slide-in-from-bottom-5 duration-200">
          {showBulkDept && (
            <div className="mb-2 bg-[var(--bg-card)] rounded-2xl border border-[var(--border)] p-3.5 shadow-2xl space-y-2">
              <p className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">O&apos;tkaziladigan bo&apos;limni tanlang</p>
              <div className="flex gap-2">
                <select
                  className="input-field flex-1 text-sm font-medium"
                  value={bulkDeptId}
                  onChange={(e) => setBulkDeptId(e.target.value)}
                >
                  <option value="">Bo&apos;lim tanlang</option>
                  {(departments as any[]).map((d: any) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
                <button
                  onClick={() => bulkDeptId && bulkDeptMutation.mutate(bulkDeptId)}
                  disabled={!bulkDeptId || bulkDeptMutation.isPending}
                  className="btn-primary text-sm px-4 whitespace-nowrap font-bold"
                >
                  {bulkDeptMutation.isPending ? "..." : "Saqlash"}
                </button>
              </div>
            </div>
          )}
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--text-primary)] px-4 py-2.5 text-[var(--bg-card)] shadow-dialog">
            <span className="text-sm font-semibold tabular-nums">
              {selectedIds.length} ta xodim tanlandi
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => { setShowBulkDept(v => !v); setBulkDeptId(""); }}
                aria-expanded={showBulkDept}
                className="flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-xs font-semibold hover:bg-white/10 dark:hover:bg-black/10"
              >
                <Building2 className="h-4 w-4" aria-hidden />
                <span>Bo&apos;lim</span>
              </button>
              <button
                type="button"
                onClick={() => void handleBulkDelete()}
                disabled={bulkDeleteMutation.isPending}
                className="flex items-center gap-1.5 rounded-[10px] bg-[var(--danger)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden />
                {bulkDeleteMutation.isPending ? "..." : <span>O&apos;chirish</span>}
              </button>
              <button
                type="button"
                onClick={() => { setSelectedIds([]); setShowBulkDept(false); }}
                aria-label="Tanlovni bekor qilish"
                className="rounded-[10px] p-1.5 hover:bg-white/10 dark:hover:bg-black/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {showPhotoMenuMain && (
        <div className="fixed inset-0 z-50 flex items-end justify-center" onClick={() => { setShowPhotoMenuMain(false); setUploadingEmpId(null); }}>
          <div className="w-full max-w-lg bg-[var(--bg-card)] rounded-t-2xl border-t border-[var(--border)] p-4 pb-8 space-y-2 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="w-12 h-1.5 rounded-full bg-[var(--border)] mx-auto mb-3 opacity-60" />
            <button type="button"
              className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl hover:bg-[var(--bg-hover)] text-[var(--text-primary)] font-bold transition-colors"
              onClick={() => { setShowPhotoMenuMain(false); photoInputCameraRef.current?.click(); }}>
              <Camera className="w-5 h-5 text-[var(--brand-strong)]" />
              <span>Kameradan rasmga olish</span>
            </button>
            <button type="button"
              className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl hover:bg-[var(--bg-hover)] text-[var(--text-primary)] font-bold transition-colors"
              onClick={() => { setShowPhotoMenuMain(false); photoInputRef.current?.click(); }}>
              <ImageIcon className="w-5 h-5 text-[var(--brand-strong)]" />
              <span>Galereyadan tanlash</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
