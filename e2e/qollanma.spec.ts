import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const user = {
  id: "e2e-director", username: "direktor", role: "DIRECTOR", lang: "uz",
  hospitalId: "h", hospital: { id: "h", name: "Test", code: "T" }, employee: null,
  email: "director@example.test", emailVerifiedAt: "2026-10-03T00:00:00.000Z",
};

async function open({ page, context, baseURL }: { page: Page; context: BrowserContext; baseURL?: string }, as: object) {
  await page.route("**/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const data = path.endsWith("/auth/profile") ? as : path.endsWith("unread-count") ? 0 : [];
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data }) });
  });
  await context.addCookies([{ name: "access_token", value: "e2e-session", url: baseURL! }]);
  await page.addInitScript((u) => {
    localStorage.setItem("auth-storage", JSON.stringify({ state: { user: u, selectedHospital: null }, version: 2 }));
    localStorage.setItem("sp.lang", "uz");
    localStorage.setItem("sp.setup.v1", "1");
  }, as);
}

test("guide: employee sees only employee lessons", async ({ page, context, baseURL }) => {
  await open({ page, context, baseURL }, { ...user, role: "EMPLOYEE" });
  await page.goto("/dashboard/more");
  await page.getByRole("link", { name: /Qo‘llanma Dasturda/ }).click();
  await expect(page.getByRole("heading", { name: "Kelish va ketishni belgilash" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Darslar" }).getByRole("button", { name: /Yangi xodim qo‘shish/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Kelish sahifasini ochish" })).toBeVisible();

  // Rahbar darsining havolasi ham xodimda o'z darsini ochadi
  await page.goto("/dashboard/qollanma#tabel");
  await expect(page.getByRole("heading", { name: "Kelish va ketishni belgilash" })).toBeVisible();
});

test("guide: hash link, next lesson and seen mark", async ({ page, context, baseURL }) => {
  await open({ page, context, baseURL }, user);

  await page.goto("/dashboard/qollanma#tahrirlash");
  const player = page.locator("section", { has: page.locator("video") });
  const list = page.getByRole("navigation", { name: "Darslar" });
  const ended = () => page.locator("video").dispatchEvent("ended");

  await expect(player.getByRole("heading", { name: "Xodim ma’lumotlarini tahrirlash" })).toBeVisible();
  await expect(list.getByText(/^\d+ tadan 0 tasi ko‘rildi$/)).toBeVisible();

  await ended();
  await expect(list.getByText(/^\d+ tadan 1 tasi ko‘rildi$/)).toBeVisible();
  await player.getByRole("button", { name: "Keyingi dars" }).click();
  await expect(page).toHaveURL(/#boshatish$/);
  await expect(player.getByRole("heading", { name: "Bo‘shatish, o‘chirish va arxiv" })).toBeVisible();

  // Oxirgi darsdan keyin "Keyingi dars" yo'q
  await list.getByRole("button").last().click();
  await ended();
  await expect(player.getByRole("button", { name: "Qayta ko‘rish" })).toBeVisible();
  await expect(player.getByRole("button", { name: "Keyingi dars" })).toHaveCount(0);

  await page.reload();
  await expect(list.getByText(/^\d+ tadan 2 tasi ko‘rildi$/)).toBeVisible();
  await list.getByRole("button", { name: /Yangi xodim qo‘shish/ }).click();
  await expect(page).toHaveURL(/#xodim-qoshish$/);
});
