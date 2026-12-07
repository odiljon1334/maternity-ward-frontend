"use client";
import { DashboardFrame } from "@/components/panel/views/DashboardFrame";
import { PaymentsView } from "@/components/panel/views/PaymentsView";

export default function PaymentsPage() {
  return <DashboardFrame title="To‘lovlar va qarzdorlik" subtitle="Muassasalar obuna to‘lovlari"><PaymentsView /></DashboardFrame>;
}
