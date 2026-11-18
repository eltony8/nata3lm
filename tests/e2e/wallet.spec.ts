import { expect, test, type Page } from "@playwright/test";
import { getLatestEmailLink, grantSuperAdmin, toRelativeUrl } from "./support/mailbox";

function makeUser(prefix: string) {
  const id = `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  return { name: `User ${id}`, email: `${prefix}_${id}@nata3lm.test`, password: "Password123!" };
}

async function signUpAndVerify(page: Page, user: ReturnType<typeof makeUser>) {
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
  await expect(page).toHaveURL(/\/(app|onboarding)/);
}

test("wallet: admin adds balance, student sees it, pays part from it, card option is visible", async ({ browser }) => {
  const student = makeUser("wstu");
  const admin = makeUser("wadm");
  const sCtx = await browser.newContext();
  const aCtx = await browser.newContext();
  const sPage = await sCtx.newPage();
  const aPage = await aCtx.newPage();

  await signUpAndVerify(sPage, student);
  await signUpAndVerify(aPage, admin);
  await grantSuperAdmin(admin.email);

  // Admin adds 50 SAR by hand.
  await aPage.goto("/ar/admin/topups");
  await aPage.getByPlaceholder("إيميل الطالب").fill(student.email);
  await aPage.getByPlaceholder("المبلغ (ريال)").fill("50");
  await aPage.getByPlaceholder("السبب").fill("e2e cash top-up");
  await aPage.getByRole("button", { name: "أضف الرصيد" }).click();
  await expect(aPage.getByText("اتضاف الرصيد.")).toBeVisible();

  // The student sees the balance and the history.
  await sPage.goto("/ar/app/wallet");
  await expect(sPage.getByText("رصيد محفظتك")).toBeVisible();
  await expect(sPage.getByText("رصيد محفظتك").locator("xpath=following-sibling::p[1]")).toContainText("50");
  await expect(sPage.getByText("شحن رصيد").first()).toBeVisible();
  // The main action must really be painted (white text on no background once slipped through).
  const sendBg = await sPage
    .getByRole("button", { name: "ابعت الطلب" })
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(sendBg).not.toBe("rgba(0, 0, 0, 0)");
  if (sPage.viewportSize()!.width >= 1024)
    await expect(sPage.getByRole("link", { name: "محفظتي" }).first()).toHaveAttribute("aria-current", "page");
  const overflow = await sPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  // Checkout: the wallet checkbox lowers the total, and the card option is always listed.
  await sPage.goto("/ar/courses/demo-data-structures");
  await sPage.getByRole("link", { name: "اشترك الآن" }).first().click();
  await expect(sPage).toHaveURL(/\/app\/checkout\//);
  const before = await sPage.getByText("الإجمالي").last().locator("xpath=..").innerText();
  await sPage.getByLabel("ادفع من رصيد محفظتي").check();
  await expect(sPage.getByText("من رصيد المحفظة")).toBeVisible();
  const after = await sPage.getByText("الإجمالي").last().locator("xpath=..").innerText();
  expect(after).not.toBe(before);
  await sPage.getByRole("button", { name: /المتابعة للدفع/ }).click();
  await expect(sPage.getByText("بطاقة (Paymob)")).toBeVisible();

  await sCtx.close();
  await aCtx.close();
});
