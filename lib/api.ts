/* eslint-disable @typescript-eslint/no-explicit-any */
import axios from "axios";
import { getLocale } from "@/lib/i18n/store";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5001/api/v1";
export const API_ORIGIN = BASE_URL.replace(/\/api\/v1\/?$/, "");

// Backend server URL (static files: photos)
export const BACKEND_ORIGIN = BASE_URL.replace(/\/api\/v1\/?$/, "");

// Helper: convert relative photo path (/uploads/...) to full URL
export function photoUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  if (url.startsWith("http")) return url;
  return `${BACKEND_ORIGIN}${url}`;
}

/**
 * Ro'yxatlardagi kichik avatar uchun URL (128x128, ~3-6 KB).
 *
 * Backend `/uploads/thumb/<fayl>` ni birinchi so'rovda o'zi generatsiya qiladi,
 * keyin diskdan beradi. Migratsiya kerak emas.
 * To'liq o'lchamli rasm kerak bo'lsa (profil sahifasi) — `photoUrl` ishlatiladi.
 */
export function photoThumbUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  if (url.startsWith("http")) return url;
  if (!url.startsWith("/uploads/")) return `${BACKEND_ORIGIN}${url}`;
  const filename = url.slice("/uploads/".length);
  // Ichki papkadagi fayllar (masalan selfies/) thumbnail qilinmaydi
  if (filename.includes("/")) return `${BACKEND_ORIGIN}${url}`;
  return `${BACKEND_ORIGIN}/uploads/thumb/${filename}`;
}

export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  // Sessiya HttpOnly cookie'da; JavaScript tokenni o'qimaydi va yubormaydi.
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// Tanlangan til — backend xato matnlarini shu tilda qaytaradi
api.interceptors.request.use((cfg) => {
  cfg.headers.set("x-locale", getLocale());
  return cfg;
});

