import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Autentifikatsiya talab qilinmaydigan yo'llar.
 *
 * `app/(marketing)` guruhidagi HAR BIR sahifa shu ro'yxatda bo'lishi kerak —
 * ular tashqi auditoriya uchun. `/maxfiylik` esa alohida muhim: Google Play
 * maxfiylik siyosatini login so'ramaydigan ochiq havolada talab qiladi,
 * aks holda ilova tekshiruvdan o'tmaydi.
 */
const PUBLIC_PATHS = [
  "/",
  "/tariflar",
  "/boshlash",
  "/video-qollanma",
  "/ilova",
  "/maxfiylik",
  "/foydalanish-shartlari",
  "/app/android",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/offline",
];

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // HttpOnly session cookie. auth_token faqat oldingi UI uchun bir marta
  // o'tish davrida qabul qilinadi; u client yuklangach o'chiriladi.
  const token = request.cookies.get("access_token")?.value || request.cookies.get("auth_token")?.value;

  // Root ("/"): tizimga kirgan haqiqiy foydalanuvchi marketing sahifasini
  // emas, to'g'ridan-to'g'ri dashboard'ni ko'rishi kerak. Eski havola/bookmark
  // bilan kirgan kasalxonalar shu orqali uzilishsiz o'tadi.
  if (pathname === "/" && token) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  // Public yo'llar — to'siqsiz o'tkazamiz
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    return NextResponse.next();
  }

  if (!token) {
    const loginUrl = new URL("/login", request.url);
    // Login'dan keyin qaytish manzili, query bilan (?tab=account); login sahifasi uni tekshirib ishlatadi
    loginUrl.searchParams.set("redirect", pathname + search);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // sw-push, fallback-*, worker-* — service worker fayllari: login'ga yo'naltirilsa oflayn rejim ishlamaydi
    "/((?!api|_next|favicon.ico|favicon.png|apple-touch-icon.png|manifest.json|sw.js|sw-push.js|fallback-.*|worker-.*|workbox-.*|icons|uploads|app-screens|media).*)",
  ],
};
