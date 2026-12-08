"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { ThemeProvider } from "next-themes";
import { useEffect, useState } from "react";
import { initI18n } from "@/lib/i18n";
import { Toaster } from "sonner";
import dayjs from "dayjs";
import "dayjs/locale/uz-latn";
import "dayjs/locale/uz";
import "dayjs/locale/ru";
import { getLocale, subscribe } from "@/lib/i18n/store";

// Butun ilova uchun o'zbek (lotin) oy/kun nomlari. "uz" — kirill, uni ishlatmang.
dayjs.locale("uz-latn");

// QueryClient ni global export qilamiz — logout da tozalash uchun
export let globalQueryClient: QueryClient;

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => {
    const client = new QueryClient({
      defaultOptions: {
        queries: {
          staleTime: 30_000,       // 30s cache
          refetchOnWindowFocus: false,
          retry: 1,
        },
      },
    });
    globalQueryClient = client;
    return client;
  });

  // Til birinchi chizishdan keyin tiklanadi — SSR bilan mos keladi (server har doim uz)
  useEffect(() => {
    // dayjs oy/kun nomlari tanlangan tilda: "uz" dayjs'da kirill, lotin — "uz-latn"
    const DAYJS = { uz: "uz-latn", "uz-Cyrl": "uz", ru: "ru" } as const;
    const sync = () => { dayjs.locale(DAYJS[getLocale()]); };
    const off = subscribe(sync);
    initI18n();
    sync();
    return off;
  }, []);

  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
      <QueryClientProvider client={queryClient}>
        {children}
        <Toaster
          position="top-right"
          richColors
          theme="dark"
          toastOptions={{ duration: 3000 }}
        />
        {process.env.NODE_ENV === "development" && (
          <ReactQueryDevtools initialIsOpen={false} />
        )}
      </QueryClientProvider>
    </ThemeProvider>
  );
}
