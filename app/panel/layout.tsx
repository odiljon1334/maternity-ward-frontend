"use client";
import { useEffect, useLayoutEffect, useState } from "react";
import { lockLocale } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/auth";
import { PanelShell } from "@/components/panel/PanelShell";
import { ConfirmationProvider } from "@/components/ui";

/**
 * /panel — Superadmin boshqaruv paneli (Reja.md, FAZA 5).
 *
 * Odiljon bilan kelishilganidek (2026-09-19), bu ALOHIDA subdomain
 * (admin.clinicuk24.com) emas — xuddi shu loyiha ichida, oddiy
 * /panel yo'li orqali, login/parol bilan kiriladigan bo'lim. Himoya
 * ikki qatlamli:
 *   1. `middleware.ts` — /panel PUBLIC_PATHS'da yo'q, shuning uchun
 *      auth_token cookie bo'lmasa /login'ga qaytaradi (mavjud mexanizm,
 *      o'zgartirish shart emas edi).
 *   2. Shu layout — token bor-yo'qligidan tashqari, rolni ham
 *      tekshiradi.
 *
 * ⚠️ 2026-09-19'da qattiqlashtirildi: /panel endi FAQAT SUPER_ADMIN
 * uchun (Odiljonning aniq talabi — "Superadmin kirgan panelga
 * assistant admin kira olmaydi"). ASSISTANT_ADMIN endi bu yerga
 * kirmaydi — ular o'zlariga biriktirilgan shifoxonalar bilan mavjud
 * /dashboard/hospitals sahifasida ishlaydi (Reja.md'da tafsilot bor).
 */

const ALLOWED_ROLES = ["SUPER_ADMIN"];

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const [hydrated, setHydrated] = useState(false);
  // Panel faqat o'zbekcha: tarjima qilingan umumiy komponentlar ham shu yerda uz'da chiqadi
  useLayoutEffect(() => lockLocale("uz"), []);

  useEffect(() => {
    const unsub = useAuthStore.persist.onFinishHydration(() => setHydrated(true));
    if (useAuthStore.persist.hasHydrated()) setHydrated(true);
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (user && !ALLOWED_ROLES.includes(user.role)) {
      router.replace("/dashboard");
    }
  }, [hydrated, user, router]);

  const authorized = !!user && ALLOWED_ROLES.includes(user.role);
  if (!hydrated || !authorized) return null;

  // Panel sahifalari (masalan Muassasalar — bloklashni tasdiqlash)
  // useConfirmation ishlatadi; provider dashboard layout'ida bo'lgani kabi
  // bu yerda ham bo'lishi shart, aks holda sahifa xato bilan yiqiladi.
  return (
    <ConfirmationProvider>
      <PanelShell>{children}</PanelShell>
    </ConfirmationProvider>
  );
}
