import { expect, test } from "@playwright/test";

const user = {
  id: "e2e-director", username: "direktor", role: "DIRECTOR", lang: "uz",
  hospitalId: "h", hospital: { id: "h", name: "Test", code: "T" }, employee: null,
  email: "director@example.test", emailVerifiedAt: "2026-10-03T00:00:00.000Z",
};
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko)";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";

const cases = [
  { name: "Chrome Android", ua: `${ANDROID} Chrome/153.0.0.0 Mobile Safari/537.36`, standalone: false, path: "Ilovalar → Chrome → Bildirishnomalar" },
  { name: "Samsung Internet", ua: `${ANDROID} SamsungBrowser/30.0 Chrome/143.0.0.0 Mobile Safari/537.36`, standalone: false, path: "Ilovalar → Samsung Internet → Bildirishnomalar" },
  { name: "installed Android app", ua: `${ANDROID} Chrome/153.0.0.0 Mobile Safari/537.36`, standalone: true, path: "Ilovalar → StaffPlusPRO → Bildirishnomalar" },
  { name: "iPhone home screen app", ua: IPHONE, standalone: true, path: "Bildirishnomalar → StaffPlusPRO" },
  { name: "desktop", ua: undefined, standalone: false, path: "Manzil satridagi" },
];

for (const c of cases) {
  test.describe(c.name, () => {
    test.use(c.ua ? { userAgent: c.ua } : {});

    test("push permission refusal shows this device's path", async ({ page, context, baseURL }) => {
      await page.route("**/api/v1/**", (route) => {
        const path = new URL(route.request().url()).pathname;
        const data = path.endsWith("/auth/profile") ? user : path.endsWith("unread-count") ? 0 : [];
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data }) });
      });
      await context.addCookies([{ name: "access_token", value: "e2e-session", url: baseURL! }]);
      await page.addInitScript(([u, standalone]) => {
        localStorage.setItem("auth-storage", JSON.stringify({ state: { user: u, selectedHospital: null }, version: 2 }));
        localStorage.setItem("sp.lang", "uz");
        Object.defineProperty(navigator, "standalone", { value: standalone });
        const w = window as unknown as { perm: string; active?: boolean };
        w.perm = "default";
        Object.defineProperty(Notification, "permission", { get: () => w.perm });
        Notification.requestPermission = async () => { w.active = navigator.userActivation.isActive; return "default"; };
      }, [user, c.standalone] as const);

      await page.goto("/dashboard/qollanma");
      const enable = page.getByRole("button", { name: "Bildirishnomalarni yoqish" });
      await enable.click();
      const banner = page.locator("div.fixed", { has: enable });
      await expect(banner.getByText(c.path)).toBeVisible();
      expect(await page.evaluate(() => (window as unknown as { active: boolean }).active)).toBe(true);

      // Bloklangach ham yo'l-yo'riq yo'qolmaydi
      await page.evaluate(() => {
        (window as unknown as { perm: string }).perm = "denied";
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await expect(banner.getByText(c.path)).toBeVisible();
    });
  });
}
