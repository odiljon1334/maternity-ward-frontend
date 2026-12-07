"use client";
import { Topbar } from "@/components/layout/Topbar";

// Panel sahifalarini tashkilot paneli (dashboard qobig'i) ichida ko'rsatish uchun ramka
export function DashboardFrame({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <Topbar title={title} subtitle={subtitle} />
      <div className="mx-auto flex max-w-[1600px] flex-col gap-[18px] p-4 lg:p-6">{children}</div>
    </div>
  );
}
