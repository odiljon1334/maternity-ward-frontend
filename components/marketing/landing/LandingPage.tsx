"use client";

import { useEffect } from "react";
import { leadsApi } from "@/lib/api";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { LandingMarkup } from "./LandingMarkup";
import { startLandingScenes } from "./landing-scenes";
import { spxRootClass } from "./fonts";
import "./landing.css";

export function LandingPage() {
  useEffect(() => {
    // Avvalgi tashrifda tarmoq xatosi sabab yuborilmay qolgan leadni qayta yuborish
    void leadsApi.flushPending();
    return startLandingScenes();
  }, []);

  return (
    <>
      <div className={spxRootClass}>
        <LandingMarkup />
      </div>
      {/* footer .spx tashqarisida — landing CSS reseti Tailwind klasslariga tegmasin */}
      <MarketingFooter />
    </>
  );
}
