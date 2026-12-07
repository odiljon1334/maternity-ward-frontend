"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Yangi hisob yaratish endi Superadmin panelida (/dashboard/register)
export default function RegisterRedirect() {
  const router = useRouter();
  useEffect(() => { router.replace("/dashboard/register"); }, [router]);
  return null;
}
