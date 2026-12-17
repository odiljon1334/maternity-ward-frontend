import { expect, test } from "@playwright/test";

// Kirish qaydi yo'q kun xodimni maoshsiz qoldirmasin: maosh → sana → kelgan vaqt
const user = {
  id: "e2e-director", username: "direktor", role: "DIRECTOR", lang: "uz",
  hospitalId: "h", hospital: { id: "h", name: "Test", code: "T" }, employee: null,
  email: "director@example.test", emailVerifiedAt: "2026-10-03T00:00:00.000Z",
};
test.use({ timezoneId: "Asia/Tashkent" });

test("payroll lists skipped people and the night arrival time can be fixed", async ({ page, context, baseURL }) => {
  let posted: unknown;
  const record = {
    id: "r", status: "INCOMPLETE", workDate: "2026-11-11T19:00:00.000Z", checkIn: null, checkOut: "2026-11-13T03:00:00.000Z",
    expectedCheckIn: "2026-11-12T15:00:00.000Z", hasSchedule: true, schedule: { shift: { type: "NIGHTTIME" } },
    employee: { id: "e1", fullName: "Sinovov Jasur" },
  };
  await page.route("**/api/v1/**", (route) => {
    const url = new URL(route.request().url()), path = url.pathname.split("/api/v1")[1];
    let data: unknown = path === "/auth/profile" ? user : path.endsWith("unread-count") ? 0 : [];
    if (path === "/payroll/generate") data = { results: [{ employeeId: "e1", status: "error", fullName: "Sinovov Jasur", incompleteDates: ["2026-11-12"], error: "x" }] };
    if (path === "/attendance/daily" && url.searchParams.get("date") === "2026-11-12") data = [posted ? { ...record, status: "LATE", checkIn: "2026-11-12T19:30:00.000Z" } : record];
    if (path === "/attendance/manual-checkin") { posted = route.request().postDataJSON(); data = {}; }
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data }) });
  });
  await context.addCookies([{ name: "access_token", value: "e2e-session", url: baseURL! }]);
  await page.addInitScript((u) => {
    localStorage.setItem("auth-storage", JSON.stringify({ state: { user: u, selectedHospital: null }, version: 2 }));
    localStorage.setItem("sp.lang", "uz");
  }, user);

  await page.goto("/dashboard/payroll");
  await page.getByRole("button", { name: "Hisoblash", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Hisoblash", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Sinovov Jasur" })).toBeVisible();
  await page.getByRole("link", { name: "12.11" }).click();

  const table = page.locator("tbody");
  await table.getByRole("button", { name: "Vaqtni kiritish" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.locator('input[type="time"]').fill("00:30");
  await dialog.getByRole("button", { name: "Tasdiqlash" }).click();
  await expect(table.getByText("00:30")).toBeVisible();
  // 13-noyabr 00:30 (Toshkent), lekin ish kuni — smena boshlangan 12-noyabr
  expect(posted).toEqual({ employeeId: "e1", checkInTime: "2026-11-12T19:30:00.000Z", workDate: "2026-11-12" });
});
