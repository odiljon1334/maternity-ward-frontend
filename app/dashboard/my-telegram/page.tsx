"use client";
import { useT } from "@/lib/i18n";
import { EmployeeScreen } from "@/components/employee/EmployeeScreen";
import { TelegramLinkCard } from "@/components/employee/TelegramLinkCard";

export default function MyTelegramPage() {
  const t = useT();
  return (
    <EmployeeScreen title={t("more.telegram")} subtitle={t("more.telegramSub")} backHref="/dashboard/more">
      <TelegramLinkCard />
    </EmployeeScreen>
  );
}
