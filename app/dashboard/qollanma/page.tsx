"use client";
import Link from "next/link";
import { ArrowRight, Lightbulb } from "lucide-react";
import { Topbar } from "@/components/layout/Topbar";
import { useT, type PlainKey } from "@/lib/i18n";

/** Faqat videosi tayyor darslar. Havola: /dashboard/qollanma#<id>; fayllar: public/media/qollanma/<id>.{mp4,jpg,vtt} */
const LESSONS: { id: string; time: string; title: PlainKey; steps: PlainKey[]; tip?: PlainKey; href: string; open: PlainKey }[] = [
  {
    id: "xodim-qoshish", time: "0:59", title: "m.gd.add.title",
    steps: ["m.gd.add.1", "m.gd.add.2", "m.gd.add.3", "m.gd.add.4", "m.gd.add.5", "m.gd.add.6"],
    tip: "m.gd.add.tip", href: "/dashboard/employees", open: "m.gd.open",
  },
  {
    id: "rasm-yuklash", time: "1:24", title: "m.gd.ph.title",
    steps: ["m.gd.ph.1", "m.gd.ph.2", "m.gd.ph.3", "m.gd.ph.4", "m.gd.ph.5"],
    tip: "m.gd.ph.tip", href: "/dashboard/employees", open: "m.gd.open",
  },
  {
    id: "tahrirlash", time: "0:56", title: "m.gd.ed.title",
    steps: ["m.gd.ed.1", "m.gd.ed.2", "m.gd.ed.3", "m.gd.ed.4", "m.gd.ed.5", "m.gd.ed.6"],
    tip: "m.gd.ed.tip", href: "/dashboard/employees", open: "m.gd.open",
  },
  {
    id: "boshatish", time: "0:57", title: "m.gd.fr.title",
    steps: ["m.gd.fr.1", "m.gd.fr.2", "m.gd.fr.3", "m.gd.fr.4", "m.gd.fr.5", "m.gd.fr.6"],
    tip: "m.gd.fr.tip", href: "/dashboard/employees", open: "m.gd.open",
  },
];

export default function GuidePage() {
  const t = useT();
  return (
    <div className="min-h-screen">
      <Topbar title={t("m.gd.title")} subtitle={t("m.gd.subtitle")} />
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 p-4 lg:p-6">
        {LESSONS.map((l, i) => {
          const file = `/media/qollanma/${l.id}`;
          return (
            <section key={l.id} id={l.id} className="card oc-row grid scroll-mt-24 gap-5 !p-4 lg:grid-cols-[minmax(0,1.9fr)_minmax(300px,1fr)] lg:!p-5">
              <video controls playsInline preload="none" poster={`${file}.jpg`} aria-label={t(l.title)}
                className="aspect-video w-full self-start rounded-[16px] bg-black">
                <source src={`${file}.mp4`} type="video/mp4" />
                <track kind="captions" src={`${file}.vtt`} srcLang="uz" label="O‘zbekcha" default />
              </video>
              <div className="flex flex-col gap-3.5">
                <div>
                  <small className="text-xs font-semibold text-[var(--brand-strong)]">{t("m.gd.lesson", { n: i + 1, time: l.time })}</small>
                  <h2 className="text-lg font-semibold text-[var(--text-primary)]">{t(l.title)}</h2>
                </div>
                <ol className="flex flex-col gap-2.5">
                  {l.steps.map((s, k) => (
                    <li key={s} className="flex gap-3 text-[13.5px] leading-[1.55] text-[var(--text-primary)]">
                      <span className="grid h-6 w-6 flex-none place-items-center rounded-full bg-[var(--brand-soft)] text-xs font-bold text-[var(--brand-strong)]">{k + 1}</span>
                      <span>{t(s)}</span>
                    </li>
                  ))}
                </ol>
                {l.tip && (
                  <p className="flex gap-2.5 rounded-[14px] bg-[var(--warning-soft)] p-3 text-[13px] leading-normal text-[var(--warning-strong)]">
                    <Lightbulb className="mt-0.5 h-4 w-4 flex-none" />{t(l.tip)}
                  </p>
                )}
                <Link href={l.href} className="btn-secondary inline-flex w-fit items-center gap-1.5 px-4 py-2 text-[13px] font-semibold">
                  {t(l.open)}<ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
