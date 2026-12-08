import type { Metadata } from "next";
import Link from "next/link";
import { spxRootClass } from "@/components/marketing/landing/fonts";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { BoshlashForm } from "./BoshlashForm";
import "@/components/marketing/landing/landing.css";
import "./boshlash.css";

export const metadata: Metadata = {
  title: "14 kunlik bepul sinov yoki demo — StaffPlusPRO",
  description:
    "Ariza qoldiring: menejer kabinetingizni ochib beradi yoki tizimni 20 daqiqada jonli ko'rsatadi. 1–50 xodim — 600 000 so'm/oy.",
};

export default function BoshlashPage() {
  return (
    <>
      <div className={spxRootClass}>
        <header className="hero" style={{ paddingBottom: 0 }}>
          <div className="beams" aria-hidden>
            <div className="beam" />
            <div className="beam" />
            <div className="beam" />
          </div>
          <nav className="top">
            <Link className="l" href="/">← Bosh sahifa</Link>
            <Link className="mark" href="/" aria-label="StaffPlusPRO bosh sahifa">S+</Link>
            <span className="r">
              <Link href="/login">Kirish</Link>
            </span>
          </nav>
        </header>
        <BoshlashForm />
      </div>
      <MarketingFooter />
    </>
  );
}
