"use client";
import { DashboardFrame } from "@/components/panel/views/DashboardFrame";
import { AuditView } from "@/components/panel/views/AuditView";

export default function AuditLogsPage() {
  return <DashboardFrame title="Audit log" subtitle="Platformadagi barcha muhim amallar tarixi · Asia/Tashkent vaqti"><AuditView /></DashboardFrame>;
}
