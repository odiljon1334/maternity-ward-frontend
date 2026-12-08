"use client";
import { t, useT } from "@/lib/i18n";
import { DashboardFrame } from "@/components/panel/views/DashboardFrame";
import { TelegramView } from "@/components/panel/views/TelegramView";

export default function TelegramPage() {
  useT();
  return <DashboardFrame title="Telegram" subtitle={t("m.g12.1")}><TelegramView /></DashboardFrame>;
}
