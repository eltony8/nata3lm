import { expect, test, type Page } from "@playwright/test";
import { getLatestEmailLink, toRelativeUrl } from "./support/mailbox";
import { grantRole } from "./support/admin-db";

/** T-015: a student deletes their own account; a super admin deletes someone else's. */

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
    await signIn(page, user);
  }
  await expect(page).toHaveURL(/\/ar\/app$/);
}

async function signIn(page: Page, user: ReturnType<typeof makeUser>) {
  if (!page.url().includes("/sign-in")) await page.goto("/ar/auth/sign-in");
  await page.locator('form input[name="email"]').fill(user.email);
  await page.locator('input[autocomplete="current-password"]').fill(user.password);
  await page.getByRole("button", { name: "دخول" }).click();
}

test.describe("Account deletion (T-015)", () => {
  test("1. a student deletes their account: wrong email is refused, then they're signed out for good", async ({
    page,
  }) => {
    const student = makeUser("leaver");
    await signUp(page, student);
    await page.goto("/ar/app/account");
    await page.getByRole("button", { name: "امسح حسابي" }).click();
    const dialog = page.getByRole("dialog");
    const confirm = dialog.getByRole("button", { name: "امسح نهائيًا" });
    await dialog.getByRole("textbox").fill("someone@else.com");
    await expect(confirm).toBeDisabled();
    await dialog.getByRole("textbox").fill(student.email.toUpperCase());
    await confirm.click();
    await expect(page).toHaveURL(/\/ar\/?$/);

    // The session is gone and the password no longer works.
    await page.goto("/ar/app");
    await expect(page).toHaveURL(/\/ar\/auth\/sign-in/);
    await signIn(page, student);
    await expect(page).toHaveURL(/\/ar\/auth\/sign-in/);
  });

  test("2. staff accounts can't delete themselves", async ({ page }) => {
    const teacher = makeUser("staffer");
    await signUp(page, teacher);
    await grantRole(teacher.email, "teacher");
    await page.goto("/ar/app/account");
    await expect(page.getByText("ده حساب مدرس أو إدارة", { exact: false })).toBeVisible();
    await expect(page.getByRole("button", { name: "امسح حسابي" })).toHaveCount(0);
  });

  test("3. a super admin deletes another account from the users list", async ({ browser }) => {
    test.setTimeout(90_000);
    const victimPage = await (await browser.newContext()).newPage();
    const victim = makeUser("removed");
    await signUp(victimPage, victim);

    const adminPage = await (await browser.newContext()).newPage();
    const admin = makeUser("remover");
    await signUp(adminPage, admin);
    await grantRole(admin.email, "super_admin");
    await adminPage.goto(`/ar/admin/users?q=${encodeURIComponent(victim.email)}`);
    const row = adminPage.locator("tr", { hasText: victim.email });
    await row.getByRole("button", { name: "امسح الحساب" }).click();
    const dialog = adminPage.getByRole("dialog");
    await dialog.getByRole("textbox").fill(victim.email);
    await dialog.getByRole("button", { name: "امسح نهائيًا" }).click();
    await expect(adminPage.locator("tr", { hasText: victim.email })).toHaveCount(0);

    await victimPage.goto("/ar/app");
    await expect(victimPage).toHaveURL(/\/ar\/auth\/sign-in/);
  });
});