// Response interceptor — 401 → login
api.interceptors.response.use(
  (res) => res,
  (error) => {
    const reqUrl: string = error.config?.url ?? "";
    // Login/parol tiklash so'rovining 401'i — noto'g'ri parol: sahifani qayta
    // yuklamaymiz, aks holda xato xabari ko'rinmay qoladi
    const isAuthAttempt =
      /\/auth\/(login|totp|forgot-password|reset-password|register)/.test(reqUrl);
    const onLoginPage =
      typeof window !== "undefined" && window.location.pathname.startsWith("/login");
    if (
      error.response?.status === 401 &&
      typeof window !== "undefined" &&
      !isAuthAttempt &&
      !onLoginPage
    ) {
      localStorage.removeItem("user");
      localStorage.removeItem("auth-storage");
      // HttpOnly cookie'ni browser JavaScript o'chira olmaydi.
      // Serverdagi public logout endpoint uni xavfsiz tozalaydi.
      void fetch(`${BASE_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
        keepalive: true,
      });
      // SW keshi va push obunasi tozalangach (ko'pi bilan 3 s) login'ga
      void import("./session-cleanup")
        .then(({ clearDeviceSession }) => clearDeviceSession({ notifyServer: false }))
        .catch(() => undefined)
        .finally(() => {
          // Muassasa bloklangani uchun chiqarilgan bo'lsa, login sahifasi
          // sababini va bog'lanish ma'lumotini modal oynada ko'rsatadi.
          window.location.href =
            error.response?.data?.code === "HOSPITAL_BLOCKED" ? "/login?blocked=1" : "/login";
        });
    }
    return Promise.reject(error);
  }
);

// ─── Auth ───────────────────────────────────────
export const authApi = {
  login: (data: { username: string; password: string }) =>
    api.post("/auth/login", data).then((r) => r.data.data),
  /** SUPER_ADMIN 2-qadami: Authenticator kodi */
  verifyTotp: (data: { challengeToken: string; code: string }) =>
    api.post("/auth/totp", data).then((r) => r.data.data),
  migrateLegacySession: (token: string) =>
    api.post("/auth/browser-session", undefined, {
      headers: { Authorization: `Bearer ${token}` },
    }).then((r) => r.data.data),
  profile: () => api.get("/auth/profile").then((r) => r.data.data),
  // O'z hisobini tahrirlash (2026-12-08). Navbar rasmi (avatarUrl) — xodimning
  // turniket/yuz tanish rasmi (employee.photoUrl) dan alohida; u o'zgarmaydi.
  // Backend: feat/account-profile (PUT /auth/profile, POST|DELETE /auth/avatar); 404 bo'lsa UI "serverda yoqilmagan" deydi.
  updateProfile: (data: { fullName?: string; phone?: string }) =>
    api.put("/auth/profile", data).then((r) => r.data.data),
  uploadAvatar: (file: File) => {
    const form = new FormData();
    form.append("avatar", file);
    return api.post("/auth/avatar", form, { headers: { "Content-Type": "multipart/form-data" } }).then((r) => r.data.data);
  },
  removeAvatar: () => api.delete("/auth/avatar").then((r) => r.data.data),
  register: (data: {
    username: string;
    password: string;
    role?: string;
    hospitalId?: string;
    employeeId?: string;
  }) =>
    api.post("/auth/register", data).then((r) => r.data.data),
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.put("/auth/change-password", data).then((r) => r.data.data),
  logout: () => api.post("/auth/logout").then((r) => r.data.data),

  // ─── Email tasdiqlash ───
  updateEmail: (data: { email: string }) =>
    api.put("/auth/email", data).then((r) => r.data.data),
  resendEmailOtp: () =>
    api.post("/auth/email/resend-otp").then((r) => r.data.data),
  verifyEmailOtp: (data: { code: string }) =>
    api.post("/auth/email/verify-otp", data).then((r) => r.data.data),

  // ─── Parolni tiklash ───
  forgotPassword: (data: { username: string }) =>
    api.post("/auth/forgot-password", data).then((r) => r.data.data),
  resetPassword: (data: { token: string; newPassword: string }) =>
    api.post("/auth/reset-password", data).then((r) => r.data.data),
  verifyResetOtp: (data: { username: string; code: string; newPassword: string }) =>
    api.post("/auth/reset-password/otp", data).then((r) => r.data.data),
};

// ─── Dashboard ──────────────────────────────────
export const dashboardApi = {
  overview: (params?: { date?: string; targetHospitalId?: string }) =>
    api.get("/dashboard/overview", { params }).then((r) => r.data.data),
  trend: (params?: { days?: number; targetHospitalId?: string }) =>
    api.get("/dashboard/trend", { params }).then((r) => r.data.data),
  departments: (params?: { targetHospitalId?: string }) =>
    api.get("/dashboard/departments", { params }).then((r) => r.data.data),
  topLate: (params?: { limit?: number; targetHospitalId?: string }) =>
    api.get("/dashboard/top-late", { params }).then((r) => r.data.data),
  // ─── Analytics ───
  analyticsMonthly: (params?: { months?: number; targetHospitalId?: string }) =>
    api.get("/dashboard/analytics/monthly", { params }).then((r) => r.data.data),
  analyticsPerformance: (params?: { month?: number; year?: number; limit?: number; targetHospitalId?: string }) =>
    api.get("/dashboard/analytics/performance", { params }).then((r) => r.data.data),
  analyticsPayrollTrend: (params?: { months?: number; targetHospitalId?: string }) =>
    api.get("/dashboard/analytics/payroll-trend", { params }).then((r) => r.data.data),
  analyticsLeaves: (params?: { year?: number; targetHospitalId?: string }) =>
    api.get("/dashboard/analytics/leaves", { params }).then((r) => r.data.data),
  analyticsCheckinHeatmap: (params?: { days?: number; targetHospitalId?: string }) =>
    api.get("/dashboard/analytics/checkin-heatmap", { params }).then((r) => r.data.data),
};

// ─── Operativ markaz ──────────────────────────
export const operationalCenterApi = {
  overview: (params?: { targetHospitalId?: string }) =>
    api.get("/operational-center/overview", { params }).then((r) => r.data.data),
};

// ─── Bo'sh smena birjasi (Operativ markaz) ─────
type HospitalParams = { targetHospitalId?: string };
export type OpenShiftInput = {
  departmentId: string;
  date: string;
  /** Post rejali muassasada yuborilmaydi — smena rejadan olinadi */
  shiftId?: string;
  absentEmployeeId?: string;
};
export const openShiftsApi = {
  list: (params?: HospitalParams) =>
    api.get("/open-shifts", { params }).then((r) => r.data.data),
  preview: (data: OpenShiftInput, params?: HospitalParams) =>
    api.post("/open-shifts/preview", data, { params }).then((r) => r.data.data),
  create: (data: OpenShiftInput & { employeeIds: string[]; note?: string }, params?: HospitalParams) =>
    api.post("/open-shifts", data, { params }).then((r) => r.data.data),
  review: (id: string, decision: "APPROVED" | "REJECTED", params?: HospitalParams) =>
    api.patch(`/open-shifts/${id}/review`, { decision }, { params }).then((r) => r.data.data),
  cancel: (id: string, params?: HospitalParams) =>
    api.patch(`/open-shifts/${id}/cancel`, undefined, { params }).then((r) => r.data.data),
  my: () => api.get("/open-shifts/my").then((r) => r.data.data),
  claim: (id: string) => api.post(`/open-shifts/${id}/claim`).then((r) => r.data.data),
  decline: (id: string) => api.post(`/open-shifts/${id}/decline`).then((r) => r.data.data),
};

// ─── Departments ────────────────────────────────
export const departmentsApi = {
  list: (params?: { targetHospitalId?: string }) =>
    api.get("/departments", { params }).then((r) => r.data.data),
  create: (data: any, params?: { targetHospitalId?: string }) =>
    api.post("/departments", data, { params }).then((r) => r.data.data),
  update: (id: string, data: any) =>
    api.put(`/departments/${id}`, data).then((r) => r.data.data),
  delete: (id: string) =>
    api.delete(`/departments/${id}`).then((r) => r.data.data),
};

// ─── Positions ──────────────────────────────────
export const positionsApi = {
  list: (params?: { targetHospitalId?: string }) =>
    api.get("/positions", { params }).then((r) => r.data.data),
  create: (data: any, params?: { targetHospitalId?: string }) =>
    api.post("/positions", data, { params }).then((r) => r.data.data),
  update: (id: string, data: any) =>
    api.put(`/positions/${id}`, data).then((r) => r.data.data),
  delete: (id: string) =>
    api.delete(`/positions/${id}`).then((r) => r.data.data),
};

// ─── Shifts ─────────────────────────────────────
export const shiftsApi = {
  list: (params?: { targetHospitalId?: string }) =>
    api.get("/shifts", { params }).then((r) => r.data.data),
  create: (data: any, params?: { targetHospitalId?: string }) =>
    api.post("/shifts", data, { params }).then((r) => r.data.data),
  /** Vaqt oralig'i bo'yicha smenni topadi yoki yaratadi (idempotent) */
  resolve: (data: any, params?: { targetHospitalId?: string }) =>
    api.post("/shifts/resolve", data, { params }).then((r) => r.data.data),
  update: (id: string, data: any, params?: { targetHospitalId?: string }) =>
    api.put(`/shifts/${id}`, data, { params }).then((r) => r.data.data),
  delete: (id: string, params?: { targetHospitalId?: string }) =>
    api.delete(`/shifts/${id}`, { params }).then((r) => r.data.data),
  seed: (params?: { targetHospitalId?: string }) =>
    api.post("/shifts/seed", {}, { params }).then((r) => r.data.data),
};

// ─── Employees ──────────────────────────────────
export const employeesApi = {
  list: (params?: any) =>
    api.get("/employees", { params }).then((r) => r.data),
  get: (id: string, params?: { targetHospitalId?: string }) =>
    api.get(`/employees/${id}`, { params }).then((r) => r.data.data),
  create: (data: any, params?: { targetHospitalId?: string }) =>
    api.post("/employees", data, { params }).then((r) => r.data.data),
  update: (id: string, data: any, params?: { targetHospitalId?: string }) =>
    api.put(`/employees/${id}`, data, { params }).then((r) => r.data.data),
  fire: (id: string, data?: { fireReason?: string; fireNote?: string; firedAt?: string }, params?: { targetHospitalId?: string }) =>
    api.put(`/employees/${id}/fire`, data ?? {}, { params }).then((r) => r.data.data),
  delete: (id: string, params?: { targetHospitalId?: string }) =>
    api.delete(`/employees/${id}`, { params }).then((r) => r.data.data),
  validatePhoto: (id: string, file: File, params?: { targetHospitalId?: string }) => {
    const form = new FormData();
    form.append("photo", file);
    return api.post(`/employees/${id}/photo/validate`, form, { headers: { "Content-Type": "multipart/form-data" }, params, timeout: 60_000 }).then(r => r.data.data as { valid: boolean });
  },
  uploadPhoto: (id: string, file: File, params?: { targetHospitalId?: string }) => {
    const form = new FormData();
    form.append("photo", file);
    return api.post(`/employees/${id}/photo`, form, {
      headers: { "Content-Type": "multipart/form-data" },
      params,
      // Terminal sinxronizatsiyasi fonda ketadi, lekin rasm fayli katta
      // bo'lishi mumkin — yuklash uchun kengroq muddat
      timeout: 60_000,
    }).then((r) => r.data.data);
  },
  exportExcel: (params?: { targetHospitalId?: string }) =>
    api.get("/employees/export/excel", { params, responseType: "blob" }),
  exportEnrollPic: (params?: { targetHospitalId?: string }) =>
    api.get("/employees/export/enroll-pic", { params, responseType: "blob" }),
  fixEmployeeNumbers: (params?: { targetHospitalId?: string }) =>
    api.post("/employees/fix-employee-numbers", {}, { params }).then((r) => r.data),
  csvTemplate: () =>
    api.get("/employees/export/csv-template", { responseType: "blob" }),
  importCsv: (file: File, params?: { targetHospitalId?: string }) => {
    const form = new FormData();
    form.append("file", file);
    return api.post("/employees/import/csv", form, {
      headers: { "Content-Type": "multipart/form-data" },
      params,
    }).then((r) => r.data.data);
  },
  bulkDelete: (ids: string[], params?: { targetHospitalId?: string }) =>
    api.post("/employees/bulk-delete", { ids }, { params }).then((r) => r.data),
  bulkMoveDepartment: (ids: string[], departmentId: string, params?: { targetHospitalId?: string }) =>
    api.put("/employees/bulk-department", { ids, departmentId }, { params }).then((r) => r.data),
  archive: (params?: { search?: string; page?: number; limit?: number; targetHospitalId?: string }) =>
    api.get("/employees/archive", { params }).then((r) => r.data),
  getArchived: (id: string) =>
    api.get(`/employees/archive/${id}`).then((r) => r.data.data ?? r.data),
  lookup: (params: { fullName: string; birthDate?: string; targetHospitalId?: string }) =>
    api.get("/employees/lookup", { params }).then((r) => r.data.data ?? r.data),
};

// ─── Schedules ──────────────────────────────────
export const schedulesApi = {
  my: (params?: { month?: number; year?: number }) =>
    api.get("/schedules/my", { params }).then((r) => r.data.data ?? r.data),
  daily: (params?: { date?: string; targetHospitalId?: string }) =>
    api.get("/schedules/daily", { params }).then((r) => r.data.data),
  monthly: (params?: { month?: number; year?: number; targetHospitalId?: string }) =>
    api.get("/schedules/monthly", { params }).then((r) => r.data.data),
  
  // YANGI QO'SHILADIGAN API'LAR:
  statisticsSummary: (params?: { month?: number; year?: number; targetHospitalId?: string }) =>
    api.get("/schedules/statistics/summary", { params }).then((r) => r.data.data ?? r.data),
  monthlyPaginated: (params?: {
    month?: number;
    year?: number;
    page?: number;
    limit?: number;
    targetHospitalId?: string;
    departmentId?: string;
    search?: string;
    scheduleFilter?: "all" | "with" | "without";
  }) =>
    api.get("/schedules/monthly-paginated", { params }).then((r) => ({
      data: r.data.data ?? [],
      meta: r.data.meta,
    })),

  employee: (id: string, params?: { month?: number; year?: number }) =>
    api.get(`/schedules/employee/${id}`, { params }).then((r) => r.data.data),
  generate: (data: any) => api.post("/schedules/generate", data).then((r) => r.data.data),
  bulkGenerate: (data: any) => api.post("/schedules/bulk-generate", data).then((r) => r.data.data),
  bulkManual: (data: any) => api.post("/schedules/manual", data).then((r) => r.data.data),
  update: (id: string, data: any) => api.put(`/schedules/${id}`, data).then((r) => r.data.data),
  rollover: (data: { fromMonth: number; fromYear: number; toMonth: number; toYear: number }, params?: { targetHospitalId?: string }) =>
    api.post("/schedules/rollover", data, { params }).then((r) => r.data),
  importXlsx: (formData: FormData, params?: { targetHospitalId?: string }) =>
    api.post("/schedules/import-xlsx", formData, {
      headers: { "Content-Type": "multipart/form-data" },
      params,
      timeout: 300000,
    }).then((r) => r.data.data ?? r.data),
};

// ─── Post-based schedule planning (hospital opt-in) ───────
export const schedulePlanningApi = {
  config: (params?: { targetHospitalId?: string }) =>
    api.get("/schedule-planning/config", { params }).then((r) => r.data.data),
  posts: (params?: { targetHospitalId?: string; departmentId?: string; includeArchived?: boolean }) =>
    api.get("/schedule-planning/posts", { params }).then((r) => r.data.data),
  createPost: (
    data: {
      name: string;
      code: string;
      departmentId: string;
      coverageMode?: "CONTINUOUS_24_7" | "DAILY" | "WEEKDAYS" | "CUSTOM_WEEKLY";
      dailyCoverageMinutes?: number;
      coverageMinutesByWeekday?: number[];
    },
    params?: { targetHospitalId?: string },
  ) => api.post("/schedule-planning/posts", data, { params }).then((r) => r.data.data),
  updatePost: (
    id: string,
    data: {
      name?: string;
      code?: string;
      coverageMode?: "CONTINUOUS_24_7" | "DAILY" | "WEEKDAYS" | "CUSTOM_WEEKLY";
      dailyCoverageMinutes?: number;
      coverageMinutesByWeekday?: number[];
    },
    params?: { targetHospitalId?: string },
  ) => api.patch(`/schedule-planning/posts/${id}`, data, { params }).then((r) => r.data.data),
  setPostStatus: (id: string, isActive: boolean, params?: { targetHospitalId?: string }) =>
    api.patch(`/schedule-planning/posts/${id}/status`, { isActive }, { params }).then((r) => r.data.data),
  deletePost: (id: string, params?: { targetHospitalId?: string }) =>
    api.delete(`/schedule-planning/posts/${id}`, { params }).then((r) => r.data.data),
  plans: (params: { targetHospitalId?: string; year: number; month: number; postId?: string }) =>
    api.get("/schedule-planning/plans", { params }).then((r) => r.data.data),
  plan: (id: string, params?: { targetHospitalId?: string }) =>
    api.get(`/schedule-planning/plans/${id}`, { params }).then((r) => r.data.data),
  createPlan: (
    data: { postId: string; year: number; month: number },
    params?: { targetHospitalId?: string },
  ) => api.post("/schedule-planning/plans", data, { params }).then((r) => r.data.data),
  saveEntries: (
    id: string,
    entries: any[],
    params?: { targetHospitalId?: string },
    expectedUpdatedAt?: string,
  ) =>
    api
      .put(`/schedule-planning/plans/${id}/entries`, { entries, expectedUpdatedAt }, { params })
      .then((r) => r.data.data),
  submitPlan: (id: string, params?: { targetHospitalId?: string }) =>
    api.post(`/schedule-planning/plans/${id}/submit`, {}, { params }).then((r) => r.data.data),
  approvePlan: (id: string, params?: { targetHospitalId?: string }) =>
    api.post(`/schedule-planning/plans/${id}/approve`, {}, { params }).then((r) => r.data.data),
  rejectPlan: (id: string, reason: string, params?: { targetHospitalId?: string }) =>
    api.post(`/schedule-planning/plans/${id}/reject`, { reason }, { params }).then((r) => r.data.data),
  reopenPlan: (id: string, reason: string, params?: { targetHospitalId?: string }) =>
    api.post(`/schedule-planning/plans/${id}/reopen`, { reason }, { params }).then((r) => r.data.data),
  exportPlan: (id: string, params?: { targetHospitalId?: string }) =>
    api.get(`/schedule-planning/plans/${id}/export`, { params, responseType: "blob" }),
  createChange: (data: any, params?: { targetHospitalId?: string }) =>
    api.post("/schedule-planning/changes", data, { params }).then((r) => r.data.data),
  myChanges: () =>
    api.get("/schedule-planning/changes/my").then((r) => r.data.data),
  myChangeOptions: (entryId: string) =>
    api.get(`/schedule-planning/changes/options/${entryId}`).then((r) => r.data.data),
  acceptChange: (id: string, params?: { targetHospitalId?: string }) =>
    api.patch(`/schedule-planning/changes/${id}/accept`, {}, { params }).then((r) => r.data.data),
  approveChange: (id: string, params?: { targetHospitalId?: string }) =>
    api.patch(`/schedule-planning/changes/${id}/approve`, {}, { params }).then((r) => r.data.data),
  rejectChange: (id: string, reason: string, params?: { targetHospitalId?: string }) =>
    api.patch(`/schedule-planning/changes/${id}/reject`, { reason }, { params }).then((r) => r.data.data),
};

// ─── Attendance ─────────────────────────────────
export const attendanceApi = {
  daily: (params?: { date?: string; departmentId?: string; targetHospitalId?: string }) =>
    api.get("/attendance/daily", { params }).then((r) => r.data.data),
  employee: (id: string, params?: any) =>
    api.get(`/attendance/employee/${id}`, { params }).then((r) => r.data.data),
  weeklyStats: (employeeId: string, params?: any) =>
    api.get(`/attendance/weekly-stats/${employeeId}`, { params }).then((r) => r.data.data),
  manualCheckin: (data: { employeeId: string; checkInTime: string; workDate: string }) =>
    api.post("/attendance/manual-checkin", data).then((r) => r.data.data),
  my: (params?: { month?: number; year?: number }) =>
    api.get("/attendance/my", { params }).then((r) => r.data.data ?? r.data),
  /** Xodimning hozirgi holati (server qaror qiladi: kelish / ketish / yakunlangan) */
  selfToday: () =>
    api.get("/attendance/self/today").then((r) => (r.data.data ?? r.data) as SelfToday),
  selfCheckIn: (opts: {
    gpsLat?: number;
    gpsLng?: number;
    gpsAccuracy?: number;
    selfie?: File | null;
    /** Ekrandagi amal — server boshqacha hisoblasa 409 qaytaradi */
    expectedAction?: "CHECK_IN" | "CHECK_OUT";
    /** Fayl serverga to'liq yetib borganda (javobdan oldin) chaqiriladi */
    onUploaded?: () => void;
  }) => {
    const form = new FormData();
    if (opts.gpsLat      != null) form.append("gpsLat",      String(opts.gpsLat));
    if (opts.gpsLng      != null) form.append("gpsLng",      String(opts.gpsLng));
    if (opts.gpsAccuracy != null) form.append("gpsAccuracy", String(opts.gpsAccuracy));
    if (opts.selfie)               form.append("selfie",      opts.selfie);
    if (opts.expectedAction)       form.append("expectedAction", opts.expectedAction);
    let uploaded = false;
    return api.post("/attendance/self-checkin", form, {
      headers: { "Content-Type": "multipart/form-data" },
      // Yuz tekshiruvi serverda bir necha soniya olishi mumkin
      timeout: 45_000,
      onUploadProgress: (e) => {
        if (!uploaded && e.total && e.loaded >= e.total) {
          uploaded = true;
          opts.onUploaded?.();
        }
      },
    }).then((r) => r.data.data ?? r.data);
  },
  resetEmployeeGps: (employeeId: string, targetHospitalId?: string) =>
    api.post(
      `/attendance/reset-employee-gps/${employeeId}`,
      undefined,
      { params: targetHospitalId ? { targetHospitalId } : undefined },
    ).then((r) => r.data.data),
};

// ─── Location ─────────────────────────────────
export const locationApi = {
  trackingSession: () =>
    api.get("/location/tracking-session").then((r) => r.data.data as {
      active: boolean;
      checkIn: string | null;
      expectedCheckOut: string | null;
      reason: "EMPLOYEE_NOT_FOUND" | "SHIFT_ENDED" | "NOT_CHECKED_IN" | null;
      heartbeatMs: number;
    }),
  sendLive: (opts: { latitude: number; longitude: number; accuracy: number; battery?: number }) =>
    api.post("/location/live", opts).then((r) => r.data.data as {
      ok: boolean;
      stopTracking?: boolean;
      reason?: string;
    }),
};

// ─── Payroll ────────────────────────────────────
export const payrollApi = {
  list: (params?: { month?: number; year?: number; departmentId?: string; targetHospitalId?: string }) =>
    api.get("/payroll", { params }).then((r) => r.data.data),
  employee: (id: string, params?: any) =>
    api.get(`/payroll/${id}`, { params }).then((r) => r.data.data),
  preview: (employeeId: string, params?: any) =>
    api.get(`/payroll/preview/${employeeId}`, { params }).then((r) => r.data.data),
  generate: (data: any, params?: { targetHospitalId?: string }) =>
    api.post("/payroll/generate", data, { params }).then((r) => r.data.data),
  save: (employeeId: string, data: any) =>
    api.post(`/payroll/save/${employeeId}`, data).then((r) => r.data.data),
  approve: (id: string) => api.put(`/payroll/approve/${id}`).then((r) => r.data.data),
  markPaid: (id: string) => api.put(`/payroll/pay/${id}`).then((r) => r.data.data),
  exportExcel: (params?: any) =>
    api.get("/payroll/export/excel", { params, responseType: "blob" }),
  downloadPayslip: (employeeId: string, params?: { month?: number; year?: number }) =>
    api.get(`/payroll/payslip/${employeeId}`, { params, responseType: "blob" }),
  // EMPLOYEE endpoints
  myList: (params?: { month?: number; year?: number }) =>
    api.get("/payroll/my", { params }).then((r) => r.data.data ?? r.data),
  downloadMyPayslip: (params?: { month?: number; year?: number }) =>
    api.get("/payroll/my/payslip", { params, responseType: "blob" }),
};

export const compensationApi = {
  adjustments: (params?: any) =>
    api.get("/compensation/adjustments", { params }).then((r) => r.data.data ?? r.data),
  createAdjustment: (data: any, params?: any) =>
    api.post("/compensation/adjustments", data, { params }).then((r) => r.data.data ?? r.data),
  decideAdjustment: (id: string, data: any, params?: any) =>
    api.patch(`/compensation/adjustments/${id}/decision`, data, { params }).then((r) => r.data.data ?? r.data),
  myAdjustments: (params?: any) =>
    api.get("/compensation/my/adjustments", { params }).then((r) => r.data.data ?? r.data),
  submitExplanation: (id: string, explanation: string) =>
    api.patch(`/compensation/my/adjustments/${id}/explanation`, { explanation }).then((r) => r.data.data ?? r.data),
  acknowledgeAdjustment: (id: string) =>
    api.patch(`/compensation/my/adjustments/${id}/acknowledge`).then((r) => r.data.data ?? r.data),
  advances: (params?: any) =>
    api.get("/compensation/advances", { params }).then((r) => r.data.data ?? r.data),
  createAdvance: (data: any, params?: any) =>
    api.post("/compensation/advances", data, { params }).then((r) => r.data.data ?? r.data),
  decideAdvance: (id: string, data: any, params?: any) =>
    api.patch(`/compensation/advances/${id}/decision`, data, { params }).then((r) => r.data.data ?? r.data),
  markAdvancePaid: (id: string, data: any, params?: any) =>
    api.patch(`/compensation/advances/${id}/paid`, data, { params }).then((r) => r.data.data ?? r.data),
  myAdvances: (params?: any) =>
    api.get("/compensation/my/advances", { params }).then((r) => r.data.data ?? r.data),
  requestMyAdvance: (data: any) =>
    api.post("/compensation/my/advances", data).then((r) => r.data.data ?? r.data),
};

export interface PersonDelivery {
  id: string; terminalId: string; terminalName: string; employeeId: string; employeeNo: string; fullName: string;
  action: string; state: string; revision: number; deliveredRevision: number; attempts: number;
  lastError: string | null; confirmedAt: string | null; updatedAt: string;
}
export type PersonDeliveryFilter = "ALL" | "DELIVERED" | "ERROR" | "WAITING" | "NO_PHOTO";
export interface TerminalDeliveryEmployee {
  id: string; fullName: string; employeeNo: string | null; photoUrl: string | null;
  department: string | null; position: string | null;
  deliveries: (Pick<PersonDelivery,"id"|"employeeNo"|"terminalName"|"action"|"state"|"lastError"|"revision"|"deliveredRevision"> & {photoUrl:string|null})[];
}
export interface PersonDeliveryPeople {
  employees: TerminalDeliveryEmployee[]; counts: Record<PersonDeliveryFilter,number>; total:number; page:number; pageSize:number;
}
export type TerminalInfo = { ok: boolean; online: string; error?: string; latencyMs?: number; model?: string | null; serialNumber?: string | null; firmwareVersion?: string | null; deviceTime?: string | null; driftSec?: number | null; persons?: number | null };
export type TerminalIssue = { employeeNo: string; name: string; employeeId: string | null };
export type TerminalCompare = { onTerminal: number; expected: number; rights: TerminalIssue[]; missing: TerminalIssue[]; missingNoPhoto: TerminalIssue[]; noface: TerminalIssue[]; extra: TerminalIssue[]; checkedAt: string };
export type TerminalRepairKind = "rights" | "missing" | "noface" | "extra";
export type TerminalLog = { id: string; action: string; ok: boolean; message: string | null; userId: string | null; createdAt: string };

export const hikvisionApi = {
  personDeliveryPeople: (hospitalId:string, employeeId?:string, filter:PersonDeliveryFilter="ALL", page=1, summary=false) =>
    api.get(`/hikvision/person-delivery-people/${hospitalId}`, {params:{employeeId,filter,page,summary}}).then(r=>r.data.data as PersonDeliveryPeople),
  personDeliveries: (hospitalId: string, employeeId?: string, page = 1, summary = false) =>
    api.get(`/hikvision/person-deliveries/${hospitalId}`, { params: { employeeId, page, summary } })
      .then(r => r.data.data as { items: PersonDelivery[]; total: number; withoutPhoto: number; page: number; pageSize: number; counts: Record<string, number> }),
  retryPersonDelivery: (hospitalId: string, id: string) =>
    api.post(`/hikvision/person-deliveries/${hospitalId}/${id}/retry`).then(r => r.data.data),
  // Terminal CRUD
  getTerminals: (hospitalId: string) =>
    api.get(`/hikvision/terminals?hospitalId=${hospitalId}`),
  addTerminal: (data: { hospitalId: string; name: string; devIndex: string; password?: string }) =>
    api.post(`/hikvision/terminals`, data),
  deleteTerminal: (id: string, hospitalId: string) =>
    api.delete(`/hikvision/terminals/${id}?hospitalId=${hospitalId}`),
  toggleTerminal: (id: string, isActive: boolean, hospitalId: string) =>
    api.patch(`/hikvision/terminals/${id}`, { isActive, hospitalId }),
  getTerminalsWithStatus: (hospitalId: string) =>
    api.get(`/hikvision/terminals?hospitalId=${hospitalId}`),
  
  // Terminal boshqaruvi (backend: /hikvision/terminals/:id/…, SUPER_ADMIN va ASSISTANT_ADMIN)
  terminalInfo: (id: string, hospitalId: string) =>
    api.get(`/hikvision/terminals/${id}/info`, { params: { hospitalId }, timeout: 45_000 }).then((r) => r.data.data as TerminalInfo),
  terminalSyncTime: (id: string, hospitalId: string) =>
    api.post(`/hikvision/terminals/${id}/time`, { hospitalId }).then((r) => r.data.data as { ok: boolean; driftSec: number | null }),
  terminalCompare: (id: string, hospitalId: string) =>
    api.get(`/hikvision/terminals/${id}/compare`, { params: { hospitalId }, timeout: 120_000 }).then((r) => r.data.data as TerminalCompare),
  terminalRepair: (id: string, hospitalId: string, kind: TerminalRepairKind) =>
    api.post(`/hikvision/terminals/${id}/repair`, { hospitalId, kind }, { timeout: 120_000 }).then((r) => r.data.data as { kind: string; total: number; queued: number; removed: number; failed: { employeeNo: string; reason: string }[] }),
  terminalBackfill: (id: string, hospitalId: string, range?: { from?: string; to?: string }) =>
    api.post(`/hikvision/terminals/${id}/backfill`, { hospitalId, ...range }, { timeout: 180_000 }).then((r) => r.data.data as { found: number; imported: number; duplicate: number; skipped: number; from: string; to: string }),
  terminalLogs: (id: string, hospitalId: string, limit = 20) =>
    api.get(`/hikvision/terminals/${id}/logs`, { params: { hospitalId, limit } }).then((r) => r.data.data as TerminalLog[]),
  // Qayta yoqish — faqat SUPER_ADMIN (backend: POST /hikvision/devices/:devIndex/reboot)
  rebootTerminal: (devIndex: string) => api.post(`/hikvision/devices/${encodeURIComponent(devIndex)}/reboot`).then((r) => r.data),
  // Sync — fon vazifasi: POST darhol qaytadi, holat GET bilan kuzatiladi
  syncHospital: (hospitalId: string) =>
    api.post(`/hikvision/sync/${hospitalId}`).then((r) => r.data.data as TerminalSyncJob),
  syncStatus: (hospitalId: string) =>
    api
      .get(`/hikvision/sync/${hospitalId}`)
      .then((r) => (r.data.data ?? null) as TerminalSyncJob | null),
};

export interface TerminalSyncJob {
  id: string;
  hospitalId: string;
  queuePhase?: "WAITING" | "ACTIVE" | "DONE" | "FAILED";
  attempt?: number;
  state: "RUNNING" | "DONE" | "FAILED";
  /** Rasmli faol xodimlar */
  total: number;
  withoutPhoto: number;
  /** xodim × terminal; done — bajarilgani */
  units: number;
  done: number;
  created: number;
  skipped: number;
  failed: number;
  errors: { employeeNo: string; name: string; reason: string }[];
  errorsTruncated: number;
  perTerminal: { terminalId: string; terminalName: string; created: number; skipped: number; failed: number; aborted: boolean }[];
  startedAt: string;
  finishedAt: string | null;
  message: string | null;
}

// ─── Reports ────────────────────────────────────
export const reportsApi = {
  attendanceExcel: (params: { month: number; year: number; departmentId?: string; targetHospitalId?: string }) =>
    api.get("/reports/attendance/excel", { params, responseType: "blob" }),
  payrollExcel: (params: { month: number; year: number; departmentId?: string; targetHospitalId?: string }) =>
    api.get("/reports/payroll/excel", { params, responseType: "blob" }),
  weeklyExcel: (params: { weekStart: string; departmentId?: string; targetHospitalId?: string }) =>
    api.get("/reports/attendance/weekly", { params, responseType: "blob" }),
  // T-13 tabel (1C:ZUP uchun moslashtirilgan) — StaffPulse rejasi (2026-09-20)
  t13Excel: (params: { month: number; year: number; departmentId?: string; targetHospitalId?: string }) =>
    api.get("/reports/t13/excel", { params, responseType: "blob" }),
};

// ─── Hospitals (SUPER_ADMIN) ─────────────────────
export const hospitalsApi = {
  list: () => api.get("/hospitals").then((r) => r.data.data),
  get: (id: string) => api.get(`/hospitals/${id}`).then((r) => r.data.data),
  create: (data: any) => api.post("/hospitals", data).then((r) => r.data.data),
  update: (id: string, data: any) => api.put(`/hospitals/${id}`, data).then((r) => r.data.data),
  setSchedulePlanningMode: (id: string, mode: "STANDARD" | "POST_COVERAGE") =>
    api.patch(`/hospitals/${id}/schedule-planning-mode`, { mode }).then((r) => r.data.data),
  delete: (id: string) => api.delete(`/hospitals/${id}`).then((r) => r.data.data),
  createDirector: (hospitalId: string, data: any) =>
    api.post(`/hospitals/${hospitalId}/directors`, data).then((r) => r.data.data),
  updateDirector: (hospitalId: string, data: any) =>
    api.patch(`/hospitals/${hospitalId}/directors`, data).then((r) => r.data.data),
  block: (id: string) => api.patch(`/hospitals/${id}/block`).then((r) => r.data.data),
  unblock: (id: string) => api.patch(`/hospitals/${id}/unblock`).then((r) => r.data.data),
  updateGpsRadius: (id: string, radius: number) =>
    api.patch(`/hospitals/${id}/gps-radius`, { radius }).then((r) => r.data.data),
  resetGps: (id: string) =>
    api.patch(`/hospitals/${id}/gps-reset`).then((r) => r.data.data),
  /** DIRECTOR/ADMIN: o'z muassasasining geofence markazi */
  getMyGps: () =>
    api.get(`/hospitals/me/gps`).then((r) => r.data.data as HospitalGps),
  setMyGps: (data: { lat: number; lng: number; accuracy?: number; radius?: number }) =>
    api.put(`/hospitals/me/gps`, data).then((r) => r.data.data as HospitalGps),
  /** SUPER/ASSISTANT admin — tanlangan muassasaning asosiy binosi */
  getGps: (id: string) =>
    api.get(`/hospitals/${id}/gps`).then((r) => r.data.data as HospitalGps),
  setGps: (id: string, data: { lat: number; lng: number; accuracy?: number; radius?: number }) =>
    api.put(`/hospitals/${id}/gps`, data).then((r) => r.data.data as HospitalGps),
  resetTelegramSubs: (id: string) => api.delete(`/hospitals/${id}/telegram-subs`).then((r) => r.data),
  listAssistants: (id: string) =>
    api.get(`/hospitals/${id}/assistants`).then((r) => r.data.data),
  assignAssistant: (id: string, userId: string) =>
    api.post(`/hospitals/${id}/assistants`, { userId }).then((r) => r.data.data),
  unassignAssistant: (id: string, userId: string) =>
    api.delete(`/hospitals/${id}/assistants/${userId}`).then((r) => r.data),
  // Tenant self-service branding (DIRECTOR/ADMIN — o'z shifoxonasi, hospitalId JWT'dan)
  updateOwnInfo: (name: string) =>
    api.patch(`/hospitals/me`, { name }).then((r) => r.data.data),
  updateOwnLogo: (file: File) => {
    const form = new FormData();
    form.append("logo", file);
    return api.post(`/hospitals/me/logo`, form, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 60_000,
    }).then((r) => r.data.data);
  },
  // shortcut: backendda hali yo'q (DIZAYN-REJA 4-bosqich) — DELETE /hospitals/me/logo qo'shilguncha 404 qaytaradi
  removeOwnLogo: () => api.delete(`/hospitals/me/logo`).then((r) => r.data.data),
  // shortcut: SUPER/ASSISTANT admin uchun tanlangan muassasa logotipi — backendda hali yo'q (DIZAYN-REJA 4-bosqich), 404 qaytaradi
  updateLogo: (id: string, file: File) => {
    const form = new FormData();
    form.append("logo", file);
    return api.post(`/hospitals/${id}/logo`, form, { headers: { "Content-Type": "multipart/form-data" }, timeout: 60_000 }).then((r) => r.data.data);
  },
  removeLogo: (id: string) => api.delete(`/hospitals/${id}/logo`).then((r) => r.data.data),
};

// ─── Users (Super Admin panel — /panel/users) ────
export const usersApi = {
  list: (params?: {
    search?: string;
    role?: string;
    status?: string;
    emailVerified?: string;
    page?: number;
    limit?: number;
    targetHospitalId?: string;
  }) => api.get("/users", { params }).then((r) => r.data),
  updateStatus: (id: string, status: string, params?: { targetHospitalId?: string }) =>
    api.patch(`/users/${id}/status`, { status }, { params }).then((r) => r.data),
  updateRole: (id: string, role: string, params?: { targetHospitalId?: string }) =>
    api.patch(`/users/${id}/role`, { role }, { params }).then((r) => r.data),
  // Granular ruxsatlar (FAZA 5, 7-bosqich)
  getPermissions: (id: string, params?: { targetHospitalId?: string }) =>
    api.get(`/users/${id}/permissions`, { params }).then((r) => r.data),
  setPermission: (
    id: string,
    permission: string,
    granted: boolean | null,
    params?: { targetHospitalId?: string },
  ) =>
    api
      .patch(`/users/${id}/permissions`, { permission, granted }, { params })
      .then((r) => r.data),
};

// ─── Telegram ───────────────────────────────────
// Trial leads (faqat Super Admin paneli)
export const trialLeadsApi = {
  list: (params?: {
    search?: string;
    source?: string;
    status?: string;
    page?: number;
    limit?: number;
  }) => api.get("/trial-leads", { params }).then((r) => r.data),
  stats: () => api.get("/trial-leads/stats").then((r) => r.data.data),
  updateStatus: (id: string, status: string, note?: string) =>
    api.patch(`/trial-leads/${id}/status`, { status, note }).then((r) => r.data.data),
  openContract: (id: string) => openPdf(`/trial-leads/${id}/contract`, "sinov-shartnomasi.pdf"),
  sendContract: (id: string) => api.post(`/trial-leads/${id}/contract/send`).then((r) => r.data.data),
};

/** PDF'ni sessiya cookie bilan olib, yangi oynada ochadi (backend boshqa domenda) */
export async function openPdf(url: string, filename: string) {
  // Oynani darhol ochamiz — aks holda brauzer popup'ni bloklaydi
  const win = window.open("", "_blank");
  try {
    const res = await api.get(url, { responseType: "blob", timeout: 30000 });
    const blobUrl = URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
    if (win) win.location.href = blobUrl;
    else {
      const a = Object.assign(document.createElement("a"), { href: blobUrl, download: filename });
      a.click();
    }
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  } catch (e) {
    win?.close();
    throw e;
  }
}

export type BillingInvoiceStatus = "DRAFT" | "SENT" | "PAID" | "CANCELLED";

export type BillingInvoice = {
  id: string;
  number: string;
  hospitalId: string;
  hospital: { id: string; name: string; code: string };
  startPeriod: string;
  months: number;
  employeeCount: number;
  unitPrice: string;
  amount: string;
  description: string;
  note: string | null;
  status: BillingInvoiceStatus;
  dueDate: string;
  sentAt: string | null;
  paidAt: string | null;
  createdAt: string;
};

export type TelegramInvoice = {
  id: string;
  hospital: { id: string; name: string; code: string };
  type: string;
  months: number;
  startPeriod: string;
  amount: string;
  employeeCount: number;
  status: "OPEN" | "PAID" | "EXPIRED";
  expiresAt: string;
  paidAt: string | null;
  createdAt: string;
};

export type BillingHospital = {
  id: string;
  name: string;
  code: string;
  employeeCount: number;
  telegramRecipients: number;
  customMonthlyPrice: number | null;
  suggestedMonthly: number | null;
  negotiated: boolean;
  currentPeriodPrice: number | null;
};

export type CreateBillingInvoicePayload = {
  hospitalId: string;
  months: number;
  startPeriod?: string;
  unitPrice?: number;
  dueDate?: string;
  description?: string;
  note?: string;
};

export const billingInvoicesApi = {
  list: (params?: { status?: string; search?: string }) =>
    api.get("/billing-invoices", { params }).then((r) => r.data.data as BillingInvoice[]),
  telegram: () => api.get("/billing-invoices/telegram").then((r) => r.data.data as TelegramInvoice[]),
  hospitals: () => api.get("/billing-invoices/hospitals").then((r) => r.data.data as BillingHospital[]),
  setHospitalPrice: (hospitalId: string, customMonthlyPrice: number | null) =>
    api.patch(`/billing-invoices/hospitals/${hospitalId}/price`, { customMonthlyPrice }).then((r) => r.data.data),
  create: (data: CreateBillingInvoicePayload) =>
    api.post("/billing-invoices", data).then((r) => r.data.data as BillingInvoice),
  openPdf: (inv: Pick<BillingInvoice, "id" | "number">) =>
    openPdf(`/billing-invoices/${inv.id}/pdf`, `${inv.number}.pdf`),
  send: (id: string) => api.post(`/billing-invoices/${id}/send`).then((r) => r.data.data),
  markPaid: (id: string, data?: { paidAt?: string; payerName?: string }) =>
    api.post(`/billing-invoices/${id}/paid`, data ?? {}).then((r) => r.data.data),
  cancel: (id: string) => api.post(`/billing-invoices/${id}/cancel`).then((r) => r.data.data),
};

export type CompanyProfile = {
  brandName: string;
  legalName: string;
  directorName: string;
  inn: string;
  bankName: string;
  bankAccount: string;
  mfo: string;
  oked: string;
  address: string;
  phone: string;
  email: string;
  telegram: string;
  logoUrl: string | null;
  invoicePrefix: string;
  invoiceDueDays: number;
  updatedAt: string;
};

export const companyProfileApi = {
  get: () => api.get("/company-profile").then((r) => r.data.data as CompanyProfile),
  update: (data: Partial<Omit<CompanyProfile, "logoUrl" | "updatedAt">>) =>
    api.patch("/company-profile", data).then((r) => r.data.data as CompanyProfile),
  uploadLogo: (file: File) => {
    const fd = new FormData();
    fd.append("logo", file);
    return api
      .post("/company-profile/logo", fd, { headers: { "Content-Type": "multipart/form-data" } })
      .then((r) => r.data.data as CompanyProfile);
  },
  removeLogo: () => api.delete("/company-profile/logo").then((r) => r.data.data as CompanyProfile),
};

export type PersonalTelegram = {
  linked: boolean;
  linkedAt: string | null;
  remindersEnabled: boolean;
  botUsername: string | null;
  botAvailable: boolean;
};

export const telegramApi = {
  // Xodimning shaxsiy Telegrami (eslatmalar, bo'sh smena takliflari)
  me: () => api.get("/telegram/me").then((r) => r.data.data as PersonalTelegram),
  createMyLink: () =>
    api.post("/telegram/me/link").then((r) => r.data.data as { url: string; appUrl: string; expiresAt: string }),
  unlinkMe: () => api.delete("/telegram/me").then((r) => r.data.data),
  status: () =>
    api.get("/telegram/status").then((r) => r.data.data as { active: boolean; count: number }),
  subscriptions: () =>
    api.get("/telegram/subscriptions").then((r) => r.data.data as {
      hospitalId: string;
      hospitalName: string;
      address: string | null;
      isConnected: boolean;
      activeCount: number;
      subscriptions: {
        id: string;
        chatId: string;
        username: string | null;
        role: string;
        isActive: boolean;
        createdAt: string;
      }[];
    }[]),

  // HR botga ulanish ruxsati (allowlist). DIRECTOR/ADMIN uchun backend
  // hospitalId'ni JWT'dan oladi; SUPER_ADMIN/ASSISTANT_ADMIN tanlangan
  // muassasani yuboradi.
  botAccess: (hospitalId?: string) =>
    api
      .get("/telegram/bot-access", { params: hospitalId ? { hospitalId } : undefined })
      .then((r) => r.data.data as TelegramBotAccessList),
  setBotAccess: (employeeId: string, enabled: boolean, hospitalId?: string) =>
    api
      .put(`/telegram/bot-access/${employeeId}`, { enabled, ...(hospitalId ? { hospitalId } : {}) })
      .then((r) => r.data.data),
  revokeBotChat: (subscriptionId: string, hospitalId?: string) =>
    api
      .delete(`/telegram/bot-access/subscriptions/${subscriptionId}`, {
        params: hospitalId ? { hospitalId } : undefined,
      })
      .then((r) => r.data.data),
};

export interface TelegramBotAccessList {
  limit: number;
  granted: {
    employeeId: string;
    fullName: string;
    position: string | null;
    phone: string | null;
    hasValidPhone: boolean;
    isFired: boolean;
    linkedChats: { id: string; username: string | null; createdAt: string }[];
  }[];
  legacyChats: { id: string; username: string | null; createdAt: string }[];
}

// ─── Notifications ──────────────────────────────
export const notificationsApi = {
  list: (params?: { unreadOnly?: boolean; limit?: number }) =>
    api.get("/notifications", { params }).then((r) => r.data.data),
  unreadCount: () =>
    api.get("/notifications/unread-count").then((r) => r.data.data as number),
  markRead: (id: string) =>
    api.put(`/notifications/${id}/read`).then((r) => r.data.data),
  markAllRead: () =>
    api.put("/notifications/read-all").then((r) => r.data.data),
  delete: (id: string) =>
    api.delete(`/notifications/${id}`).then((r) => r.data.data),
  sendTelegram: (data: { hospitalIds: string[] | "all"; message: string }) =>
    api.post("/notifications/send-telegram", data).then((r) => r.data.data),
};

// ─── Payments ───────────────────────────────────
export const paymentsApi = {
  overview: () => api.get("/payments/overview").then((r) => r.data.data),
  // Ko'p oylik qarzdorlik hisoboti (FAZA 5, 1-bosqich)
  debtors: (months?: number) =>
    api.get("/payments/debtors", { params: { months } }).then((r) => r.data.data),
  // MRR/ARR va churn ko'rinishi (FAZA 5, 3-bosqich)
  platformStats: (months?: number) =>
    api.get("/payments/platform-stats", { params: { months } }).then((r) => r.data.data),
  list: (params?: { hospitalId?: string; period?: string; limit?: number }) =>
    api.get("/payments", { params }).then((r) => r.data.data),
  create: (data: {
    hospitalId: string;
    payerName: string;
    amount: number;
    type: "MONTHLY" | "ANNUAL" | "OTHER";
    /** "YYYY-MM" — qaysi oydan boshlab; yillik to'lov 12 oyni qoplaydi */
    period?: string;
    note?: string;
  }) => api.post("/payments", data).then((r) => r.data.data),
  update: (id: string, data: { amount?: number; note?: string }) =>
    api.patch(`/payments/${id}`, data).then((r) => r.data.data),
  // delete intentionally removed — payments cannot be deleted
};

// ─── Audit Logs (SUPER_ADMIN) ────────────────────
export const auditLogsApi = {
  list: (params?: {
    search?: string;
    ip?: string;
    from?: string;
    to?: string;
    entity?: string;
    action?: string;
    page?: number;
    limit?: number;
  }) => api.get("/audit-logs", { params }).then((r) => r.data.data),

  clearOldLogs: (olderThanDays: number) =>
    api.delete("/audit-logs/clear", { params: { olderThanDays } }).then((r) => r.data.data),
};

// ─── HikConnect (kameralar + live stream) ───────
export const hikconnectApi = {
  status: () =>
    api.get("/hikconnect/status").then((r) => r.data.data as { configured: boolean }),
  cameras: (hospitalId?: string) =>
    api.get("/hikconnect/cameras", { params: hospitalId ? { hospitalId } : {} }).then((r) => r.data.data),
  createCamera: (data: {
    hospitalId: string; name: string;
    streamPath?: string; cameraIndexCode?: string;
    channelNo?: number; deviceSerial?: string;
  }) => api.post("/hikconnect/cameras", data).then((r) => r.data.data),
  updateCamera: (id: string, data: any, hospitalId?: string) =>
    api.put(`/hikconnect/cameras/${id}`, data, {
      params: hospitalId ? { hospitalId } : undefined,
    }).then((r) => r.data.data),
  deleteCamera: (id: string, hospitalId?: string) =>
    api.delete(`/hikconnect/cameras/${id}`, {
      params: hospitalId ? { hospitalId } : undefined,
    }).then((r) => r.data.data),
  liveUrl: (cameraId: string, hospitalId?: string) =>
    api.get(`/hikconnect/cameras/${cameraId}/live`, {
      params: hospitalId ? { hospitalId } : undefined,
    }).then(
      (r) => r.data.data as { url: string; protocol: string; expireTime: number; source: string }
    ),
  fetchFromHikConnect: (pageIndex?: number, pageSize?: number) =>
    api.get("/hikconnect/fetch-cameras", { params: { pageIndex, pageSize } }).then((r) => r.data.data),
};

// ─── Ministry (MINISTRY + SUPER_ADMIN) ──────────
export const ministryApi = {
  overview: (params?: { date?: string }) =>
    api.get("/ministry/overview", { params }).then((r) => r.data.data),
  hospitalDetail: (hospitalId: string, params?: { date?: string }) =>
    api.get(`/ministry/hospitals/${hospitalId}/detail`, { params }).then((r) => r.data.data),
  absentToday: (params?: { hospitalId?: string; date?: string }) =>
    api.get("/ministry/attendance/absent", { params }).then((r) => r.data.data),
  payrollSummary: (params?: { month?: number; year?: number }) =>
    api.get("/ministry/payroll/summary", { params }).then((r) => r.data.data),
  exportExcel: (hospitalId: string, params: { type: string; period?: string; date?: string }) =>
    api.get(`/ministry/hospitals/${hospitalId}/export`, { params, responseType: "blob" }),
  employeeProfile: (id: string, params: { date?: string }) => api.get(`/ministry/employees/${id}/profile`, { params }).then((r) => r.data.data),
  payrollExcel: (params: { month: number; year: number }) =>
    api.get("/ministry/payroll/export", { params, responseType: "blob" }),
  hospitalPayrollExcel: (hospitalId: string, params: { month: number; year: number }) =>
    api.get(`/ministry/hospitals/${hospitalId}/payroll/export`, { params, responseType: "blob" }),
};

// ─── Leave Requests (Ta'til so'rovlari) ─────────
/** "Kechikaman" xabarlari (xodim yuboradi, rahbar tasdiqlaydi) */
export const noticeApi = {
  list: (params?: { status?: string; days?: number; targetHospitalId?: string }) =>
    api.get("/attendance-notices", { params }).then((r) => r.data.data ?? r.data),
  review: (id: string, data: { decision: "APPROVED" | "REJECTED"; note?: string }, targetHospitalId?: string) =>
    api
      .patch(`/attendance-notices/${id}/review`, data, { params: targetHospitalId ? { targetHospitalId } : undefined })
      .then((r) => r.data.data ?? r.data),
};

/** Smena almashish so'rovlari (oddiy grafik; hamkasb rozi → rahbar tasdiqlaydi) */
export const swapApi = {
  list: (params?: { status?: string; targetHospitalId?: string }) =>
    api.get("/shift-swaps", { params }).then((r) => r.data.data ?? r.data),
  review: (id: string, data: { decision: "APPROVED" | "REJECTED"; note?: string }, targetHospitalId?: string) =>
    api
      .patch(`/shift-swaps/${id}/review`, data, { params: targetHospitalId ? { targetHospitalId } : undefined })
      .then((r) => r.data.data ?? r.data),
};

/** EMPLOYEE: kechikish xabari, smena almashish va grafik o'zgarishlari (mobil ilova bilan bir xil endpointlar) */
const d = (r: any) => r.data.data ?? r.data;
export const myRequestsApi = {
  notices: () => api.get("/attendance-notices/my").then(d),
  createNotice: (data: { reason: string; delayMinutes: number; comment?: string }) => api.post("/attendance-notices", data).then(d),
  cancelNotice: (id: string) => api.patch(`/attendance-notices/${id}/cancel`).then(d),

  swaps: () => api.get("/shift-swaps/my").then(d),
  swapDays: () => api.get("/shift-swaps/my-days").then(d),
  swapCandidates: (date: string) => api.get("/shift-swaps/candidates", { params: { date } }).then(d),
  createSwap: (data: { type: "SWAP" | "COVER"; requesterDate: string; targetId: string; targetDate?: string; reason?: string }) => api.post("/shift-swaps", data).then(d),
  respondSwap: (id: string, accept: boolean) => api.patch(`/shift-swaps/${id}/respond`, { accept }).then(d),
  cancelSwap: (id: string) => api.patch(`/shift-swaps/${id}/cancel`).then(d),

  planningConfig: () => api.get("/schedule-planning/config").then(d),
  planningChanges: () => api.get("/schedule-planning/changes/my").then(d),
  planningOptions: (entryId: string) => api.get(`/schedule-planning/changes/options/${entryId}`).then(d),
  createPlanningChange: (data: { type: "SUBSTITUTION" | "SWAP"; primaryEntryId: string; counterpartEntryId?: string; replacementEmployeeId?: string; absenceEntryType: "DAY_OFF"; reason: string }) =>
    api.post("/schedule-planning/changes", data).then(d),
  respondPlanningChange: (id: string, accept: boolean) => api.patch(`/schedule-planning/changes/${id}/respond`, { accept }).then(d),
  cancelPlanningChange: (id: string) => api.patch(`/schedule-planning/changes/${id}/cancel`).then(d),
};

export const leaveApi = {
  /** EMPLOYEE: yangi so'rov yaratish */
  create: (data: { type: string; startDate: string; endDate: string; reason?: string }) =>
    api.post("/leave", data).then((r) => r.data.data ?? r.data),

  /** EMPLOYEE: o'z so'rovlari */
  my: (params?: { status?: string; page?: number; limit?: number }) =>
    api.get("/leave/my", { params }).then((r) => r.data.data ?? r.data),

  /** EMPLOYEE: PENDING so'rovni bekor qilish */
  cancel: (id: string) =>
    api.patch(`/leave/${id}/cancel`).then((r) => r.data.data ?? r.data),

  /** DIRECTOR/ADMIN: barcha so'rovlar */
  list: (params?: { status?: string; page?: number; limit?: number; targetHospitalId?: string }) =>
    api.get("/leave", { params }).then((r) => r.data.data ?? r.data),

  /** DIRECTOR/ADMIN: tasdiqlash yoki rad etish */
  review: (id: string, data: { decision: "APPROVED" | "REJECTED"; reviewNote?: string }) =>
    api.patch(`/leave/${id}/review`, data).then((r) => r.data.data ?? r.data),

  /** DIRECTOR/ADMIN: tasdiqlangan ta'tilni qaytarish */
  revoke: (id: string) =>
    api.patch(`/leave/${id}/revoke`).then((r) => r.data.data ?? r.data),
};

// ─── Push Notifications ─────────────────────────
export const pushApi = {
  vapidKey: () =>
    api.get("/push/vapid-key").then((r) => r.data.data ?? r.data),
  subscribe: (data: { endpoint: string; keys: { p256dh: string; auth: string }; userAgent?: string }) =>
    api.post("/push/subscribe", data).then((r) => r.data),
  unsubscribe: (endpoint: string) =>
    api.delete("/push/unsubscribe", { data: { endpoint } }).then((r) => r.data),
  test: (data?: { title?: string; body?: string }) =>
    api.post("/push/test", data ?? {}).then((r) => r.data),
};

// ─── Helper: download blob ───────────────────────
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Ochiq (public, auth talab qilinmaydigan) so'rovlar ───
// Alohida instance — asosiy `api`dagi 401 interceptor (login'ga
// yo'naltirish) anonim marketing tashrifchilariga tegmasligi uchun.
export const publicApi = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

export interface TrialRequestPayload {
  hospitalName: string;
  orgType?: string;
  directorName: string;
  phone: string;
  region?: string;
  staffCount?: number;
  plan?: string;
  billingCycle?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  pageUrl?: string;
  /** trial — 14 kunlik sinov, demo — mutaxassis ko'rsatadi */
  kind?: "trial" | "demo";
  /** Face ID terminal kerakmi (undefined — "bilmayman") */
  faceId?: boolean;
  contactTime?: string;
  /** Honeypot — odam uchun bo'sh qoladi */
  website?: string;
}

const PENDING_LEAD_KEY = "sp.pendingLead";

export const leadsApi = {
  trialRequest: (data: TrialRequestPayload) =>
    publicApi
      .post<{ data?: { ok: boolean; telegramStart?: string | null } }>("/public/trial-request", data)
      .then((r) => r.data?.data ?? { ok: true, telegramStart: null }),

  /** Yuborib bo'lmagan leadni brauzerda saqlaydi — keyingi tashrifda qayta yuboriladi */
  savePending: (data: TrialRequestPayload) => {
    try {
      localStorage.setItem(PENDING_LEAD_KEY, JSON.stringify(data));
    } catch {
      /* private rejim — e'tiborsiz */
    }
  },

  /** Saqlangan leadni jim qayta yuboradi; muvaffaqiyatli bo'lsa o'chiradi */
  flushPending: async () => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(PENDING_LEAD_KEY);
    } catch {
      return;
    }
    if (!raw) return;
    try {
      await publicApi.post("/public/trial-request", JSON.parse(raw));
      localStorage.removeItem(PENDING_LEAD_KEY);
    } catch {
      /* keyingi tashrifda yana urinib ko'riladi */
    }
  },
};

export interface WorkSite {
  id: string;
  hospitalId: string;
  name: string;
  address: string | null;
  gpsLat: number;
  gpsLng: number;
  gpsRadius: number;
  isActive: boolean;
  employeeCount: number;
}

export interface EmployeeSites {
  employeeId: string;
  fullName: string;
  sites: (Omit<WorkSite, "hospitalId" | "employeeCount"> & { assigned: boolean })[];
  hospitalCenter: { lat: number; lng: number; radius: number | null } | null;
  legacyCenter: { lat: number; lng: number; radius: number | null } | null;
}

export interface LegacyCenter {
  employeeId: string;
  fullName: string;
  position: string | null;
  department: string | null;
  gpsLat: number;
  gpsLng: number;
  gpsRadius: number;
  distanceFromMain: number | null;
}

type WorkSiteInput = {
  name: string;
  address?: string;
  lat: number;
  lng: number;
  radius?: number;
  accuracy?: number;
};

/** Ish joylari (FAZA 6, 4b). SUPER/ASSISTANT admin `targetHospitalId` yuboradi. */
export const workSitesApi = {
  list: (targetHospitalId?: string) =>
    api.get("/work-sites", { params: { targetHospitalId } }).then((r) => r.data.data as WorkSite[]),
  create: (data: WorkSiteInput, targetHospitalId?: string) =>
    api.post("/work-sites", data, { params: { targetHospitalId } }).then((r) => r.data.data as WorkSite),
  update: (id: string, data: Partial<WorkSiteInput> & { isActive?: boolean }, targetHospitalId?: string) =>
    api.patch(`/work-sites/${id}`, data, { params: { targetHospitalId } }).then((r) => r.data.data as WorkSite),
  remove: (id: string, targetHospitalId?: string) =>
    api.delete(`/work-sites/${id}`, { params: { targetHospitalId } }).then((r) => r.data.data),
  employees: (id: string, targetHospitalId?: string) =>
    api
      .get(`/work-sites/${id}/employees`, { params: { targetHospitalId } })
      .then((r) => r.data.data as { id: string; fullName: string; position: string | null }[]),
  setEmployees: (id: string, employeeIds: string[], targetHospitalId?: string) =>
    api.put(`/work-sites/${id}/employees`, { employeeIds }, { params: { targetHospitalId } }).then((r) => r.data.data),
  /** Xodim sahifasi: muassasaning barcha ish joylari (assigned belgisi bilan) */
  employeeSites: (employeeId: string, targetHospitalId?: string) =>
    api
      .get(`/work-sites/employee/${employeeId}`, { params: { targetHospitalId } })
      .then((r) => r.data.data as EmployeeSites),
  setEmployeeSites: (employeeId: string, workSiteIds: string[], targetHospitalId?: string) =>
    api
      .put(`/work-sites/employee/${employeeId}`, { workSiteIds }, { params: { targetHospitalId } })
      .then((r) => r.data.data),
  legacyCenters: (targetHospitalId?: string) =>
    api.get("/work-sites/legacy-centers", { params: { targetHospitalId } }).then((r) => r.data.data as LegacyCenter[]),
  approveLegacy: (employeeId: string, data: { name: string; radius?: number }, targetHospitalId?: string) =>
    api
      .post(`/work-sites/legacy-centers/${employeeId}/approve`, data, { params: { targetHospitalId } })
      .then((r) => r.data.data as WorkSite),
  rejectLegacy: (employeeId: string, targetHospitalId?: string) =>
    api.post(`/work-sites/legacy-centers/${employeeId}/reject`, {}, { params: { targetHospitalId } }).then((r) => r.data.data),
  /** Ish joyi manzilini qidirish: nom ("1-maktab Andijon"), koordinata yoki xarita havolasi */
  placeSearch: (q: string, targetHospitalId?: string) =>
    api
      .get("/work-sites/place-search", { params: { q, targetHospitalId } })
      .then((r) => r.data.data as PlaceResult[]),
  /** Qidiruv natijasi koordinatasiz kelsa (Yandex Geosaggest) — tanlanganda aniqlanadi */
  placeResolve: (uri: string, targetHospitalId?: string) =>
    api
      .get("/work-sites/place-resolve", { params: { uri, targetHospitalId } })
      .then((r) => r.data.data as ResolvedPlace),
  /** Xodimning o'zi uchun: check-in qilish mumkin bo'lgan barcha markazlar */
  my: () => api.get("/work-sites/my").then((r) => r.data.data as MyGeoCenter[]),
};

export interface SelfToday {
  action: "CHECK_IN" | "CHECK_OUT" | "DONE";
  dayOff: boolean;
  overnight: boolean;
  workDate: string;
  serverTime: string;
  record: {
    id: string;
    workDate: string;
    checkIn: string | null;
    checkOut: string | null;
    status: string;
    lateMinutes: number;
    earlyLeaveMin: number | null;
    overtimeMinutes: number | null;
    netWorkMin: number | null;
    expectedCheckIn: string | null;
    expectedCheckOut: string | null;
    faceVerified: boolean;
    faceCheckPending: boolean;
    gpsVerified: boolean;
    checkInSource: string | null;
    checkInWorkSiteId: string | null;
  } | null;
  schedule: {
    status: string;
    shift: { name: string; startTime: string; endTime: string; isOvernight: boolean; graceMinutes: number } | null;
  } | null;
  expectedCheckIn: string | null;
  expectedCheckOut: string | null;
  shiftName: string | null;
  graceMinutes: number;
}

export interface PlaceResult {
  name: string;
  address: string | null;
  /** Yandex Geosaggest natijasida null — tanlanganda `placeResolve(uri)` */
  lat: number | null;
  lng: number | null;
  source: "COORDS" | "YANDEX_ORG" | "YANDEX_GEO" | "OSM";
  /** Muassasa markazidan masofa (metr) */
  distance: number | null;
  uri?: string | null;
}

export type ResolvedPlace = PlaceResult & { lat: number; lng: number };

export interface MyGeoCenter {
  lat: number;
  lng: number;
  radius: number;
  name: string;
  source: "SITE" | "PERSONAL" | "POSITION" | "HOSPITAL";
  workSiteId?: string | null;
}

export interface HospitalGps {
  gpsLat: number | null;
  gpsLng: number | null;
  gpsRadius: number;
  /** Shaxsiy markazi bor faol xodimlar soni (ular muassasa markazidan ustun) */
  personalCenters: number;
}
