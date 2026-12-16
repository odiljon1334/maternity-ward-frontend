"use client";
import "./globals.css";
import { useEffect, useState } from "react";
import * as Sentry from "@sentry/nextjs";
import { initI18n, useLocale, useT } from "@/lib/i18n";

// Root layout'ning o'zi yiqilganda chiqadi. Providers bu yerda yo'q: til va mavzu qo'lda tiklanadi
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  const t = useT();
  const locale = useLocale();
  const [light, setLight] = useState(false);
  useEffect(() => { Sentry.captureException(error); }, [error]);
  useEffect(() => {
    initI18n();
    try { setLight(localStorage.getItem("theme") === "light"); } catch { /* xususiy rejim */ }
  }, []);
  return (
    <html lang={locale} translate="no" className={light ? "light" : "dark"}>
      <body className="antialiased">
        <main className="grid min-h-screen place-items-center bg-[var(--bg-primary)] p-6 text-[var(--text-primary)]">
          <div role="alert" className="card flex w-full max-w-[420px] flex-col items-center gap-4 px-8 py-9 text-center">
            <div>
              <h1 className="text-[21px] font-semibold">{t("common.errorOccurred")}</h1>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">{t("home.unexpected")}</p>
            </div>
            <button type="button" onClick={() => window.location.reload()} className="btn-primary min-w-[180px] justify-center">{t("common.reload")}</button>
          </div>
        </main>
      </body>
    </html>
  );
}
