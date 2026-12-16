/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { t, useT, type PlainKey } from "@/lib/i18n";

import { Fragment, memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import { Archive, CalendarSync, Check, Clock, Download, FileSpreadsheet, Info, Pencil, Plus, RotateCcw, Save, Search, Send, Trash2, TriangleAlert, X } from "lucide-react";
import { toast } from "sonner";
import {
  downloadBlob,
  employeesApi,
  schedulePlanningApi,
  shiftsApi,
} from "@/lib/api";
import { cn } from "@/lib/utils";
import { matchesSearch } from "@/lib/search";
import {
  collectPersistedPlannedEmployeeIds,
  filterAndOrderPostEmployees,
  type PostScheduleEmployeeView,
} from "@/lib/post-schedule-view";
import {
  EMPTY_SHIFT_STATS,
  addShiftToStats,
  postNormBreakdown,
  shiftKind,
  sumShiftStats,
  type EmployeeShiftStats,
} from "@/lib/post-schedule-stats";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/FormControls";
import { ConfirmDialog, PromptDialog } from "@/components/ui/Dialog";
import { StatePanel } from "@/components/ui/StatePanel";
import { Surface } from "@/components/ui/Surface";
import { TableShell } from "@/components/ui/TableShell";
import { RotationFillDialog } from "./RotationFillDialog";

type Props = {
  targetHospitalId?: string;
  month: number;
  year: number;
  departments: any[];
  shifts: any[];
  userRole?: string;
};

const STATUS_OPTIONS = [
  { value: "STATUS:DAY_OFF", get label() { return t("m.ps.stDay"); } },
  { value: "STATUS:SICK", get label() { return t("m.ps.stSick"); } },
  { value: "STATUS:VACATION", get label() { return t("m.ps.stVac"); } },
  { value: "STATUS:MATERNITY_LEAVE", get label() { return t("m.ps.stMat"); } },
  { value: "STATUS:TRAINING", get label() { return t("m.ps.stTrain"); } },
  { value: "STATUS:OTHER_ABSENCE", get label() { return t("m.ps.stOther"); } },
];

// Reja holati: nom va rang (dizayn .pill)
const PLAN_STATUS: Record<string, [PlainKey, string]> = {
  DRAFT: ["m.ps.draft", "bg-[var(--bg-soft)] text-[var(--text-muted)]"],
  SUBMITTED: ["m.ps.submitted", "bg-[var(--warning-soft)] text-[var(--warning-strong)]"],
  APPROVED: ["m.ps.approved", "bg-[var(--success-soft)] text-[var(--success-strong)]"],
  REJECTED: ["m.ps.rejected", "bg-[var(--danger-soft)] text-[var(--danger-strong)]"],
};
const planStatus = (st: string): [string, string] => PLAN_STATUS[st] ? [t(PLAN_STATUS[st][0]), PLAN_STATUS[st][1]] : [st, "bg-[var(--bg-soft)] text-[var(--text-muted)]"];

const PLAN_APPROVER_ROLES = ["SUPER_ADMIN", "DIRECTOR"];
const PLAN_EDITOR_ROLES = ["SUPER_ADMIN", "ASSISTANT_ADMIN", "ADMIN", "DIRECTOR"];
const weekdayLabel = (d: number) => t(`weekdayShort.${d}` as PlainKey);
const COVERAGE_MODES = [
  { value: "CONTINUOUS_24_7", get label() { return t("m.ps.cm24"); } },
  { value: "DAILY", get label() { return t("m.ps.cmDaily"); } },
  { value: "WEEKDAYS", get label() { return t("m.ps.cmWeekdays"); } },
  { value: "CUSTOM_WEEKLY", get label() { return t("m.ps.cmCustom"); } },
] as const;
const COVERAGE_WEEKDAYS = [
  { index: 1, get label() { return weekdayLabel(1); } },
  { index: 2, get label() { return weekdayLabel(2); } },
  { index: 3, get label() { return weekdayLabel(3); } },
  { index: 4, get label() { return weekdayLabel(4); } },
  { index: 5, get label() { return weekdayLabel(5); } },
  { index: 6, get label() { return weekdayLabel(6); } },
  { index: 0, get label() { return weekdayLabel(0); } },
];
type CoverageMode = typeof COVERAGE_MODES[number]["value"];

function requestParams(targetHospitalId?: string) {
  return targetHospitalId ? { targetHospitalId } : undefined;
}

function getErrorMessage(error: any, fallback: string) {
  const message = error?.response?.data?.message;
  return Array.isArray(message) ? message.join(". ") : message || fallback;
}

function buildShiftInterval(date: string, shift: any) {
  const start = `${date}T${shift.startTime}:00+05:00`;
  const endDate = shift.isOvernight || shift.endTime <= shift.startTime
    ? dayjs(date).add(1, "day").format("YYYY-MM-DD")
    : date;
  return { startsAt: start, endsAt: `${endDate}T${shift.endTime}:00+05:00` };
}

function calculateShiftHours(startTime: string, endTime: string) {
  if (!startTime || !endTime) return 0;
  const [startHour, startMinute] = startTime.split(":").map(Number);
  const [endHour, endMinute] = endTime.split(":").map(Number);
  let minutes = endHour * 60 + endMinute - (startHour * 60 + startMinute);
  if (minutes <= 0) minutes += 24 * 60;
  return Math.round(minutes / 60);
}

function formatMinutes(minutes: number) {
  const hours = minutes / 60;
  return t("m.ps.hours", { n: Number.isInteger(hours) ? hours : hours.toFixed(1) });
}

function formatCompactMinutes(minutes: number) {
  const hours = minutes / 60;
  return t("m.ps.hShort", { n: Number.isInteger(hours) ? hours : hours.toFixed(1) });
}

function coverageModeLabel(post: any) {
  const mode: CoverageMode = post?.coverageMode ?? "CONTINUOUS_24_7";
  if (mode === "CONTINUOUS_24_7") return t("m.ps.norm24");
  if (mode === "DAILY") return t("m.ps.normDaily", { h: formatCompactMinutes(post.dailyCoverageMinutes) });
  if (mode === "WEEKDAYS") return t("m.ps.normWeekdays", { h: formatCompactMinutes(post.dailyCoverageMinutes) });
  return t("m.ps.normWeekly");
}

export function PostSchedulePlanner({
  targetHospitalId,
  month,
  year,
  departments,
  shifts,
  userRole,
}: Props) {
  useT();
  const qc = useQueryClient();
  const params = requestParams(targetHospitalId);
  const requestedSelectionRef = useRef({
    departmentId: typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("departmentId") ?? "",
    postId: typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("postId") ?? "",
    planId: typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("planId") ?? "",
  });
  const [departmentId, setDepartmentId] = useState("");
  const [postId, setPostId] = useState("");
  const [planId, setPlanId] = useState("");
  const [cells, setCells] = useState<Record<string, string>>({});
  const [outsidePostEmployeeIds, setOutsidePostEmployeeIds] = useState<Set<string>>(new Set());
  const [employeeSearch, setEmployeeSearch] = useState("");
  const deferredEmployeeSearch = useDeferredValue(employeeSearch);
  const [employeeView, setEmployeeView] = useState<PostScheduleEmployeeView>("ALL");
  const [postFormOpen, setPostFormOpen] = useState(false);
  const [editingPostId, setEditingPostId] = useState("");
  const [postName, setPostName] = useState("");
  const [postCode, setPostCode] = useState("");
  const [coverageMode, setCoverageMode] = useState<CoverageMode>("CONTINUOUS_24_7");
  const [dailyCoverageHours, setDailyCoverageHours] = useState("24");
  const [weeklyCoverageHours, setWeeklyCoverageHours] = useState(["0", "8", "8", "8", "8", "8", "0"]);
  const [showArchivedPosts, setShowArchivedPosts] = useState(false);
  const [shiftFormOpen, setShiftFormOpen] = useState(false);
  const [shiftName, setShiftName] = useState("");
  const [shiftType, setShiftType] = useState("DAYTIME");
  const [shiftStartTime, setShiftStartTime] = useState("08:00");
  const [shiftEndTime, setShiftEndTime] = useState("20:00");
  const [postConfirmation, setPostConfirmation] = useState<"archive" | "delete" | null>(null);
  const [rejectPlanOpen, setRejectPlanOpen] = useState(false);
  const [rejectPlanReason, setRejectPlanReason] = useState("");
  const [reopenPlanOpen, setReopenPlanOpen] = useState(false);
  const [reopenPlanReason, setReopenPlanReason] = useState("");
  const [rotationOpen, setRotationOpen] = useState(false);

  useEffect(() => {
    if (!departments.length) return;
    const requestedDepartmentId = requestedSelectionRef.current.departmentId;
    const requestedDepartmentExists = departments.some(
      (department) => department.id === requestedDepartmentId,
    );
    if (requestedDepartmentExists && departmentId !== requestedDepartmentId) {
      setDepartmentId(requestedDepartmentId);
      requestedSelectionRef.current.departmentId = "";
      return;
    }
    if (!departments.some((department) => department.id === departmentId)) {
      setDepartmentId(departments[0].id);
    }
  }, [departmentId, departments]);

  const { data: posts = [], isLoading: postsLoading, isFetched: postsFetched } = useQuery({
    queryKey: ["schedule-posts", targetHospitalId, departmentId, showArchivedPosts],
    queryFn: () => schedulePlanningApi.posts({
      ...(targetHospitalId && { targetHospitalId }),
      ...(departmentId && { departmentId }),
      ...(showArchivedPosts && { includeArchived: true }),
    }),
    enabled: !!departmentId,
  });

  useEffect(() => {
    const requestedPostId = requestedSelectionRef.current.postId;
    if (requestedPostId && posts.some((post: any) => post.id === requestedPostId)) {
      setPostId(requestedPostId);
      setPlanId("");
      requestedSelectionRef.current.postId = "";
      return;
    }
    if (!departmentId || postsLoading || !postsFetched) return;
    requestedSelectionRef.current.postId = "";
    if (!posts.some((post: any) => post.id === postId)) {
      setPostId(posts.find((post: any) => post.isActive)?.id ?? posts[0]?.id ?? "");
      setPlanId("");
    }
  }, [departmentId, posts, postId, postsFetched, postsLoading]);

  const selectedPost = posts.find((post: any) => post.id === postId);

  const closePostForm = () => {
    setPostFormOpen(false);
    setEditingPostId("");
  };

  const openCreatePost = () => {
    setEditingPostId("");
    setPostName("");
    setPostCode("");
    setCoverageMode("CONTINUOUS_24_7");
    setDailyCoverageHours("24");
    setWeeklyCoverageHours(["0", "8", "8", "8", "8", "8", "0"]);
    setPostFormOpen(true);
  };

  const openEditPost = () => {
    if (!selectedPost) return;
    setEditingPostId(selectedPost.id);
    setPostName(selectedPost.name);
    setPostCode(selectedPost.code);
    setCoverageMode(selectedPost.coverageMode ?? "CONTINUOUS_24_7");
    setDailyCoverageHours(String((selectedPost.dailyCoverageMinutes ?? 1440) / 60));
    const weekly = Array.isArray(selectedPost.coverageMinutesByWeekday)
      ? selectedPost.coverageMinutesByWeekday
      : [0, 480, 480, 480, 480, 480, 0];
    setWeeklyCoverageHours(weekly.map((minutes: number) => String(minutes / 60)));
    setPostFormOpen(true);
  };

  const { data: plans = [], isLoading: plansLoading, isFetched: plansFetched } = useQuery({
    queryKey: ["post-schedule-plans", targetHospitalId, postId, year, month],
    queryFn: () => schedulePlanningApi.plans({
      ...(targetHospitalId && { targetHospitalId }),
      postId,
      year,
      month,
    }),
    enabled: !!postId,
  });

  useEffect(() => {
    const requestedPlanId = requestedSelectionRef.current.planId;
    if (requestedPlanId && plans.some((plan: any) => plan.id === requestedPlanId)) {
      setPlanId(requestedPlanId);
      requestedSelectionRef.current.planId = "";
      return;
    }
    if (!postId || plansLoading || !plansFetched) return;
    requestedSelectionRef.current.planId = "";
    if (!plans.some((plan: any) => plan.id === planId)) {
      setPlanId(plans[0]?.id ?? "");
    }
  }, [planId, plans, plansFetched, plansLoading, postId]);

  const { data: detail, isLoading: detailLoading } = useQuery({
    queryKey: ["post-schedule-plan", targetHospitalId, planId],
    queryFn: () => schedulePlanningApi.plan(planId, params),
    enabled: !!planId,
  });

  const { data: employeesResponse } = useQuery({
    queryKey: ["post-schedule-employees", targetHospitalId, departmentId],
    queryFn: () => employeesApi.list({
      limit: 1000,
      departmentId,
      employeeStatus: "ACTIVE",
      ...(targetHospitalId && { targetHospitalId }),
    }),
    enabled: !!departmentId,
  });
  const employees: any[] = useMemo(() => employeesResponse?.data ?? [], [employeesResponse]);
  // Keep rows stable while the user edits cells. Re-sorting from the mutable
  // `cells` state moves a row immediately after its first shift is selected,
  // which can make subsequent selections land on a different employee.
  const plannedEmployeeIds = useMemo(
    () => collectPersistedPlannedEmployeeIds(detail?.entries ?? []),
    [detail?.entries],
  );
  // Bo'limlarga ajratish SAQLANGAN belgi bo'yicha: tanlov o'zgarganda qator
  // darhol boshqa joyga sakramaydi (keyingi bosish boshqa xodimga tushmasin),
  // saqlangandan keyin tegishli bo'limga o'tadi.
  const persistedOutsideEmployeeIds = useMemo(
    () => new Set<string>(
      (detail?.entries ?? [])
        .filter((entry: { isCarryIn?: boolean; countsTowardPostCoverage?: boolean }) =>
          !entry.isCarryIn && entry.countsTowardPostCoverage === false)
        .map((entry: { employeeId: string }) => entry.employeeId),
    ),
    [detail?.entries],
  );
  const visibleEmployees = useMemo(() => filterAndOrderPostEmployees(
    employees.filter((employee) => matchesSearch(deferredEmployeeSearch, [
      employee.fullName,
      employee.position?.name,
      employee.department?.name,
      employee.employeeNo,
    ])),
    plannedEmployeeIds,
    outsidePostEmployeeIds,
    employeeView,
  ), [deferredEmployeeSearch, employeeView, employees, outsidePostEmployeeIds, plannedEmployeeIds]);
  const employeeSections = useMemo(() => {
    const post = visibleEmployees.filter((employee) => !persistedOutsideEmployeeIds.has(employee.id));
    const outside = visibleEmployees.filter((employee) => persistedOutsideEmployeeIds.has(employee.id));
    return { post, outside };
  }, [persistedOutsideEmployeeIds, visibleEmployees]);

  useEffect(() => {
    if (!detail) {
      setCells({});
      setOutsidePostEmployeeIds(new Set());
      return;
    }
    const next: Record<string, string> = {};
    const nextOutsidePostEmployeeIds = new Set<string>();
    for (const entry of detail.entries ?? []) {
      const date = dayjs(entry.workDate).format("YYYY-MM-DD");
      next[`${entry.employeeId}:${date}`] = entry.entryType === "WORKING"
        ? entry.shiftId
        : `STATUS:${entry.entryType}`;
      if (entry.countsTowardPostCoverage === false) {
        nextOutsidePostEmployeeIds.add(entry.employeeId);
      }
    }
    setCells(next);
    setOutsidePostEmployeeIds(nextOutsidePostEmployeeIds);
  }, [detail]);

  const canonicalCarryInKeys = useMemo(
    () => new Set<string>(
      (detail?.entries ?? [])
        .filter((entry: any) => entry.isCanonicalCarryIn)
        .map((entry: any) => `${entry.employeeId}:${dayjs(entry.workDate).format("YYYY-MM-DD")}`),
    ),
    [detail],
  );

  const days = useMemo(() => {
    const first = dayjs(`${year}-${String(month).padStart(2, "0")}-01`);
    const regular = Array.from({ length: first.daysInMonth() }, (_, index) => {
      const date = first.date(index + 1);
      return {
        date: date.format("YYYY-MM-DD"),
        label: String(index + 1),
        weekday: weekdayLabel(date.day()),
        isWeekend: [0, 6].includes(date.day()),
        carryIn: false,
      };
    });
    const carryDate = first.subtract(1, "day");
    return [
      {
        date: carryDate.format("YYYY-MM-DD"),
        label: `←${carryDate.date()}`,
        weekday: weekdayLabel(carryDate.day()),
        isWeekend: [0, 6].includes(carryDate.day()),
        carryIn: true,
      },
      ...regular,
    ];
  }, [month, year]);

  const shiftsById = useMemo(
    () => new Map(shifts.map((shift) => [shift.id, shift])),
    [shifts],
  );

  const liveCoverage = useMemo(() => {
    const monthStart = dayjs(`${year}-${String(month).padStart(2, "0")}-01T00:00:00+05:00`);
    const monthEnd = monthStart.add(1, "month");
    const byDate: Record<string, number> = {};
    const outsideByDate: Record<string, number> = {};
    const incomingByCell: Record<string, number> = {};
    const sourceParts: Record<string, { sameDay: number; nextDays: number }> = {};
    const employeeStats: Record<string, EmployeeShiftStats> = {};
    const firstDayOfMonth = monthStart.format("YYYY-MM-DD");

    for (const [key, value] of Object.entries(cells)) {
      if (!value || value.startsWith("STATUS:")) continue;
      const separator = key.indexOf(":");
      const employeeId = key.slice(0, separator);
      const workDate = key.slice(separator + 1);
      const shift = shiftsById.get(value);
      if (!shift) continue;
      const coverageByDate = outsidePostEmployeeIds.has(employeeId) ? outsideByDate : byDate;
      const interval = buildShiftInterval(workDate, shift);
      const startsAt = dayjs(interval.startsAt);
      const endsAt = dayjs(interval.endsAt);
      let cursor = startsAt.isAfter(monthStart) ? startsAt : monthStart;
      const clippedEnd = endsAt.isBefore(monthEnd) ? endsAt : monthEnd;
      let sameDay = 0;
      let nextDays = 0;

      while (cursor.isBefore(clippedEnd)) {
        const nextMidnight = cursor.startOf("day").add(1, "day");
        const segmentEnd = nextMidnight.isBefore(clippedEnd) ? nextMidnight : clippedEnd;
        const date = cursor.format("YYYY-MM-DD");
        const minutes = Math.max(0, segmentEnd.diff(cursor, "minute"));
        coverageByDate[date] = (coverageByDate[date] ?? 0) + minutes;
        if (date === workDate) {
          sameDay += minutes;
        } else {
          nextDays += minutes;
          const incomingKey = `${employeeId}:${date}`;
          incomingByCell[incomingKey] = (incomingByCell[incomingKey] ?? 0) + minutes;
        }
        cursor = segmentEnd;
      }
      sourceParts[key] = { sameDay, nextDays };
      // Son — shu oyda boshlangan smenalar; oldingi oydan o'tgan tun faqat
      // soatga qo'shiladi (backend va Excel bilan bir xil).
      addShiftToStats(
        (employeeStats[employeeId] ??= { ...EMPTY_SHIFT_STATS }),
        shiftKind(shift),
        sameDay + nextDays,
        workDate >= firstDayOfMonth,
      );
    }

    return {
      plannedMinutes: Object.values(byDate).reduce((total, minutes) => total + minutes, 0),
      outsidePlannedMinutes: Object.values(outsideByDate).reduce((total, minutes) => total + minutes, 0),
      byDate,
      outsideByDate,
      incomingByCell,
      sourceParts,
      employeeStats,
    };
  }, [cells, month, outsidePostEmployeeIds, shiftsById, year]);

  const onCellChange = useCallback((key: string, value: string) => {
    setCells((current) => ({ ...current, [key]: value }));
  }, []);

  const onOutsideChange = useCallback((employeeId: string, outside: boolean) => {
    setOutsidePostEmployeeIds((current) => {
      const next = new Set(current);
      if (outside) next.add(employeeId);
      else next.delete(employeeId);
      return next;
    });
  }, []);

  const parsedDailyCoverageHours = Number(dailyCoverageHours);
  const parsedWeeklyCoverageMinutes = weeklyCoverageHours.map((hours) => Math.round(Number(hours) * 60));
  const coverageFormValid = coverageMode === "CONTINUOUS_24_7"
    || (coverageMode === "CUSTOM_WEEKLY"
      ? parsedWeeklyCoverageMinutes.every((minutes) => Number.isFinite(minutes) && minutes >= 0 && minutes <= 1440)
        && parsedWeeklyCoverageMinutes.some((minutes) => minutes > 0)
      : Number.isFinite(parsedDailyCoverageHours) && parsedDailyCoverageHours > 0 && parsedDailyCoverageHours <= 24);

  const postCoveragePayload = () => ({
    coverageMode,
    dailyCoverageMinutes: coverageMode === "CONTINUOUS_24_7"
      ? 1440
      : coverageMode === "CUSTOM_WEEKLY"
        ? Math.max(...parsedWeeklyCoverageMinutes)
        : Math.round(parsedDailyCoverageHours * 60),
    ...(coverageMode === "CUSTOM_WEEKLY" && {
      coverageMinutesByWeekday: parsedWeeklyCoverageMinutes,
    }),
  });

  const createPost = useMutation({
    mutationFn: () => schedulePlanningApi.createPost({
      name: postName,
      code: postCode,
      departmentId,
      ...postCoveragePayload(),
    }, params),
    onSuccess: (post) => {
      toast.success(t("m.ps.2"));
      setPostId(post.id);
      setPostName("");
      setPostCode("");
      closePostForm();
      qc.invalidateQueries({ queryKey: ["schedule-posts"] });
    },
    onError: (error) => toast.error(getErrorMessage(error, t("m.ps.3"))),
  });

  const updatePost = useMutation({
    mutationFn: () => schedulePlanningApi.updatePost(editingPostId, {
      name: postName,
      code: postCode,
      ...postCoveragePayload(),
    }, params),
    onSuccess: () => {
      toast.success(t("m.ps.4"));
      closePostForm();
      qc.invalidateQueries({ queryKey: ["schedule-posts"] });
      qc.invalidateQueries({ queryKey: ["post-schedule-plan"] });
      qc.invalidateQueries({ queryKey: ["post-schedule-plans"] });
    },
    onError: (error) => toast.error(getErrorMessage(error, t("m.ps.5"))),
  });

  const postStatus = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      schedulePlanningApi.setPostStatus(id, isActive, params),
    onSuccess: (_, variables) => {
      toast.success(variables.isActive ? t("m.ps.6") : t("m.ps.7"));
      setPostConfirmation(null);
      qc.invalidateQueries({ queryKey: ["schedule-posts"] });
    },
    onError: (error) => toast.error(getErrorMessage(error, t("m.ps.8"))),
  });

  const deletePost = useMutation({
    mutationFn: (id: string) => schedulePlanningApi.deletePost(id, params),
    onSuccess: () => {
      toast.success(t("m.ps.9"));
      setPostConfirmation(null);
      setPostId("");
      setPlanId("");
      qc.invalidateQueries({ queryKey: ["schedule-posts"] });
    },
    onError: (error) => toast.error(getErrorMessage(error, t("m.ps.10"))),
  });

  const createShift = useMutation({
    mutationFn: () => {
      const isOvernight = shiftEndTime <= shiftStartTime;
      return shiftsApi.create({
        name: shiftName.trim(),
        type: shiftType,
        startTime: shiftStartTime,
        endTime: shiftEndTime,
        isOvernight,
        durationH: calculateShiftHours(shiftStartTime, shiftEndTime),
        graceMinutes: 0,
      }, params);
    },
    onSuccess: () => {
      toast.success(t("m.ps.11"));
      setShiftName("");
      setShiftFormOpen(false);
      qc.invalidateQueries({ queryKey: ["shifts"] });
    },
    onError: (error) => toast.error(getErrorMessage(error, t("m.ps.12"))),
  });

  const createPlan = useMutation({
    mutationFn: () => schedulePlanningApi.createPlan({ postId, year, month }, params),
    onSuccess: (plan) => {
      toast.success(t("m.ps.13"));
      setPlanId(plan.id);
      qc.invalidateQueries({ queryKey: ["post-schedule-plans"] });
    },
    onError: (error) => toast.error(getErrorMessage(error, t("m.ps.14"))),
  });

  const savePlan = useMutation({
    mutationFn: () => {
      const entries = Object.entries(cells)
        .filter(([key, value]) => !!value && !canonicalCarryInKeys.has(key))
        .map(([key, value]) => {
          const separator = key.indexOf(":");
          const employeeId = key.slice(0, separator);
          const workDate = key.slice(separator + 1);
          if (value.startsWith("STATUS:")) {
            return {
              employeeId,
              entryType: value.slice("STATUS:".length),
              countsTowardPostCoverage: !outsidePostEmployeeIds.has(employeeId),
              workDate,
            };
          }
          const shift = shifts.find((item) => item.id === value);
          if (!shift) throw new Error(t("m.ps.15"));
          return {
            employeeId,
            shiftId: shift.id,
            entryType: "WORKING",
            countsTowardPostCoverage: !outsidePostEmployeeIds.has(employeeId),
            workDate,
            ...buildShiftInterval(workDate, shift),
          };
        });
      // Tahrir boshlangan versiya: orada boshqa kishi saqlagan bo'lsa server 409 qaytaradi
      return schedulePlanningApi.saveEntries(planId, entries, params, detail?.updatedAt);
    },
    onSuccess: () => {
      toast.success(t("m.ps.16"));
      qc.invalidateQueries({ queryKey: ["post-schedule-plan"] });
      qc.invalidateQueries({ queryKey: ["post-schedule-plans"] });
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, error?.message || t("m.ps.17")), { duration: 8000 });
      if ((error as { response?: { status?: number } })?.response?.status === 409) {
        qc.invalidateQueries({ queryKey: ["post-schedule-plan"] });
        qc.invalidateQueries({ queryKey: ["post-schedule-plans"] });
      }
    },
  });

  const statusMutation = useMutation({
    mutationFn: async ({ action, reason }: { action: "submit" | "approve" | "reject"; reason?: string }) => {
      if (action === "submit") return schedulePlanningApi.submitPlan(planId, params);
      if (action === "approve") return schedulePlanningApi.approvePlan(planId, params);
      if (!reason?.trim()) throw new Error(t("m.ps.18"));
      return schedulePlanningApi.rejectPlan(planId, reason.trim(), params);
    },
    onSuccess: (result: { leaveConflicts?: { employeeId: string; date: string }[] } | undefined) => {
      toast.success(t("m.ps.19"));
      // Tasdiqlashda ta'tildagi xodim kunlari ish kuniga aylantirilmaydi —
      // post qamrovidagi bo'shliqni rahbar ko'rishi kerak.
      const conflicts = result?.leaveConflicts ?? [];
      if (conflicts.length) {
        const names = new Map<string, string>(
          (detail?.entries ?? []).map((entry: { employeeId: string; employee?: { fullName?: string } }) => [
            entry.employeeId,
            entry.employee?.fullName ?? t("m.ps.20"),
          ]),
        );
        const lines = conflicts
          .slice(0, 5)
          .map((item) => `${names.get(item.employeeId) ?? t("m.ps.20")} — ${dayjs(item.date).format("DD.MM")}`)
          .join(", ");
        toast.error(
          t("m.ps.x.conflict", { n: conflicts.length, lines, more: conflicts.length > 5 ? "…" : "" }),
          { duration: 15000 },
        );
      }
      setRejectPlanOpen(false);
      setRejectPlanReason("");
      qc.invalidateQueries({ queryKey: ["post-schedule-plan"] });
      qc.invalidateQueries({ queryKey: ["post-schedule-plans"] });
    },
    onError: (error) => toast.error(getErrorMessage(error, error?.message || t("m.ps.21"))),
  });

  const reopenPlan = useMutation({
    mutationFn: (reason: string) => schedulePlanningApi.reopenPlan(planId, reason.trim(), params),
    onSuccess: () => {
      toast.success(t("m.ps.22"));
      setReopenPlanOpen(false);
      setReopenPlanReason("");
      qc.invalidateQueries({ queryKey: ["post-schedule-plan"] });
      qc.invalidateQueries({ queryKey: ["post-schedule-plans"] });
    },
    onError: (error) => toast.error(getErrorMessage(error, t("m.ps.23"))),
  });

  const downloadExcel = async () => {
    try {
      const response = await schedulePlanningApi.exportPlan(planId, params);
      downloadBlob(response.data, `post-grafik-${year}-${month}.xlsx`);
    } catch (error) {
      toast.error(getErrorMessage(error, t("m.ps.24")));
    }
  };

  const summary = detail?.summary;
  const targetMinutes = summary?.targetMinutes ?? 0;
  const displayedPlannedMinutes = isNaN(liveCoverage.plannedMinutes)
    ? summary?.plannedMinutes ?? 0
    : liveCoverage.plannedMinutes;
  // Faqat postdan tashqari xodimlar grafigi post normasiga tekshirilmaydi
  // (backend ham shunday: summary.postCoverageRequired)
  const postCoverageRequired = Object.entries(cells).some(([key, value]) => {
    if (!value || canonicalCarryInKeys.has(key)) return false;
    return !outsidePostEmployeeIds.has(key.slice(0, key.indexOf(":")));
  });
  // Bitta post normasi (744/720 soat). Xodim ko'p bo'lsa reja bir necha
  // postga teng bo'ladi; tasdiqlashga faqat to'liq postlar soni bilan yuboriladi.
  const postNormMinutes = summary?.postNormMinutes ?? targetMinutes;
  const norm = postNormBreakdown(displayedPlannedMinutes, postNormMinutes);
  const displayedTargetMinutes = postNormMinutes * Math.max(1, norm.postSlots);
  const displayedRemainingMinutes = Math.max(0, displayedTargetMinutes - displayedPlannedMinutes);
  const outsideEmployeeCount = useMemo(
    () => employees.filter((employee) => outsidePostEmployeeIds.has(employee.id)).length,
    [employees, outsidePostEmployeeIds],
  );
  const postTotals = useMemo(
    () => sumShiftStats(
      Object.entries(liveCoverage.employeeStats)
        .filter(([employeeId]) => !outsidePostEmployeeIds.has(employeeId))
        .map(([, stats]) => stats),
    ),
    [liveCoverage.employeeStats, outsidePostEmployeeIds],
  );
  const outsideTotals = useMemo(
    () => sumShiftStats(
      Object.entries(liveCoverage.employeeStats)
        .filter(([employeeId]) => outsidePostEmployeeIds.has(employeeId))
        .map(([, stats]) => stats),
    ),
    [liveCoverage.employeeStats, outsidePostEmployeeIds],
  );
  const canApprove = PLAN_APPROVER_ROLES.includes(userRole ?? "");
  const canWrite = PLAN_EDITOR_ROLES.includes(userRole ?? "");
  const isDraft = detail?.status === "DRAFT";
  const workflowMessage = isDraft
    ? canWrite
      ? t("m.ps.25")
      : t("m.ps.26")
    : detail?.status === "SUBMITTED"
      ? canApprove
        ? t("m.ps.27")
        : t("m.ps.28")
      : t("m.ps.29");
  const canCreatePlan = !!postId && selectedPost?.isActive && canWrite && !plans.some((plan: any) =>
    ["DRAFT", "SUBMITTED", "APPROVED"].includes(plan.status),
  );

  return (
    <div className="space-y-4">
      <Surface className="p-4">
        <div className="flex flex-wrap items-end gap-2.5">
          <Field label={t("m.ps.30")} className="min-w-52 flex-1 sm:flex-none">
            <Select value={departmentId} onChange={(event) => setDepartmentId(event.target.value)} className="min-w-52">
              {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
            </Select>
          </Field>
          <Field label={t("m.ps.31")} className="min-w-52 flex-1 sm:flex-none">
            <Select value={postId} onChange={(event) => setPostId(event.target.value)} className="min-w-52">
              <option value="">{t("m.ps.32")}</option>
              {posts.map((post: any) => <option key={post.id} value={post.id}>{post.name} — {coverageModeLabel(post)}{post.isActive ? "" : t("m.ps.33")}</option>)}
            </Select>
          </Field>
          {!!plans.length && (
            <Field label={t("m.ps.34")} className="min-w-40">
              <Select aria-label={t("m.ps.35")} value={planId} onChange={(event) => setPlanId(event.target.value)}>
                {plans.map((plan: any) => <option key={plan.id} value={plan.id}>v{plan.version} — {planStatus(plan.status)[0]}</option>)}
              </Select>
            </Field>
          )}
          {canCreatePlan && <Button onClick={() => createPlan.mutate()} loading={createPlan.isPending}><Plus className="h-4 w-4" />{plans.length ? t("m.ps.36") : t("m.ps.37")}</Button>}
          <div className="ml-auto flex flex-wrap items-center gap-1">
            {canWrite && <Button onClick={openCreatePost} variant="ghost" size="sm"><Plus className="h-3.5 w-3.5" />{t("m.ps.38")}</Button>}
            {selectedPost && canWrite && <Button onClick={openEditPost} variant="ghost" size="sm"><Pencil className="h-3.5 w-3.5" />{t("m.ps.39")}</Button>}
            {canWrite && <Button onClick={() => setShiftFormOpen((value) => !value)} variant="ghost" size="sm"><Clock className="h-3.5 w-3.5" />{t("m.ps.40")}</Button>}
            <Button onClick={() => setShowArchivedPosts((value) => !value)} variant="ghost" size="sm"><Archive className="h-3.5 w-3.5" />{showArchivedPosts ? t("m.ps.41") : t("m.ps.42")}</Button>
            {selectedPost && canWrite && (selectedPost.isActive ? (
              <Button onClick={() => setPostConfirmation("archive")} variant="ghost" size="icon" aria-label={t("m.ps.43")} title={t("m.ps.43")}><Archive className="h-4 w-4 text-[var(--warning-strong)]" /></Button>
            ) : (
              <Button onClick={() => postStatus.mutate({ id: selectedPost.id, isActive: true })} loading={postStatus.isPending} variant="success" size="sm"><RotateCcw className="h-3.5 w-3.5" />{t("m.ps.44")}</Button>
            ))}
            {selectedPost && canWrite && <Button onClick={() => setPostConfirmation("delete")} variant="ghost" size="icon" aria-label={t("m.ps.45")} title={t("m.ps.45")}><Trash2 className="h-4 w-4 text-[var(--danger-strong)]" /></Button>}
          </div>
        </div>

        {postFormOpen && <div className="ui-surface-muted mt-3 space-y-3 p-3">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Field label={t("m.ps.46")}><Input value={postName} onChange={(event) => setPostName(event.target.value)} placeholder={t("m.ps.47")} className="text-xs" /></Field>
            <Field label={t("m.ps.48")}><Input value={postCode} onChange={(event) => setPostCode(event.target.value)} placeholder="ONA_VA_BOLA_1" className="text-xs" /></Field>
            <Field label={t("m.ps.49")}><Select value={coverageMode} onChange={(event) => {
              const nextMode = event.target.value as CoverageMode;
              if (coverageMode === "CONTINUOUS_24_7" && nextMode === "DAILY") setDailyCoverageHours("12");
              if (coverageMode === "CONTINUOUS_24_7" && nextMode === "WEEKDAYS") setDailyCoverageHours("8");
              setCoverageMode(nextMode);
            }} className="text-xs">{COVERAGE_MODES.map((mode) => <option key={mode.value} value={mode.value}>{mode.label}</option>)}</Select></Field>
            {coverageMode !== "CONTINUOUS_24_7" && coverageMode !== "CUSTOM_WEEKLY" ? <Field label={t("m.ps.50")}><Input type="number" min="0.5" max="24" step="0.5" value={dailyCoverageHours} onChange={(event) => setDailyCoverageHours(event.target.value)} className="text-xs" /></Field> : <div className="flex min-h-10 items-end"><div className="w-full rounded-xl border border-[var(--brand-soft)] bg-[var(--brand-soft)] px-3 py-2.5 text-xs font-semibold text-[var(--brand-strong)]">{coverageMode === "CONTINUOUS_24_7" ? t("m.ps.51") : t("m.ps.52")}</div></div>}
          </div>
          {coverageMode === "CUSTOM_WEEKLY" && <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {COVERAGE_WEEKDAYS.map((weekday) => <Field key={weekday.index} label={t("m.ps.x.dayHours", { d: weekday.label })}><Input type="number" min="0" max="24" step="0.5" value={weeklyCoverageHours[weekday.index]} onChange={(event) => setWeeklyCoverageHours((current) => current.map((value, index) => index === weekday.index ? event.target.value : value))} className="text-xs" /></Field>)}
          </div>}
          <p className="text-[11px] text-[var(--text-muted)]">{t("m.ps.x.normNote")}</p>
          <div className="flex justify-end gap-2">
            <Button onClick={() => editingPostId ? updatePost.mutate() : createPost.mutate()} loading={createPost.isPending || updatePost.isPending} disabled={!postName.trim() || !postCode.trim() || !coverageFormValid} size="sm">{editingPostId ? t("m.ps.53") : t("m.ps.54")}</Button>
            <Button onClick={closePostForm} variant="ghost" size="icon" aria-label={t("m.ps.55")}><X className="h-4 w-4" /></Button>
          </div>
        </div>}

        {shiftFormOpen && <div className="ui-surface-muted mt-3 grid gap-3 p-3 sm:grid-cols-2 xl:grid-cols-[minmax(12rem,1fr)_10rem_9rem_9rem_auto_auto_auto] xl:items-end">
          <Field label={t("m.ps.56")}><Input value={shiftName} onChange={(event) => setShiftName(event.target.value)} placeholder={t("m.ps.57")} className="text-xs" /></Field>
          <Field label={t("m.ps.58")}><Select value={shiftType} onChange={(event) => setShiftType(event.target.value)} className="text-xs"><option value="DAYTIME">{t("m.ps.59")}</option><option value="NIGHTTIME">{t("m.ps.60")}</option><option value="CUSTOM">{t("m.ps.61")}</option></Select></Field>
          <Field label={t("m.ps.62")}><Input type="time" value={shiftStartTime} onChange={(event) => setShiftStartTime(event.target.value)} className="text-xs" /></Field>
          <Field label={t("m.ps.63")}><Input type="time" value={shiftEndTime} onChange={(event) => setShiftEndTime(event.target.value)} className="text-xs" /></Field>
          <div className="flex min-h-10 items-center justify-center rounded-xl border border-[var(--brand-soft)] bg-[var(--brand-soft)] px-3 text-xs font-semibold text-[var(--brand-strong)]">{t("m.ps.x.shiftHours", { n: calculateShiftHours(shiftStartTime, shiftEndTime) })}</div>
          <Button onClick={() => createShift.mutate()} loading={createShift.isPending} disabled={!shiftName.trim() || !shiftStartTime || !shiftEndTime} size="sm">{t("m.ps.54")}</Button>
          <Button onClick={() => setShiftFormOpen(false)} variant="ghost" size="icon" aria-label={t("m.ps.64")}><X className="h-4 w-4" /></Button>
        </div>}
      </Surface>

      {detail && <>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {[
            [t("m.ps.65"), <span key="st" className={cn("inline-flex rounded-full px-[9px] py-[3px] text-[12px] font-semibold", planStatus(detail.status)[1])}>{planStatus(detail.status)[0]}</span>],
            [
              t("m.ps.x.normOf", { mode: coverageModeLabel(detail) }),
              norm.postSlots > 1
                ? t("m.ps.x.slots", { a: formatMinutes(postNormMinutes), n: norm.postSlots, b: formatMinutes(displayedTargetMinutes) })
                : formatMinutes(postNormMinutes),
            ],
            [
              t("m.ps.66"),
              `${formatMinutes(displayedPlannedMinutes)}${norm.fullPostCount ? t("m.ps.x.full", { n: norm.fullPostCount }) : ""}`,
            ],
            postCoverageRequired
              ? [t("m.ps.67"), displayedRemainingMinutes ? t("m.ps.x.untilPost", { h: formatMinutes(displayedRemainingMinutes), n: norm.postSlots }) : t("m.ps.68")]
              : [t("m.ps.67"), t("m.ps.69")],
            [t("m.ps.70"), t("m.ps.x.outside", { h: formatMinutes(liveCoverage.outsidePlannedMinutes), n: outsideEmployeeCount })],
          ].map(([label, value], k) => <Surface key={String(label)} className="oc-row flex flex-col gap-2 px-4 py-3.5" style={{ animationDelay: `${k * 40}ms` }}><p className="text-[12.5px] font-medium text-[var(--text-muted)]">{label}</p><div className="text-[15px] font-semibold leading-snug tabular-nums text-[var(--text-primary)]">{value}</div></Surface>)}
        </div>

        {postCoverageRequired && norm.fullPostCount > 0 && norm.remainderMinutes > 0 && (
          <div role="status" className="flex gap-2.5 rounded-[14px] bg-[var(--warning-soft)] px-4 py-3 text-[12.5px] leading-relaxed text-[var(--warning-strong)]">
            <TriangleAlert className="mt-0.5 h-4 w-4 flex-none" /><span><span className="font-semibold">{t("m.f7.2", { fullPostCount: norm.fullPostCount, v1: formatMinutes(norm.fullPostCount * postNormMinutes), v2: formatMinutes(norm.remainderMinutes) })}</span>{" "}{t("m.f7.1", { v1: formatMinutes(postNormMinutes), v2: formatMinutes(norm.missingMinutes) })}</span>
          </div>
        )}

        <div className="flex gap-2.5 rounded-[14px] bg-[var(--brand-soft)] px-4 py-3 text-[12.5px] leading-relaxed text-[var(--brand-strong)]">
          <Info className="mt-0.5 h-4 w-4 flex-none" />
          <div className="flex flex-col gap-1">
            <p><span className="font-semibold">{t("m.ps.71")}</span> {workflowMessage}</p>
            <p className="opacity-90">{t("m.ps.72")}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {isDraft && canWrite && <Button onClick={() => savePlan.mutate()} loading={savePlan.isPending} size="sm"><Save className="h-4 w-4" />{t("m.ps.53")}</Button>}
          {isDraft && canWrite && <Button onClick={() => setRotationOpen(true)} variant="secondary" size="sm"><CalendarSync className="h-4 w-4" />{t("m.ps.rot.open")}</Button>}
          {isDraft && canWrite && <Button onClick={() => statusMutation.mutate({ action: "submit" })} loading={statusMutation.isPending} variant="success" size="sm"><Send className="h-4 w-4" />{t("m.ps.73")}</Button>}
          {detail.status === "SUBMITTED" && canApprove && <Button onClick={() => statusMutation.mutate({ action: "approve" })} loading={statusMutation.isPending} variant="success" size="sm"><Check className="h-4 w-4" />{t("m.ps.74")}</Button>}
          {detail.status === "SUBMITTED" && canApprove && <Button onClick={() => setRejectPlanOpen(true)} variant="danger" size="sm">{t("m.ps.75")}</Button>}
          {detail.status === "APPROVED" && canApprove && <Button onClick={() => setReopenPlanOpen(true)} variant="warning" size="sm"><RotateCcw className="h-4 w-4" />{t("m.ps.76")}</Button>}
          <Button onClick={downloadExcel} variant="secondary" size="sm"><Download className="h-4 w-4" />{t("m.ps.77")}</Button>
        </div>

        <Surface className="flex flex-wrap items-center gap-3 px-3.5 py-3">
          <div className="relative min-w-64 flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              value={employeeSearch}
              onChange={(event) => setEmployeeSearch(event.target.value)}
              placeholder={t("m.ps.78")}
              className="!pl-10"
              aria-label={t("m.ps.79")}
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {([
              ["ALL", t("m.ps.80")],
              ["PLANNED", t("m.ps.81")],
              ["UNPLANNED", t("m.ps.82")],
              ["OUTSIDE", t("m.ps.70")],
            ] as const).map(([value, label]) => (
              <button key={value} type="button" aria-pressed={employeeView === value} onClick={() => setEmployeeView(value)}
                className={cn("h-[30px] rounded-full border px-[11px] text-xs font-semibold", employeeView === value ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-card)]" : "border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-soft)]")}>
                {label}
              </button>
            ))}
          </div>
          <span className="ml-auto text-[13px] text-[var(--text-muted)]">{t("m.ps.x.ofEmp", { a: visibleEmployees.length, b: employees.length })}</span>
        </Surface>

        <TableShell>
            <table className="border-collapse text-[11px] min-w-max">
              <thead className="ui-table-head sticky top-0 z-20">
                <tr><th className="ui-table-head sticky left-0 z-30 min-w-56 border border-[var(--border)] p-2 text-left">{t("m.ps.20")}</th>{days.map((day) => {
                  const plannedMinutes = liveCoverage.byDate[day.date] ?? 0;
                  const outsideMinutes = liveCoverage.outsideByDate[day.date] ?? 0;
                  return <th key={day.date} title={`${day.date} — ${day.weekday}`} className={cn("w-20 min-w-20 border border-[var(--border)] p-1", day.carryIn ? "bg-[var(--warning-soft)]" : day.isWeekend && "bg-[var(--danger-soft)] text-[var(--danger-strong)]")}>
                    <span className={cn("block", day.isWeekend && !day.carryIn && "text-[var(--danger-strong)]")}>{day.label}</span>
                    <span className={cn("mt-0.5 block text-[8px] font-bold uppercase", day.isWeekend && !day.carryIn ? "text-[var(--danger-strong)]" : "text-[var(--text-muted)]")}>{day.weekday}</span>
                    {!day.carryIn && <span className={cn("mt-0.5 block font-mono text-[8px]", plannedMinutes ? "text-[var(--brand-strong)]" : "text-[var(--text-muted)]")}>{formatCompactMinutes(plannedMinutes)}</span>}
                    {!day.carryIn && !!outsideMinutes && <span className="mt-0.5 block font-mono text-[7px] text-[var(--text-muted)]">{t("m.lf20.1", { v1: formatCompactMinutes(outsideMinutes) })}</span>}
                  </th>;
                })}
                  <th className="min-w-20 border border-[var(--border)] bg-[var(--warning-soft)] p-1 text-[var(--warning-strong)]">{t("m.ps.59")}<span className="block text-[8px] font-medium">{t("m.ps.83")}</span></th>
                  <th className="min-w-20 border border-[var(--border)] bg-[var(--brand-soft)] p-1 text-[var(--brand-strong)]">{t("m.ps.84")}<span className="block text-[8px] font-medium">{t("m.ps.83")}</span></th>
                  <th className="min-w-16 border border-[var(--border)] p-1">{t("m.ps.85")}</th>
                </tr>
              </thead>
              <tbody>
                {([
                  ["post", employeeSections.post],
                  ["outside", employeeSections.outside],
                ] as const).map(([section, list]) => <Fragment key={section}>
                  {section === "outside" && list.length > 0 && <tr>
                    <td colSpan={days.length + 4} className="sticky left-0 border border-[var(--border)] bg-[var(--bg-soft)] px-3 py-2 text-left text-[11px] font-bold text-[var(--text-primary)]">{t("m.f7.3", { length: list.length })}</td>
                  </tr>}
                  {list.map((employee) => {
                    const rowSignature = days
                      .map((day) => {
                        const key = `${employee.id}:${day.date}`;
                        return `${cells[key] ?? ""}${canonicalCarryInKeys.has(key) ? "*" : ""}`;
                      })
                      .join("|");
                    return <PlanEmployeeRow
                      key={employee.id}
                      employee={employee}
                      days={days}
                      shifts={shifts}
                      shiftsById={shiftsById}
                      cells={cells}
                      liveCoverage={liveCoverage}
                      canonicalCarryInKeys={canonicalCarryInKeys}
                      stats={liveCoverage.employeeStats[employee.id] ?? EMPTY_SHIFT_STATS}
                      outside={outsidePostEmployeeIds.has(employee.id)}
                      editable={isDraft && canWrite}
                      signature={rowSignature}
                      onCellChange={onCellChange}
                      onOutsideChange={onOutsideChange}
                    />;
                  })}
                </Fragment>)}
                {!visibleEmployees.length && <tr><td colSpan={days.length + 4} className="p-8 text-center text-sm text-[var(--text-muted)]">{t("m.ps.86")}</td></tr>}
              </tbody>
              <tfoot>
                <TotalsRow label={t("m.ps.87")} days={days} byDate={liveCoverage.byDate} stats={postTotals} totalMinutes={liveCoverage.plannedMinutes} />
                {liveCoverage.outsidePlannedMinutes > 0 && <TotalsRow label={t("m.ps.88")} days={days} byDate={liveCoverage.outsideByDate} stats={outsideTotals} totalMinutes={liveCoverage.outsidePlannedMinutes} />}
              </tfoot>
            </table>
          <div className="border-t border-[var(--border)] px-4 py-3 text-[11px] text-[var(--text-muted)]"><FileSpreadsheet className="inline h-4 w-4 mr-1" />{t("m.ps.89")}</div>
        </TableShell>

        {detail.status === "APPROVED" && <ScheduleChangePanel detail={detail} employees={employees} targetHospitalId={targetHospitalId} userRole={userRole} />}
      </>}

      {postsLoading && <StatePanel kind="loading" title={t("m.ps.90")} description={t("m.ps.91")} />}
      {!postsLoading && departmentId && !posts.length && <StatePanel title={t("m.ps.92")} description={t("m.ps.93")} icon={FileSpreadsheet} actionLabel={canWrite ? t("m.ps.94") : undefined} onAction={canWrite ? () => setPostFormOpen(true) : undefined} />}
      {selectedPost && !selectedPost.isActive && <div className="flex gap-2.5 rounded-[14px] bg-[var(--warning-soft)] px-4 py-3 text-[13px] text-[var(--warning-strong)]"><Archive className="mt-0.5 h-4 w-4 flex-none" />{t("m.ps.95")}</div>}
      {detailLoading && planId && <StatePanel kind="loading" title={t("m.ps.96")} />}
      {!detailLoading && postId && !plans.length && <StatePanel title={t("m.ps.97")} description={t("m.ps.x.noPlan", { m: month, y: year })} />}

      <ConfirmDialog
        open={postConfirmation === "archive"}
        onClose={() => setPostConfirmation(null)}
        onConfirm={() => selectedPost && postStatus.mutate({ id: selectedPost.id, isActive: false })}
        title={t("m.ps.98")}
        description={t("m.ps.99")}
        confirmLabel={t("m.ps.100")}
        tone="warning"
        loading={postStatus.isPending}
      />
      <ConfirmDialog
        open={postConfirmation === "delete"}
        onClose={() => setPostConfirmation(null)}
        onConfirm={() => selectedPost && deletePost.mutate(selectedPost.id)}
        title={t("m.ps.101")}
        description={t("m.ps.102")}
        confirmLabel={t("m.ps.103")}
        tone="danger"
        loading={deletePost.isPending}
      />
      {rotationOpen && isDraft && canWrite && <RotationFillDialog
        employees={employees.filter((employee) => !outsidePostEmployeeIds.has(employee.id))}
        shifts={shifts}
        cells={cells}
        carryDate={days[0].date}
        monthDates={days.slice(1).map((day) => day.date)}
        canonicalCarryInKeys={canonicalCarryInKeys}
        onClose={() => setRotationOpen(false)}
        onFill={(next) => {
          setCells(next);
          setRotationOpen(false);
          toast.success(t("m.ps.rot.done"));
        }}
      />}
      <PromptDialog
        open={rejectPlanOpen}
        onClose={() => { setRejectPlanOpen(false); setRejectPlanReason(""); }}
        onConfirm={(reason) => statusMutation.mutate({ action: "reject", reason })}
        title={t("m.ps.104")}
        description={t("m.ps.105")}
        label={t("m.ps.106")}
        value={rejectPlanReason}
        onValueChange={setRejectPlanReason}
        placeholder={t("m.ps.107")}
        confirmLabel={t("m.ps.75")}
        tone="danger"
        loading={statusMutation.isPending}
      />
      <PromptDialog
        open={reopenPlanOpen}
        onClose={() => { setReopenPlanOpen(false); setReopenPlanReason(""); }}
        onConfirm={(reason) => reopenPlan.mutate(reason)}
        title={t("m.ps.108")}
        description={t("m.ps.109")}
        label={t("m.ps.110")}
        value={reopenPlanReason}
        onValueChange={setReopenPlanReason}
        placeholder={t("m.ps.111")}
        confirmLabel={t("m.ps.112")}
        tone="warning"
        loading={reopenPlan.isPending}
      />
    </div>
  );
}

