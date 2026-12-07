"use client";
import { DashboardFrame } from "@/components/panel/views/DashboardFrame";
import { TelegramView } from "@/components/panel/views/TelegramView";

export default function TelegramPage() {
  return <DashboardFrame title="Telegram" subtitle="Muassasalar bot ulanishlari va ommaviy xabar"><TelegramView /></DashboardFrame>;
}
