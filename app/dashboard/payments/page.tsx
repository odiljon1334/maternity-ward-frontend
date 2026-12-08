"use client";
import { t, useT } from "@/lib/i18n";
import { DashboardFrame } from "@/components/panel/views/DashboardFrame";
import { PaymentsView } from "@/components/panel/views/PaymentsView";

export default function PaymentsPage() {
  useT();
  return <DashboardFrame title={t("m.h4.1")} subtitle={t("m.h4.2")}><PaymentsView /></DashboardFrame>;
}