type PlanDay = { date: string; label: string; weekday: string; isWeekend: boolean; carryIn: boolean };

type PlanShift = { id: string; name: string; startTime: string; endTime: string; isOvernight?: boolean; type?: string };

type PlanEmployeeRowProps = {
  employee: { id: string; fullName: string; position?: { name?: string } | null };
  days: PlanDay[];
  shifts: PlanShift[];
  shiftsById: Map<string, PlanShift>;
  cells: Record<string, string>;
  liveCoverage: {
    incomingByCell: Record<string, number>;
    sourceParts: Record<string, { sameDay: number; nextDays: number }>;
  };
  canonicalCarryInKeys: Set<string>;
  stats: EmployeeShiftStats;
  outside: boolean;
  editable: boolean;
  /** Shu qatordagi kataklar qiymati — faqat u o'zgarsa qator qayta chiziladi */
  signature: string;
  onCellChange: (key: string, value: string) => void;
  onOutsideChange: (employeeId: string, outside: boolean) => void;
};

function StatsCell({ shifts, minutes, tone }: { shifts: number; minutes: number; tone: "day" | "night" }) {
  return (
    <td className={cn("border border-[var(--border)] p-1 text-center align-middle", tone === "day" ? "bg-[var(--warning-soft)]" : "bg-[var(--brand-soft)]")}>
      <span className="block font-bold text-[var(--text-primary)]">{t("m.ps.x.days", { n: shifts })}</span>
      <span className="block font-mono text-[9px] text-[var(--text-muted)]">{formatCompactMinutes(minutes)}</span>
    </td>
  );
}

