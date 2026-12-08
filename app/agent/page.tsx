"use client";
import { t, useT } from "@/lib/i18n";
import AgentChat from "@/components/agent/AgentChat";
import { Topbar } from "@/components/layout/Topbar";

export default function AgentPage() {
  useT();
  return (
    <div className="min-h-screen">
      <Topbar title={t("m.h10.1")} subtitle={t("m.h10.2")} />
      <div className="mx-auto max-w-[1000px] p-4 lg:p-6">
        <AgentChat />
      </div>
    </div>
  );
}
