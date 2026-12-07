"use client";
import AgentChat from "@/components/agent/AgentChat";
import { Topbar } from "@/components/layout/Topbar";

export default function AgentPage() {
  return (
    <div className="min-h-screen">
      <Topbar title="AI Agent" subtitle="Davomat, maosh va grafik bo‘yicha savollaringizga javob beradi" />
      <div className="mx-auto max-w-[1000px] p-4 lg:p-6">
        <AgentChat />
      </div>
    </div>
  );
}
