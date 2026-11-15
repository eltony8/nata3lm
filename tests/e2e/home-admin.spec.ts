import { expect, test, type Page } from "@playwright/test";
import { getLatestEmailLink, toRelativeUrl } from "./support/mailbox";
import { courseTitleAr, grantRole, restoreSetting, snapshotSetting } from "./support/admin-db";

/** Owner request 2026-11-15: the admin decides which subjects the home page shows, and in what order. */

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
  await expect(page).toHaveURL(/\/ar\/(app|onboarding)/);
}

test.describe("Home page control (admin)", () => {
  let saved: unknown;
  // One shared setting: run on one project only, starting from the default (automatic) setting.
  test.beforeAll(async ({}, testInfo) => {
    if (testInfo.project.name !== "desktop") return;
    saved = await snapshotSetting("home");
    await restoreSetting("home", undefined);
  });
  test.afterAll(async ({}, testInfo) => {
    if (testInfo.project.name !== "desktop") return;
    await restoreSetting("home", saved);
  });

  test("admin picks one subject; the home page shows only it, with the charts", async ({ page, browser }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "changes a site-wide setting; runs once");
    const admin = makeUser("homeadmin");
    await signUp(page, admin);
    await grantRole(admin.email, "super_admin");
    const title = await courseTitleAr("demo-data-structures");

    await page.goto("/ar/admin/home");
    // The form is a client component: retry until hydration has wired the radio to its state.
    await expect(async () => {
      await page.getByRole("radio", { name: /^تلقائي/ }).check();
      await page.getByRole("radio", { name: /^يدوي/ }).check();
      await expect(page.getByRole("heading", { name: /بالترتيب في الرئيسية/ })).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 30_000 });
    await page.getByRole("button", { name: `ضيف ${title} للرئيسية` }).click();
    await expect(page.getByRole("button", { name: `شيل ${title} من الرئيسية` })).toBeVisible();
    await page.getByRole("button", { name: "احفظ" }).click();
    await expect(page.getByRole("status")).toContainText("اتحفظ");

    const visitor = await browser.newPage();
    await visitor.goto("/ar");
    const subjects = visitor.locator('[aria-labelledby="featured-title"]');
    await expect(subjects).toContainText(title);
    await expect(subjects.getByRole("link", { name: /ابدأ/ })).toHaveCount(1);
    await expect(visitor.getByRole("heading", { name: "المنصة بالأرقام" })).toBeVisible();
    await visitor.close();

    // Turning the charts off hides them.
    await page.getByRole("checkbox", { name: /الرسوم البيانية/ }).uncheck();
    await page.getByRole("button", { name: "احفظ" }).click();
    await expect(page.getByRole("status")).toContainText("اتحفظ");
    const visitor2 = await browser.newPage();
    await visitor2.goto("/ar");
    await expect(visitor2.getByRole("heading", { name: "المواد", exact: true })).toBeVisible();
    await expect(visitor2.getByRole("heading", { name: "المنصة بالأرقام" })).toHaveCount(0);
    await visitor2.close();
  });
});