/**
 * Bitta xodim qatori. Katakni o'zgartirganda butun jadval (40 × 32 ta
 * select) emas, faqat shu qator qayta chiziladi.
 */
const PlanEmployeeRow = memo(function PlanEmployeeRow({
  employee,
  days,
  shifts,
  shiftsById,
  cells,
  liveCoverage,
  canonicalCarryInKeys,
  stats,
  outside,
  editable,
  onCellChange,
  onOutsideChange,
}: PlanEmployeeRowProps) {
  useT();
  return (
    <tr className="table-row-hover">
      <td className="sticky left-0 z-10 border border-[var(--border)] bg-[var(--bg-card)] p-2">
        <p className="font-semibold text-[var(--text-primary)]">{employee.fullName}</p>
        <p className="text-[9px] text-[var(--text-muted)]">{employee.position?.name}</p>
        <select
          aria-label={t("m.ps.x.group", { name: employee.fullName })}
          value={outside ? "OUTSIDE" : "POST"}
          disabled={!editable}
          onChange={(event) => onOutsideChange(employee.id, event.target.value === "OUTSIDE")}
          className={cn("mt-1 h-6 w-full rounded-md border px-1 text-[9px] font-semibold", outside ? "border-[var(--border)] bg-[var(--bg-soft)] text-[var(--text-primary)]" : "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-strong)]")}
        >
          <option value="POST">{t("m.ps.113")}</option>
          <option value="OUTSIDE">{t("m.ps.70")}</option>
        </select>
      </td>
      {days.map((day) => {
        const key = `${employee.id}:${day.date}`;
        const selectedValue = cells[key] ?? "";
        const selectedShift = shiftsById.get(selectedValue);
        const incomingMinutes = liveCoverage.incomingByCell[key] ?? 0;
        const sourcePart = liveCoverage.sourceParts[key];
        const isCanonicalCarryIn = canonicalCarryInKeys.has(key);
        return <td key={day.date} className={cn("border border-[var(--border)] p-1 align-top", day.carryIn ? "bg-[var(--warning-soft)]" : day.isWeekend && "bg-[var(--danger-soft)]")}>
          <select aria-label={t("m.f7.4", { fullName: employee.fullName, label: day.label })} value={selectedValue} disabled={!editable || isCanonicalCarryIn} onChange={(event) => onCellChange(key, event.target.value)} className="h-8 w-full rounded-lg border border-transparent bg-transparent px-1 text-[10px] text-[var(--text-primary)] hover:border-[var(--border)] focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)] disabled:opacity-70">
            <option value="">—</option>
            {shifts.map((shift) => <option key={shift.id} value={shift.id}>{shift.name} {shift.startTime}-{shift.endTime}</option>)}
            {STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          {selectedShift && (
            <div
              className="mt-0.5 whitespace-nowrap text-center font-mono text-[9px] font-semibold leading-none text-[var(--brand-strong)]"
              title={`${selectedShift.name}: ${selectedShift.startTime}–${selectedShift.endTime}${selectedShift.isOvernight ? t("m.ps.114") : ""}`}
            >
              {selectedShift.startTime}–{selectedShift.endTime}{selectedShift.isOvernight ? <sup className="ml-0.5 text-[7px]">+1</sup> : null}
              {sourcePart && <span className="ml-1 text-[8px] text-[var(--text-muted)]">({formatCompactMinutes(sourcePart.sameDay)}{sourcePart.nextDays ? ` + ${formatCompactMinutes(sourcePart.nextDays)}→` : ""})</span>}
            </div>
          )}
          {!!incomingMinutes && <div className="mt-1 rounded bg-[var(--brand-soft)] px-1 py-0.5 text-center font-mono text-[8px] font-semibold text-[var(--brand-strong)]">{t("m.f7.5", { v1: formatCompactMinutes(incomingMinutes) })}</div>}
          {isCanonicalCarryIn && <div className="mt-1 text-center text-[8px] font-medium text-[var(--warning-strong)]">{t("m.ps.115")}</div>}
        </td>;
      })}
      <StatsCell shifts={stats.dayShifts} minutes={stats.dayMinutes} tone="day" />
      <StatsCell shifts={stats.nightShifts} minutes={stats.nightMinutes} tone="night" />
      <td className="border border-[var(--border)] p-1 text-center align-middle font-bold text-[var(--text-primary)]">{formatCompactMinutes(stats.dayMinutes + stats.nightMinutes)}</td>
    </tr>
  );
}, (previous, next) =>
  previous.signature === next.signature
  && previous.outside === next.outside
  && previous.editable === next.editable
  && previous.employee === next.employee
  && previous.days === next.days
  && previous.shifts === next.shifts
  && previous.shiftsById === next.shiftsById
  && previous.onCellChange === next.onCellChange
  && previous.onOutsideChange === next.onOutsideChange,
);

function TotalsRow({ label, days, byDate, stats, totalMinutes }: { label: string; days: PlanDay[]; byDate: Record<string, number>; stats: EmployeeShiftStats; totalMinutes: number }) {
  useT();
  return (
    <tr className="bg-[var(--bg-card)] font-semibold">
      <td className="sticky left-0 z-10 border border-[var(--border)] bg-[var(--bg-card)] p-2 text-[var(--text-primary)]">{label}</td>
      {days.map((day) => <td key={day.date} className="border border-[var(--border)] p-1 text-center font-mono text-[9px] text-[var(--text-muted)]">{day.carryIn ? "" : formatCompactMinutes(byDate[day.date] ?? 0)}</td>)}
      <StatsCell shifts={stats.dayShifts} minutes={stats.dayMinutes} tone="day" />
      <StatsCell shifts={stats.nightShifts} minutes={stats.nightMinutes} tone="night" />
      <td className="border border-[var(--border)] p-1 text-center font-bold text-[var(--text-primary)]">{formatCompactMinutes(totalMinutes)}</td>
    </tr>
  );
}

function ScheduleChangePanel({ detail, employees, targetHospitalId, userRole }: { detail: any; employees: any[]; targetHospitalId?: string; userRole?: string }) {
  useT();
  const qc = useQueryClient();
  const params = requestParams(targetHospitalId);
  const workingEntries = (detail.entries ?? []).filter((entry: any) => entry.entryType === "WORKING" && !entry.isCarryIn);
  const [type, setType] = useState("SUBSTITUTION");
  const [primaryEntryId, setPrimaryEntryId] = useState(workingEntries[0]?.id ?? "");
  const [replacementEmployeeId, setReplacementEmployeeId] = useState("");
  const [counterpartEntryId, setCounterpartEntryId] = useState("");
  const [absenceEntryType, setAbsenceEntryType] = useState("SICK");
  const [reason, setReason] = useState("");
  const [rejectRequestId, setRejectRequestId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const refresh = () => qc.invalidateQueries({ queryKey: ["post-schedule-plan"] });
  const create = useMutation({
    mutationFn: () => schedulePlanningApi.createChange({
      type,
      primaryEntryId,
      ...(type === "SWAP" && { counterpartEntryId }),
      ...(type === "SUBSTITUTION" && { replacementEmployeeId }),
      ...(type !== "SWAP" && { absenceEntryType }),
      reason,
    }, params),
    onSuccess: () => { toast.success(t("m.ps.116")); setReason(""); refresh(); },
    onError: (error) => toast.error(getErrorMessage(error, t("m.ps.117"))),
  });
  const act = async (action: "accept" | "approve" | "reject", id: string, note?: string) => {
    try {
      if (action === "accept") await schedulePlanningApi.acceptChange(id, params);
      if (action === "approve") await schedulePlanningApi.approveChange(id, params);
      if (action === "reject") {
        if (!note?.trim()) return;
        await schedulePlanningApi.rejectChange(id, note.trim(), params);
      }
      toast.success(t("m.ps.118"));
      setRejectRequestId(null);
      setRejectReason("");
      refresh();
    } catch (error) {
      toast.error(getErrorMessage(error, t("m.ps.21")));
    }
  };

  return <Surface className="space-y-4 p-4">
    <div><h3 className="font-bold">{t("m.ps.119")}</h3><p className="text-xs text-[var(--text-muted)]">{t("m.ps.120")}</p></div>
    <div className="grid gap-2 md:grid-cols-6">
      <Select aria-label={t("m.ps.121")} value={type} onChange={(event) => setType(event.target.value)} className="text-xs"><option value="SUBSTITUTION">{t("m.ps.122")}</option><option value="SWAP">{t("m.ps.123")}</option><option value="ABSENCE">{t("m.ps.124")}</option></Select>
      <Select aria-label={t("m.ps.125")} value={primaryEntryId} onChange={(event) => setPrimaryEntryId(event.target.value)} className="text-xs"><option value="">{t("m.ps.125")}</option>{workingEntries.map((entry: any) => <option key={entry.id} value={entry.id}>{entry.employee.fullName} — {dayjs(entry.workDate).format("DD.MM")}</option>)}</Select>
      {type === "SUBSTITUTION" && <Select aria-label={t("m.ps.126")} value={replacementEmployeeId} onChange={(event) => setReplacementEmployeeId(event.target.value)} className="text-xs"><option value="">{t("m.ps.126")}</option>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.fullName}</option>)}</Select>}
      {type === "SWAP" && <Select aria-label={t("m.ps.127")} value={counterpartEntryId} onChange={(event) => setCounterpartEntryId(event.target.value)} className="text-xs"><option value="">{t("m.ps.127")}</option>{workingEntries.filter((entry: any) => entry.id !== primaryEntryId).map((entry: any) => <option key={entry.id} value={entry.id}>{entry.employee.fullName} — {dayjs(entry.workDate).format("DD.MM")}</option>)}</Select>}
      {type === "ABSENCE" && <div className="hidden md:block" />}
      {type !== "SWAP" ? <Select aria-label={t("m.ps.128")} value={absenceEntryType} onChange={(event) => setAbsenceEntryType(event.target.value)} className="text-xs"><option value="SICK">{t("m.ps.129")}</option><option value="DAY_OFF">{t("m.ps.130")}</option><option value="VACATION">{t("m.ps.131")}</option><option value="MATERNITY_LEAVE">{t("m.ps.132")}</option><option value="TRAINING">{t("m.ps.133")}</option><option value="OTHER_ABSENCE">{t("m.ps.134")}</option></Select> : <div className="hidden md:block" />}
      <Input value={reason} onChange={(event) => setReason(event.target.value)} placeholder={t("m.ps.135")} className="text-xs" />
      <Button onClick={() => create.mutate()} loading={create.isPending} disabled={!primaryEntryId || !reason.trim() || (type === "SUBSTITUTION" && !replacementEmployeeId) || (type === "SWAP" && !counterpartEntryId)} size="sm">{t("m.ps.136")}</Button>
    </div>
    <div className="space-y-2">
      {(detail.changeRequests ?? []).map((request: any) => <div key={request.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-[var(--bg-soft)] dark:bg-white/[0.03] p-3 text-xs">
        <span className="font-semibold">{request.type}</span><span>{request.primaryEntry.employee.fullName}</span><span className="text-[var(--text-muted)]">{request.reason}</span><span className="ml-auto rounded-full bg-[var(--bg-soft)] dark:bg-white/10 px-2 py-1 font-semibold">{request.status}</span>
        {request.status === "REQUESTED" && <Button onClick={() => act("accept", request.id)} variant="secondary" size="sm">{t("m.ps.137")}</Button>}
        {["REQUESTED", "ACCEPTED"].includes(request.status) && PLAN_APPROVER_ROLES.includes(userRole ?? "") && <><Button onClick={() => act("approve", request.id)} variant="success" size="sm">{t("m.ps.74")}</Button><Button onClick={() => setRejectRequestId(request.id)} variant="danger" size="sm">{t("m.ps.75")}</Button></>}
      </div>)}
    </div>
    <PromptDialog
      open={Boolean(rejectRequestId)}
      onClose={() => { setRejectRequestId(null); setRejectReason(""); }}
      onConfirm={(note) => rejectRequestId && act("reject", rejectRequestId, note)}
      title={t("m.ps.138")}
      description={t("m.ps.139")}
      label={t("m.ps.106")}
      value={rejectReason}
      onValueChange={setRejectReason}
      placeholder={t("m.ps.107")}
      confirmLabel={t("m.ps.75")}
      tone="danger"
    />
  </Surface>;
}
