"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/layout/Sidebar";
import { BottomNav } from "@/components/layout/BottomNav";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";
import { PushNotificationBanner } from "@/components/pwa/PushNotificationBanner";
import { EmailVerificationReminder } from "@/components/dashboard/EmailVerificationReminder";
import { useAuthStore } from "@/stores/auth";
import { MobileMenuContext } from "@/contexts/mobile-menu";
import { ConfirmationProvider } from "@/components/ui";
import { LiveLocationTracker } from "@/components/location/LiveLocationTracker";
import { PermissionsSetup, SETUP_KEY } from "@/components/employee/PermissionsSetup";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router   = useRouter();
  const user     = useAuthStore((s) => s.user);
  const [hydrated, setHydrated]     = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  // Xodim birinchi kirishda ruxsatlar ekranini ko'radi (mobil ilovadagidek)
  const [setupDone, setSetupDone] = useState(true);
  useEffect(() => {
    try { setSetupDone(!!localStorage.getItem(SETUP_KEY)); } catch { /* xususiy rejim */ }
  }, []);

  useEffect(() => {
    const unsub = useAuthStore.persist.onFinishHydration(() => setHydrated(true));
    if (useAuthStore.persist.hasHydrated()) setHydrated(true);
    return () => unsub();
  }, []);

  useEffect(() => {
    if (hydrated && !user) router.replace("/login");
  }, [hydrated, user, router]);

  if (!hydrated || !user) return null;

  if (user.role === "EMPLOYEE" && !setupDone) {
    return (
      <div className="h-[100dvh] overflow-y-auto bg-[var(--bg-primary)] font-ui">
        <PermissionsSetup mode="onboarding" onDone={() => {
          try { localStorage.setItem(SETUP_KEY, "1"); } catch { /* xususiy rejim */ }
          setSetupDone(true);
        }} />
      </div>
    );
  }

  return (
    <MobileMenuContext.Provider value={{
      open: mobileOpen,
      toggle: () => setMobileOpen((v) => !v),
      close: () => setMobileOpen(false),
    }}>
      <ConfirmationProvider>
      {/* 100dvh: iOS Safari'da 100vh manzil satri ortidagi joyni ham o'z ichiga oladi — pastki menyu yashirinib qolardi */}
      {/* font-ui: dashboard yangi dizayn shrifti (Onest); marketing sahifalari Inter'da qoladi */}
      <div className="relative flex h-screen supports-[height:100dvh]:h-[100dvh] overflow-hidden bg-[var(--bg-primary)] font-ui">
        <Sidebar />
        {/*
          ⚠️ Bu yerda `z-10` BO'LMASLIGI kerak.

          `position: relative` + `z-index` birgalikda STACKING CONTEXT yaratadi.
          Natijada sahifa ichidagi modal oynalarning `z-50` qiymati shu kontekst
          ichida qamalib qolardi, BottomNav esa (main ning ukasi, `z-40`)
          main ning `z-10` idan yuqori bo'lib, modal tugmalari ustiga chizilardi.
          Mobilda "Qo'shish"/"Bekor" bosilganda Grafik sahifasiga o'tib ketishining
          sababi shu edi.

          `relative` z-index'siz stacking context yaratmaydi — modallar endi
          to'g'ridan-to'g'ri BottomNav bilan solishtiriladi va ustida turadi.
        */}
        <main
          className={
            // Xodim menyusida markaziy tugma bar ustidan ~32px ko'tariladi
            user.role === "EMPLOYEE"
              ? "relative flex-1 overflow-y-auto min-w-0 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:pb-0"
              : "relative flex-1 overflow-y-auto min-w-0 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:pb-0"
          }
        >
          <EmailVerificationReminder />
          {children}
        </main>
        <BottomNav />
        <InstallPrompt />
        <PushNotificationBanner />
        <LiveLocationTracker />
      </div>
      </ConfirmationProvider>
    </MobileMenuContext.Provider>
  );
}
