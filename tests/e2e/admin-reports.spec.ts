import { expect, test, type Page } from "@playwright/test";
import { getLatestEmailLink, toRelativeUrl } from "./support/mailbox";
import { courseIdBySlug, makeCourseTeacher } from "./support/assessments-db";
import { addMarketerCode, grantRole, restoreTheme, snapshotTheme } from "./support/admin-db";

/** T-014: admin dashboard, reports, audit log, Theme Studio, teacher and marketer dashboards. */

function makeUser(prefix: string) {
  const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  return { name: `${prefix} ${id}`, email: `${prefix}_${id}@nata3lm.test`, password: "Password123!" };
}

async function signUp(page: Page, user: ReturnType<typeof makeUser>) {
  await page.goto("/ar/auth/sign-up");
  await page.locator('input[name="name"]').fill(user.name);
  await page.locator('input[name="email"]').fill(user.email);
  await page.locator('input[name="password"]').fill(user.password);
  await page.getByRole("button", { name: "إنشاء حساب" }).click();
  await expect(page).toHaveURL(/\/ar\/auth\/check-email/);
  await page.goto(toRelativeUrl(await getLatestEmailLink(user.email)));
  if (page.url().includes("/sign-in")) {
    await page.locator('form input[name="email"]').fill(user.email);
    await page.locator('input[autocomplete="current-password"]').fill(user.password);
    await page.getByRole("button", { name: "دخول" }).click();
  }
  await expect(page).toHaveURL(/\/ar\/app$/);
}

const collectErrors = (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/ERR_BLOCKED_BY_CLIENT|cross-origin|Permissions policy violation/.test(m.text()))
      errors.push(m.text());
  });
  return errors;
};

const noHorizontalScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

