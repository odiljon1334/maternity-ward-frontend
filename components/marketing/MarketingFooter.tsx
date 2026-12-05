import Link from "next/link";
import {
  APP_PAGE_PATH,
  SUPPORT_BOT_URL,
  SUPPORT_BOT_USERNAME,
  SUPPORT_EMAIL,
  SUPPORT_OPERATOR_URL,
  SUPPORT_OPERATOR_USERNAME,
  SUPPORT_PHONE,
  SUPPORT_PHONE_LABEL,
} from "@/lib/contacts";
import { Bot, Mail, MapPin, Phone, Send } from "lucide-react";

const COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: "Mahsulot",
    links: [
      { label: "Rahbar uchun", href: "/#owner" },
      { label: "Tejamkorlik hisobi", href: "/#roi" },
      { label: "Excel va T-13 tabel", href: "/#excel" },
      { label: "Mobil ilova", href: "/#mobile" },
      { label: "Smena almashish", href: "/#shifts" },
      { label: "Terminal nazorati", href: "/#terminal" },
      { label: "Narx", href: "/#price" },
    ],
  },
  {
    title: "Boshlash",
    links: [
      { label: "14 kun bepul sinov", href: "/boshlash" },
      { label: "Demo so'rash", href: "/boshlash#demo" },
      { label: "Android ilova (APK)", href: APP_PAGE_PATH },
      { label: "Video qo'llanmalar", href: "/video-qollanma" },
      { label: "Savollar", href: "/#faq" },
      { label: "Tizimga kirish", href: "/login" },
    ],
  },
  {
    title: "Huquqiy",
    links: [
      { label: "Maxfiylik siyosati", href: "/maxfiylik" },
      { label: "Foydalanish shartlari", href: "/foydalanish-shartlari" },
    ],
  },
];

const linkCls =
  "text-[13px] text-slate-400 hover:text-white transition-colors focus-visible:outline-none focus-visible:text-white focus-visible:underline";

export function MarketingFooter() {
  return (
    <footer className="relative bg-[#05060f] text-slate-400 border-t border-white/[0.06] overflow-hidden">
      {/* yuqori chegaradagi nur — landing uslubida */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/50 to-transparent"
      />
      <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-16 pb-10">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_repeat(3,1fr)_1.3fr]">
          <div className="space-y-5">
            <Link href="/" className="inline-flex items-center gap-2.5" aria-label="StaffPlusPRO bosh sahifa">
              <span className="w-9 h-9 rounded-xl bg-gradient-to-b from-emerald-300 to-emerald-600 grid place-items-center text-[#04261a] font-bold text-sm shadow-[0_8px_24px_-8px_rgba(16,185,129,.7)]">
                S+
              </span>
              <span className="font-semibold text-lg text-slate-100 tracking-tight">StaffPlusPRO</span>
            </Link>
            <p className="text-[13px] leading-relaxed max-w-xs">
              Davomat, smenalar, maosh va Excel hisobotlar — bitta tizimda. Face ID terminal yoki telefon orqali, har qanday korxona uchun.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/boshlash"
                className="h-9 px-4 rounded-full inline-flex items-center text-[13px] font-semibold text-[#04261a] bg-gradient-to-b from-emerald-300 to-emerald-500 hover:brightness-110 transition"
              >
                14 kun bepul
              </Link>
              <Link
                href="/boshlash#demo"
                className="h-9 px-4 rounded-full inline-flex items-center text-[13px] text-slate-200 ring-1 ring-inset ring-white/15 hover:bg-white/5 transition"
              >
                Demo
              </Link>
            </div>
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title} className="space-y-3">
              <h4 className="text-[12px] font-semibold uppercase tracking-[0.12em] text-slate-200">{col.title}</h4>
              <ul className="space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className={linkCls}>
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <div className="space-y-3">
            <h4 className="text-[12px] font-semibold uppercase tracking-[0.12em] text-slate-200">Aloqa</h4>
            <ul className="space-y-2.5 text-[13px]">
              <li>
                <a href={`tel:${SUPPORT_PHONE}`} className={`${linkCls} inline-flex items-center gap-2`}>
                  <Phone className="w-3.5 h-3.5 text-emerald-400" aria-hidden />
                  {SUPPORT_PHONE_LABEL}
                </a>
              </li>
              <li>
                <a href={`mailto:${SUPPORT_EMAIL}`} className={`${linkCls} inline-flex items-center gap-2`}>
                  <Mail className="w-3.5 h-3.5 text-emerald-400" aria-hidden />
                  {SUPPORT_EMAIL}
                </a>
              </li>
              <li>
                <a href={SUPPORT_OPERATOR_URL} target="_blank" rel="noopener noreferrer" className={`${linkCls} inline-flex items-center gap-2`}>
                  <Send className="w-3.5 h-3.5 text-sky-400" aria-hidden />
                  Operator: @{SUPPORT_OPERATOR_USERNAME}
                </a>
              </li>
              <li>
                <a href={SUPPORT_BOT_URL} target="_blank" rel="noopener noreferrer" className={`${linkCls} inline-flex items-center gap-2`}>
                  <Bot className="w-3.5 h-3.5 text-sky-400" aria-hidden />
                  @{SUPPORT_BOT_USERNAME}
                </a>
              </li>
              <li className="inline-flex items-center gap-2 text-slate-500">
                <MapPin className="w-3.5 h-3.5" aria-hidden />
                Andijon, O&apos;zbekiston
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 pt-6 border-t border-white/[0.06] flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between text-[12px] text-slate-500">
          <p>© {new Date().getFullYear()} StaffPlusPRO. Barcha huquqlar himoyalangan.</p>
          <p>Android — APK ilova · iPhone — PWA · Telegram bot</p>
        </div>
      </div>
    </footer>
  );
}
