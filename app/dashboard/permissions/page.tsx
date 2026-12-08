"use client";
import { useRouter } from "next/navigation";
import { PermissionsSetup } from "@/components/employee/PermissionsSetup";

export default function PermissionsPage() {
  const router = useRouter();
  return <PermissionsSetup mode="settings" onBack={() => router.push("/dashboard/more")} />;
}
