import { expect, test, type Page } from "@playwright/test";

const testUser = {
  id: "e2e-super-admin",
  username: "superadmin",
  role: "SUPER_ADMIN",
  lang: "uz",
  hospitalId: null,
  hospital: null,
  employee: null,
  email: "admin@example.test",
  emailVerifiedAt: "2026-10-03T00:00:00.000Z",
};

async function mockAuthenticatedApi(page: Page) {
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;

    if (pathname.endsWith("/auth/login") && request.method() === "POST") {
      expect(request.postDataJSON()).toEqual({
        username: "superadmin",
        password: "test-password",
      });

      // SUPER_ADMIN: parol to'g'ri — sessiya emas, Authenticator challenge
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ data: { totp: { challengeToken: "e2e-challenge", setup: null } } }),
      });
    }

    if (pathname.endsWith("/auth/totp") && request.method() === "POST") {
      expect(request.postDataJSON()).toEqual({ challengeToken: "e2e-challenge", code: "123456" });
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        headers: {
          "set-cookie": "access_token=e2e-session; Path=/; HttpOnly; SameSite=Lax",
        },
        body: JSON.stringify({ data: { user: testUser } }),
      });
    }

    if (pathname.endsWith("/auth/profile")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: testUser }),
      });
    }

    const dataByPath: Record<string, unknown> = {
      "/api/v1/dashboard/overview": {
        todayPresent: 0,
        todayAbsent: 0,
        todayLate: 0,
        attendanceRate: 0,
        totalEmployees: 0,
        monthlyPayroll: 0,
      },
      "/api/v1/dashboard/trend": [],
      "/api/v1/dashboard/top-late": [],
      "/api/v1/dashboard/departments": [],
      "/api/v1/notifications": [],
      "/api/v1/notifications/unread-count": 0,
      "/api/v1/telegram/status": { connected: false },
    };

    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: dataByPath[pathname] ?? [] }),
    });
  });
}

test("sessiyasiz dashboard login sahifasiga qaytaradi", async ({ page }) => {
  await page.goto("/dashboard");

  await expect(page).toHaveURL(/\/login\?redirect=%2Fdashboard$/);
  await expect(page.getByRole("heading", { name: "Tizimga kirish" })).toBeVisible();
});

test("oflayn sahifa va service worker fayllari sessiyasiz ham ochiq", async ({ request }) => {
  for (const path of ["/offline", "/sw-push.js", "/favicon.png", "/apple-touch-icon.png"]) {
    expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(200);
  }
  // Nomi build'da yaratiladi: dev'da fayl yo'q, lekin login'ga yo'naltirilmasligi kerak
  for (const path of ["/fallback-e2e.js", "/worker-e2e.js"]) {
    expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(404);
  }
});

test("SUPER_ADMIN parol + Authenticator kodi bilan kiradi va dashboardda qoladi", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await mockAuthenticatedApi(page);
  await page.goto("/login");
  // Playwright route.fulfill Set-Cookie'ni haqiqiy tarmoq javobidek cookie
  // omboriga yozmaydi. Backend yaratadigan HttpOnly sessiyani shu yerda
  // brauzer contextida ifodalaymiz; login UI va Next middleware esa real.
  await page.context().addCookies([
    {
      name: "access_token",
      value: "e2e-session",
      url: new URL(page.url()).origin,
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);

  await page.getByLabel("Login", { exact: true }).fill("superadmin");
  await page.getByLabel("Parol", { exact: true }).fill("test-password");
  const loginResponse = page.waitForResponse((response) =>
    response.url().endsWith("/api/v1/auth/login"),
  );
  await page.getByRole("button", { name: "Kirish", exact: true }).click();
  expect((await loginResponse).ok()).toBe(true);

  // 2-qadam: Authenticator kodi (6 raqam kiritilganda o'zi yuboriladi)
  await expect(page.getByRole("heading", { name: "Ikki bosqichli tasdiqlash" })).toBeVisible();
  const totpResponse = page.waitForResponse((response) => response.url().endsWith("/api/v1/auth/totp"));
  await page.getByLabel("Tasdiqlash kodi", { exact: true }).fill("123456");
  const response = await totpResponse;
  expect(response.ok()).toBe(true);
  await expect(response.json()).resolves.toEqual({ data: { user: testUser } });
  expect(pageErrors).toEqual([]);
  await expect(page.getByText("Xush kelibsiz!", { exact: true })).toBeVisible();
  await expect(page.getByText("Login yoki parol noto‘g‘ri", { exact: true })).toHaveCount(0);

  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 45_000 });
  await expect(page.getByRole("heading", { level: 1, name: "Boshqaruv paneli" })).toBeVisible();
  await expect(page.getByText("Xush kelibsiz 👋", { exact: true })).toHaveCount(0);
});

for (const [redirect, expected] of [
  [null, "/dashboard"],
  ["/dashboard/qollanma", "/dashboard/qollanma"],
  ["/dashboard/settings?tab=account", "/dashboard/settings?tab=account"],
  ["/login", "/dashboard"],
  ["https://evil.example", "/dashboard"],
  ["//evil.example", "/dashboard"],
  ["/\\evil.example", "/dashboard"],
  ["/\t/evil.example", "/dashboard"],
  ["javascript:alert(1)", "/dashboard"],
  // Shu domen ichida qoladi (404), tashqariga chiqmaydi
  ["/.//evil.example", "/evil.example"],
] as const) {
  test(`login'dan keyin redirect=${JSON.stringify(redirect)} → ${expected}`, async ({ page, baseURL }) => {
    await mockAuthenticatedApi(page);
    await page.route("**/api/v1/auth/login", (route) =>
      route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ data: { user: testUser } }) }),
    );
    await page.goto(`/login${redirect === null ? "" : `?redirect=${encodeURIComponent(redirect)}`}`);
    await page.context().addCookies([{ name: "access_token", value: "e2e-session", url: baseURL! }]);
    await page.getByLabel("Login", { exact: true }).fill("superadmin");
    await page.getByLabel("Parol", { exact: true }).fill("test-password");
    await page.getByRole("button", { name: "Kirish", exact: true }).click();
    await expect(page).toHaveURL(`${baseURL}${expected}`, { timeout: 45_000 });
  });
}

for (const [path, redirect] of [
  ["/qollanma", "/dashboard/qollanma"],
  ["/dashboard/settings?tab=account", "/dashboard/settings?tab=account"],
  // Ichki redirect= alohida parametr bo'lib chiqib ketmaydi
  ["/dashboard/reports?a=1&redirect=https://evil.example", "/dashboard/reports?a=1&redirect=https%3A%2F%2Fevil.example"],
] as const) {
  test(`sessiyasiz ${path} manzili login havolasida saqlanadi`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login\?/);
    expect(new URL(page.url()).searchParams.getAll("redirect")).toEqual([redirect]);
  });
}
