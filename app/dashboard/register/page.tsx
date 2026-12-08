"use client";
import { t, useT } from "@/lib/i18n";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/auth";
import { DashboardFrame } from "@/components/panel/views/DashboardFrame";
import { NewAccountView } from "@/components/panel/views/NewAccountView";

export default function DashboardRegisterPage() {
  useT();
  const router = useRouter();
  const role = useAuthStore((s) => s.user?.role);
  useEffect(() => { if (role && role !== "SUPER_ADMIN") router.replace("/dashboard"); }, [role, router]);
  if (role !== "SUPER_ADMIN") return null;
  return <DashboardFrame title={t("m.h6.1")} subtitle={t("m.h6.2")}><NewAccountView backHref={null} /></DashboardFrame>;
}
