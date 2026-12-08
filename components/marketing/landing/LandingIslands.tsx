"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useAppManifest, sizeMb } from "@/lib/app-release";
import { APP_PAGE_PATH } from "@/lib/contacts";
import { CommercialProposalModal } from "@/components/marketing/CommercialProposalModal";

/** APK tugmasi: manifest bo'lsa — to'g'ridan-to'g'ri fayl, aks holda /ilova sahifasi */
export function ApkButton() {
  const m = useAppManifest();
  const latest = m.status === "ready" ? m.data?.latest : undefined;
  return (
    <a
      className="btn-solid"
      href={latest?.url ?? APP_PAGE_PATH}
      {...(latest ? { download: "" } : {})}
    >
      ⬇ Android uchun yuklab olish (APK)
      {latest ? ` · v${latest.version} · ${sizeMb(latest.size)}` : ""}
    </a>
  );
}

/** Kalkulyatordagi joriy qiymatlar bilan direktor uchun tijorat taklifi */
export function ProposalButton() {
  const [data, setData] = useState<null | {
    employees: number;
    salary: number;
    lostMinutes: number;
    monthlyLoss: number;
    savings: number;
  }>(null);

  const open = () => {
    const d = document.getElementById("roi")?.dataset ?? {};
    setData({
      employees: Number(d.employees) || 50,
      salary: Number(d.salary) || 4_500_000,
      lostMinutes: Number(d.minutes) || 18,
      monthlyLoss: Number(d.loss) || 0,
      savings: Number(d.savings) || 0,
    });
  };

  return (
    <>
      <button type="button" className="btn-ghost" onClick={open}>
        Direktor uchun tijorat taklifi (PDF)
      </button>
      {/* .spx ichidagi CSS reset modalni buzmasligi uchun body'ga chiqariladi */}
      {data &&
        createPortal(
        <CommercialProposalModal
          key={`${data.employees}-${data.monthlyLoss}`}
          isOpen
          onClose={() => setData(null)}
          initialData={data}
        />,
          document.body,
        )}
    </>
  );
}
