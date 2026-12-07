"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/auth";
import { DashboardFrame } from "@/components/panel/views/DashboardFrame";
import { NewAccountView } from "@/components/panel/views/NewAccountView";

export default function DashboardRegisterPage() {
  const router = useRouter();
  const role = useAuthStore((s) => s.user?.role);
  useEffect(() => { if (role && role !== "SUPER_ADMIN") router.replace("/dashboard"); }, [role, router]);
  if (role !== "SUPER_ADMIN") return null;
  return <DashboardFrame title="Yangi hisob yaratish" subtitle="Faqat Super Admin"><NewAccountView backHref={null} /></DashboardFrame>;
}
