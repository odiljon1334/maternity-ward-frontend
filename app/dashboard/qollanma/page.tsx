"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, CircleCheck, Lightbulb, RotateCcw } from "lucide-react";
import { Topbar } from "@/components/layout/Topbar";
import { useT, type PlainKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";

/** Faqat videosi tayyor darslar. Havola: /dashboard/qollanma#<id>; fayllar: public/media/qollanma/<id>.{mp4,jpg,vtt} */
const ALL: { id: string; group: PlainKey; time: string; title: PlainKey; steps: PlainKey[]; tip?: PlainKey; href: string; open: PlainKey }[] = [
  {
    id: "xodim-qoshish", group: "m.grp.staff", time: "0:59", title: "m.gd.add.title",
    steps: ["m.gd.add.1", "m.gd.add.2", "m.gd.add.3", "m.gd.add.4", "m.gd.add.5", "m.gd.add.6"],
    tip: "m.gd.add.tip", href: "/dashboard/employees", open: "m.gd.open",
  },
  {
    id: "rasm-yuklash", group: "m.grp.staff", time: "1:24", title: "m.gd.ph.title",
    steps: ["m.gd.ph.1", "m.gd.ph.2", "m.gd.ph.3", "m.gd.ph.4", "m.gd.ph.5"],
    tip: "m.gd.ph.tip", href: "/dashboard/employees", open: "m.gd.open",
  },
  {
    id: "tahrirlash", group: "m.grp.staff", time: "0:56", title: "m.gd.ed.title",
    steps: ["m.gd.ed.1", "m.gd.ed.2", "m.gd.ed.3", "m.gd.ed.4", "m.gd.ed.5", "m.gd.ed.6"],
    tip: "m.gd.ed.tip", href: "/dashboard/employees", open: "m.gd.open",
  },
  {
    id: "boshatish", group: "m.grp.staff", time: "0:57", title: "m.gd.fr.title",
    steps: ["m.gd.fr.1", "m.gd.fr.2", "m.gd.fr.3", "m.gd.fr.4", "m.gd.fr.5", "m.gd.fr.6"],
    tip: "m.gd.fr.tip", href: "/dashboard/employees", open: "m.gd.open",
  },
  {
    id: "oddiy-grafik", group: "m.grp.time", time: "1:09", title: "m.gd.sch.title",
    steps: ["m.gd.sch.1", "m.gd.sch.2", "m.gd.sch.3", "m.gd.sch.4", "m.gd.sch.5", "m.gd.sch.6"],
    tip: "m.gd.sch.tip", href: "/dashboard/schedules", open: "m.gd.sch.open",
  },
  {
    id: "post-grafik", group: "m.grp.time", time: "1:28", title: "m.gd.post.title",
    steps: ["m.gd.post.1", "m.gd.post.2", "m.gd.post.3", "m.gd.post.4", "m.gd.post.5", "m.gd.post.6", "m.gd.post.7"],
    tip: "m.gd.post.tip", href: "/dashboard/schedules", open: "m.gd.sch.open",
  },
  {
    id: "smena-almashish", group: "m.grp.time", time: "0:58", title: "m.gd.swap.title",
    steps: ["m.gd.swap.1", "m.gd.swap.2", "m.gd.swap.3", "m.gd.swap.4", "m.gd.swap.5", "m.gd.swap.6", "m.gd.swap.7"],
    tip: "m.gd.swap.tip", href: "/dashboard/shift-swaps", open: "m.gd.swap.open",
  },
  {
    id: "davomat", group: "m.grp.time", time: "1:03", title: "m.gd.att.title",
    steps: ["m.gd.att.1", "m.gd.att.2", "m.gd.att.3", "m.gd.att.4", "m.gd.att.5", "m.gd.att.6", "m.gd.att.7"],
    tip: "m.gd.att.tip", href: "/dashboard/attendance", open: "m.gd.att.open",
  },
  {
    id: "tatil", group: "m.grp.time", time: "0:57", title: "m.gd.leave.title",
    steps: ["m.gd.leave.1", "m.gd.leave.2", "m.gd.leave.3", "m.gd.leave.4", "m.gd.leave.5", "m.gd.leave.6", "m.gd.leave.7"],
    tip: "m.gd.leave.tip", href: "/dashboard/leaves", open: "m.gd.leave.open",
  },
  {
    id: "maosh", group: "m.grp.finance", time: "1:09", title: "m.gd.pay.title",
    steps: ["m.gd.pay.1", "m.gd.pay.2", "m.gd.pay.3", "m.gd.pay.4", "m.gd.pay.5", "m.gd.pay.6", "m.gd.pay.7", "m.gd.pay.8"],
    tip: "m.gd.pay.tip", href: "/dashboard/payroll", open: "m.gd.pay.open",
  },
  {
    id: "tabel", group: "m.grp.finance", time: "0:57", title: "m.gd.rep.title",
    steps: ["m.gd.rep.1", "m.gd.rep.2", "m.gd.rep.3", "m.gd.rep.4", "m.gd.rep.5", "m.gd.rep.6", "m.gd.rep.7"],
    tip: "m.gd.rep.tip", href: "/dashboard/reports", open: "m.gd.rep.open",
  },
  {
    id: "kelish-ketish", group: "m.gd.ci.group", time: "1:01", title: "m.gd.ci.title",
    steps: ["m.gd.ci.1", "m.gd.ci.2", "m.gd.ci.3", "m.gd.ci.4", "m.gd.ci.5", "m.gd.ci.6"],
    tip: "m.gd.ci.tip", href: "/dashboard/my-checkin", open: "m.gd.ci.open",
  },
  {
    id: "grafik-sorovlar", group: "m.gd.ci.group", time: "1:00", title: "m.gd.my.title",
    steps: ["m.gd.my.1", "m.gd.my.2", "m.gd.my.3", "m.gd.my.4", "m.gd.my.5", "m.gd.my.6"],
    tip: "m.gd.my.tip", href: "/dashboard/my-schedule", open: "m.gd.my.open",
  },
];

const SEEN_KEY = "sp.guide.seen";

export default function GuidePage() {
  const t = useT();
  const isEmployee = useAuthStore((s) => s.user?.role === "EMPLOYEE");
  // Xodim faqat o'ziga tegishli darslarni ko'radi
  const LESSONS = isEmployee ? ALL.filter((l) => l.group === "m.gd.ci.group") : ALL;
  const [id, setId] = useState(LESSONS[0].id);
  const [seen, setSeen] = useState<string[]>([]);
  const [ended, setEnded] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const fromHash = () => {
      const h = window.location.hash.slice(1);
      if (ALL.some((l) => l.id === h)) { setId(h); setEnded(false); }
    };
    fromHash();
    try { const s = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]"); if (Array.isArray(s)) setSeen(s); } catch { /* buzuq yoki xususiy rejim */ }
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  const index = Math.max(0, LESSONS.findIndex((l) => l.id === id));
  const lesson = LESSONS[index];
  const next = LESSONS[index + 1];
  const file = `/media/qollanma/${lesson.id}`;
  const groups = Array.from(new Set(LESSONS.map((l) => l.group)));

  const open = (to: string) => {
    setId(to); setEnded(false);
    window.history.replaceState(null, "", `#${to}`);
    top.current?.scrollIntoView({ block: "start" });
  };
  const finish = () => {
    setEnded(true);
    const all = Array.from(new Set([...seen, lesson.id]));
    setSeen(all);
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(all)); } catch { /* xususiy rejim */ }
  };

  return (
    <div className="min-h-screen">
      <Topbar title={t("m.gd.title")} subtitle={t("m.gd.subtitle")} />
      <div ref={top} className="mx-auto grid max-w-[1600px] scroll-mt-4 items-start gap-4 p-4 xl:grid-cols-[minmax(0,1fr)_360px] lg:p-6">
        <section className="card oc-row flex flex-col gap-4 !p-4 lg:!p-5">
          <div className="relative overflow-hidden rounded-[16px] bg-black">
            <video key={lesson.id} ref={video} controls playsInline preload="none" poster={`${file}.jpg`} aria-label={t(lesson.title)}
              onEnded={finish} onPlay={() => setEnded(false)} className="aspect-video w-full">
              <source src={`${file}.mp4`} type="video/mp4" />
              <track kind="captions" src={`${file}.vtt`} srcLang="uz" label="O‘zbekcha" default />
            </video>
            {ended && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/90 p-4 text-center text-white">
                {next && (
                  <>
                    <b className="text-base font-semibold sm:text-lg">{t(next.title)}</b>
                    <button type="button" autoFocus onClick={() => open(next.id)} className="inline-flex min-h-[42px] items-center gap-2 rounded-[12px] bg-white px-4 text-sm font-semibold text-[#172028]">
                      {t("m.gd.next")}<ArrowRight className="h-4 w-4" />
                    </button>
                  </>
                )}
                <button type="button" onClick={() => void video.current?.play()} className="inline-flex min-h-10 items-center gap-2 px-3 text-[13px] font-medium text-white/85 hover:text-white">
                  <RotateCcw className="h-4 w-4" />{t("m.gd.again")}
                </button>
              </div>
            )}
          </div>
          <div>
            <small className="text-xs font-semibold text-[var(--brand-strong)]">{t("m.gd.lesson", { n: index + 1, time: lesson.time })}</small>
            <h2 className="text-lg font-semibold text-[var(--text-primary)] lg:text-xl">{t(lesson.title)}</h2>
          </div>
          <ol className="flex max-w-[75ch] flex-col gap-2.5">
            {lesson.steps.map((s, k) => (
              <li key={s} className="flex gap-3 text-[13.5px] leading-[1.55] text-[var(--text-primary)]">
                <span className="grid h-6 w-6 flex-none place-items-center rounded-full bg-[var(--brand-soft)] text-xs font-bold text-[var(--brand-strong)]">{k + 1}</span>
                <span>{t(s)}</span>
              </li>
            ))}
          </ol>
          {lesson.tip && (
            <p className="flex max-w-[75ch] gap-2.5 rounded-[14px] bg-[var(--warning-soft)] p-3 text-[13px] leading-normal text-[var(--warning-strong)]">
              <Lightbulb className="mt-0.5 h-4 w-4 flex-none" />{t(lesson.tip)}
            </p>
          )}
          {isEmployee === (lesson.group === "m.gd.ci.group") && (
            <Link href={lesson.href} className="btn-secondary w-fit text-[13px]">
              {t(lesson.open)}<ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </section>

        <nav aria-label={t("m.gd.list")} className="card oc-row flex flex-col gap-1 !p-3">
          <div className="flex items-baseline justify-between gap-3 px-2 pb-2 pt-1">
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">{t("m.gd.list")}</h2>
            <span className="text-xs tabular-nums text-[var(--text-muted)]">{t("m.gd.progress", { n: LESSONS.filter((l) => seen.includes(l.id)).length, m: LESSONS.length })}</span>
          </div>
          {groups.map((g) => (
            <div key={g} className="flex flex-col gap-1">
              {groups.length > 1 && <h3 className="px-2 pb-1 pt-2.5 text-xs font-semibold text-[var(--text-muted)]">{t(g)}</h3>}
              {LESSONS.filter((l) => l.group === g).map((l) => (
                <button key={l.id} type="button" onClick={() => open(l.id)} aria-current={l.id === lesson.id || undefined}
                  className={cn("flex items-center gap-3 rounded-[14px] p-2 text-left transition-colors", l.id === lesson.id ? "bg-[var(--brand-soft)]" : "hover:bg-[var(--bg-soft)]")}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/media/qollanma/${l.id}.jpg`} alt="" loading="lazy" className="aspect-video w-[104px] flex-none rounded-[10px] object-cover" />
                  <span className="min-w-0">
                    <span className={cn("block text-[13.5px] font-semibold leading-snug", l.id === lesson.id ? "text-[var(--brand-strong)]" : "text-[var(--text-primary)]")}>{t(l.title)}</span>
                    <span className="mt-1 flex items-center gap-2.5 text-xs tabular-nums text-[var(--text-muted)]">
                      {l.time}
                      {seen.includes(l.id) && <span className="inline-flex items-center gap-1 text-[var(--success-strong)]"><CircleCheck className="h-3.5 w-3.5" />{t("m.gd.seen")}</span>}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          ))}
        </nav>
      </div>
    </div>
  );
}
