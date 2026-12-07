"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

// To'lovlar endi faqat Superadmin panelida (/panel/payments)
export default function PaymentsRedirect() {
  const router = useRouter();
  useEffect(() => { router.replace("/panel/payments"); }, [router]);
  return null;
}
