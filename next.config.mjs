import withPWA from "next-pwa";
import { withSentryConfig } from "@sentry/nextjs/config";
import { withPostHogConfig } from "@posthog/nextjs-config";

/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    remotePatterns: [
      { protocol: "http", hostname: "localhost" },
    ],
  },
  // Next.js 14'da instrumentation.ts (register()) hali "experimental" —
  // Sentry shu orqali server/edge konfiguratsiyasini yuklaydi (Faza 3).
  experimental: {
    instrumentationHook: true,
  },
  // Qisqa havola: /qollanma → dashboard ichidagi video darslar sahifasi
  async redirects() {
    return [{ source: "/qollanma", destination: "/dashboard/qollanma", permanent: false }];
  },
};

const configWithPWA = withPWA({
  dest: "public",
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === "development",

  buildExcludes: [
    /middleware-manifest\.json$/,
    /app-build-manifest\.json$/,
  ],

  // Videolar oldindan yuklanmaydi — aks holda har bir xodim telefoniga hammasi tushadi
  publicExcludes: ["!media/**/*"],

  fallbacks: {
    document: "/offline",
  },

  customWorkerDir: "worker",

  // API javoblari (xodimlar, oylik, davomat) va backend fayllari (selfilar)
  // HECH QACHON service worker keshiga tushmaydi: umumiy qurilmada keyingi
  // foydalanuvchi oldingisining ma'lumotini oflayn ko'rib qolmasin.
  // Faqat statik ilova fayllari keshlanadi. Birinchi mos qoida ishlaydi.
  runtimeCaching: [
    {
      // Boshqa domen (api.clinicuk24.com va h.k.) — shriftlardan tashqari
      urlPattern: ({ url }) =>
        url.origin !== self.origin &&
        !/^fonts\.(gstatic|googleapis)\.com$/i.test(url.hostname),
      handler: "NetworkOnly",
      options: {},
    },
    {
      urlPattern: ({ url }) =>
        url.origin === self.origin &&
        (url.pathname.startsWith("/api/") || url.pathname.startsWith("/uploads/")),
      handler: "NetworkOnly",
      options: {},
    },
    {
      urlPattern: /^https:\/\/fonts\.(?:gstatic|googleapis)\.com\/.*/i,
      handler: "CacheFirst",
      options: {
        cacheName: "google-fonts",
        expiration: { maxEntries: 8, maxAgeSeconds: 365 * 24 * 60 * 60 },
      },
    },
    {
      urlPattern: /\/_next\/static\/.+\.(?:js|css|woff2?)$/i,
      handler: "CacheFirst",
      options: {
        cacheName: "next-static",
        expiration: { maxEntries: 128, maxAgeSeconds: 30 * 24 * 60 * 60 },
      },
    },
    {
      urlPattern: /\.(?:png|jpg|jpeg|svg|ico|webp|woff2?)$/i,
      handler: "StaleWhileRevalidate",
      options: {
        cacheName: "static-assets",
        expiration: { maxEntries: 64, maxAgeSeconds: 7 * 24 * 60 * 60 },
      },
    },
    {
      // Sahifalar: tarmoq birinchi, oflaynda /offline (fallbacks.document)
      urlPattern: ({ request, url }) =>
        url.origin === self.origin && request.mode === "navigate",
      handler: "NetworkOnly",
      options: {},
    },
  ],
})(nextConfig);

// Sentry — SENTRY_AUTH_TOKEN berilmagan bo'lsa (masalan bu build muhitida)
// sourcemap yuklash butunlay o'chiriladi, build hech qachon shu sababdan
// muvaffaqiyatsiz bo'lmaydi.
const configWithSentry = withSentryConfig(configWithPWA, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: true,
  webpack: {
    treeshake: {
      removeDebugLogging: true,
    },
  },
  sourcemaps: {
    disable: !process.env.SENTRY_AUTH_TOKEN,
  },
});

// PostHog — brauzer xatolari uchun source map yuklash. POSTHOG_API_KEY
// (personal API key, sirli) bo'lmasa butunlay o'chiq: build o'zgarmaydi.
// withPostHogConfig ENG TASHQI wrapper bo'lishi shart, aks holda hook'lari ishlamaydi.
// host berilmaydi: NEXT_PUBLIC_POSTHOG_HOST productionda "/spx" (proxy), API emas.
export default withPostHogConfig(configWithSentry, {
  personalApiKey: process.env.POSTHOG_API_KEY,
  projectId: process.env.POSTHOG_PROJECT_ID,
  sourcemaps: {
    enabled: !!(process.env.POSTHOG_API_KEY && process.env.POSTHOG_PROJECT_ID),
    releaseName: "staffplus-frontend",
    // Docker build'da .git yo'q — deploy.sh git SHA'ni shu env orqali beradi
    releaseVersion: process.env.POSTHOG_RELEASE_VERSION || undefined,
    failOnError: false,
  },
});