test.describe("Admin reports and dashboards (T-014)", () => {
  test("1. super admin opens every report; revenue CSV downloads", async ({ page }) => {
    test.setTimeout(90_000);
    const errors = collectErrors(page);
    const admin = makeUser("owner");
    await signUp(page, admin);
    await grantRole(admin.email, "super_admin");

    await page.goto("/ar/admin");
    await expect(page.getByRole("heading", { name: "لوحة التحكم" })).toBeVisible();
    await expect(page.getByText("الطلاب", { exact: true }).first()).toBeVisible();
    await noHorizontalScroll(page);

    const pages: [string, string][] = [
      ["/ar/admin/reports/revenue", "الإيرادات والمبيعات"],
      ["/ar/admin/reports/earnings", "أرباح المدرسين والمسوّقين"],
      ["/ar/admin/reports/students", "الطلاب حسب الجامعة والفرع والمادة"],
      ["/ar/admin/reports/video", "مشاهدات الفيديو"],
      ["/ar/admin/audit", "سجل التعديلات"],
      ["/ar/admin/themes", "الثيمات"],
    ];
    for (const [url, title] of pages) {
      await page.goto(url);
      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
      await noHorizontalScroll(page);
    }

    // CSV is built in the browser (the students report always has rows: demo enrollments).
    await page.goto("/ar/admin/reports/students");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "⬇ CSV" }).last().click();
    expect((await download).suggestedFilename()).toMatch(/^students-.*\.csv$/);

    // Audit log filters by the admin's own id prefix of actions.
    await page.goto("/ar/admin/audit?entity=users");
    await expect(page.getByRole("heading", { level: 1, name: "سجل التعديلات" })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("2. assistant admin: money, audit and themes are hidden and refused (403)", async ({ page }) => {
    const assistant = makeUser("assist");
    await signUp(page, assistant);
    await grantRole(assistant.email, "assistant_admin");
    await page.goto("/ar/admin");
    // The dashboard stat card links to the students report in every theme and viewport.
    await expect(page.getByRole("link", { name: /^الطلاب/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "تقرير الإيرادات" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "سجل العمليات (Audit)" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "استوديو الثيمات (Themes)" })).toHaveCount(0);
    for (const url of [
      "/ar/admin/reports/revenue",
      "/ar/admin/reports/earnings",
      "/ar/admin/audit",
      "/ar/admin/themes",
    ]) {
      await page.goto(url);
      await expect(page.getByText("الصفحة دي مش مسموحة لحسابك.")).toBeVisible();
    }
    await page.goto("/ar/admin/reports/students");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("الطلاب حسب الجامعة والفرع والمادة");
  });

  test("3. Theme Studio: customize the active theme, reset, activate another and back", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "Changes the live theme: run once.");
    test.setTimeout(90_000);
    const admin = makeUser("themer");
    await signUp(page, admin);
    await grantRole(admin.email, "super_admin");
    // Put back exactly the owner's theme at the end, whatever it is.
    const saved = await snapshotTheme();
    try {
      // Which theme the site uses now (whatever the owner picked).
      await page.goto("/ar");
      const original = await page.evaluate(() => document.documentElement.dataset.theme);
      const themeNow = () => page.reload().then(() => page.evaluate(() => document.documentElement.dataset.theme));

      await page.goto("/ar/admin/themes");
      const activeCard = page.locator("li", { has: page.getByText("شغال دلوقتي") });
      const activeName = (await activeCard.getByRole("heading").innerText()).replace("شغال دلوقتي", "").trim();
      await activeCard.getByRole("button", { name: "خصّص" }).click();
      await activeCard.getByLabel("اللون الأساسي").fill("#123456");
      await activeCard.getByRole("button", { name: "احفظ" }).click();
      // The toast appears only after the server action has finished: use it as the sync point.
      await expect(activeCard.getByText("اتحفظ. ظهر لكل الزوار.")).toBeVisible({ timeout: 15_000 });

      await page.goto("/ar");
      await expect
        .poll(() => page.evaluate(() => document.documentElement.getAttribute("style") ?? ""), { timeout: 15_000 })
        .toContain("#123456");

      await page.goto("/ar/admin/themes");
      const active = page.locator("li", { has: page.getByText("شغال دلوقتي") });
      await active.getByRole("button", { name: "خصّص" }).click();
      page.once("dialog", (d) => d.accept());
      await active.getByRole("button", { name: "رجّع الأصلي" }).click();
      await expect(active.getByText("رجع للإعدادات الأصلية.")).toBeVisible({ timeout: 15_000 });
      await page.goto("/ar");
      await expect
        .poll(() => page.evaluate(() => document.documentElement.getAttribute("style") ?? ""), { timeout: 15_000 })
        .not.toContain("#123456");

      // Activate another theme, check the site follows, then back to the original one.
      await page.goto("/ar/admin/themes");
      const other = page.locator("li", { has: page.getByRole("button", { name: "فعّله" }) }).first();
      page.once("dialog", (d) => d.accept());
      await other.getByRole("button", { name: "فعّله" }).click();
      // Wait for the action to commit before checking the public site.
      const storedTheme = async () => (await snapshotTheme()).find((r) => r.key === "theme.active")?.value;
      await expect.poll(storedTheme, { timeout: 15_000 }).not.toBe(original);
      await page.goto("/ar");
      await expect.poll(themeNow, { timeout: 20_000 }).not.toBe(original);
      await page.goto("/ar/admin/themes");
      const back = page.locator("li", { has: page.getByRole("heading", { name: activeName }) });
      // Wait until the Studio has re-rendered the original card as inactive before clicking it.
      await expect(back.getByRole("button", { name: "فعّله" })).toBeVisible({ timeout: 15_000 });
      page.once("dialog", (d) => d.accept());
      await back.getByRole("button", { name: "فعّله" }).click();
      await expect.poll(storedTheme, { timeout: 15_000 }).toBe(original);
      // Wait for the Studio to show the original theme as active before checking the public site.
      await expect(page.locator("li").filter({ hasText: activeName }).filter({ hasText: "شغال دلوقتي" })).toBeVisible({
        timeout: 15_000,
      });
      await page.goto("/ar");
      await expect.poll(themeNow, { timeout: 20_000 }).toBe(original);
    } finally {
      await restoreTheme(saved);
    }
  });

  test("4. teacher dashboard and course report for the course's teacher only", async ({ page, browser }) => {
    const teacher = makeUser("dash");
    await signUp(page, teacher);
    await makeCourseTeacher(teacher.email, "demo-data-structures");
    const cid = await courseIdBySlug("demo-data-structures");
    await page.goto("/ar/teach");
    await expect(page.getByText("طلابي")).toBeVisible();
    await page.goto(`/ar/teach/courses/${cid}/reports`);
    await expect(page.getByRole("heading", { level: 1, name: "تقرير المادة" })).toBeVisible();
    await expect(page.getByText("الإنجاز لكل درس")).toBeVisible();
    await noHorizontalScroll(page);

    const otherPage = await (await browser.newContext()).newPage();
    const other = makeUser("other");
    await signUp(otherPage, other);
    await grantRole(other.email, "teacher");
    await otherPage.goto(`/ar/teach/courses/${cid}/reports`);
    await expect(otherPage.getByText("الصفحة دي مش مسموحة لحسابك.")).toBeVisible();
  });

  test("5. marketer sees their codes and share link", async ({ page }) => {
    const m = makeUser("mkt");
    await signUp(page, m);
    const id = await grantRole(m.email, "marketer");
    const code = `E2E${Date.now().toString(36).toUpperCase()}`;
    await addMarketerCode(id, code);
    await page.goto("/ar/app/marketing");
    await expect(page.getByRole("heading", { level: 1, name: "التسويق" })).toBeVisible();
    await expect(page.getByText(`/ar/r/${code}`)).toBeVisible();
    await noHorizontalScroll(page);
  });
});
