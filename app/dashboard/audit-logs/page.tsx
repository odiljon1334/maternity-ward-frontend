"use client";
import { t, useT } from "@/lib/i18n";
import { DashboardFrame } from "@/components/panel/views/DashboardFrame";
import { AuditView } from "@/components/panel/views/AuditView";

export default function AuditLogsPage() {
  useT();
  return <DashboardFrame title={t("m.h5.1")} subtitle={t("m.h5.2")}><AuditView /></DashboardFrame>;
}
