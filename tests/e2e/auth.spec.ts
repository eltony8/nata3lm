import { expect, test, type Page } from "@playwright/test";
import { getLatestEmailLink, grantSuperAdmin, toRelativeUrl } from "./support/mailbox";

function collectConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      errors.push(msg.text());
    }
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

function makeUser(prefix = "user") {
  const id = `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  return {
    name: `User ${id}`,
    email: `${prefix}_${id}@nata3lm.test`,
    password: "Password123!",
  };
}

async function registerAndVerifyUser(page: Page, user: ReturnType<typeof makeUser>) {
  await page.goto("/ar/auth/sign-up");
  await page.locator('input[name="name"]').fill(user.name);
  await page.locator('input[name="email"]').fill(user.email);
  await page.locator('input[name="password"]').fill(user.password);
  await page.getByRole("button", { name: "إنشاء حساب" }).click();

  await expect(page).toHaveURL(/\/ar\/auth\/check-email/);
  const verifyLink = await getLatestEmailLink(user.email);
  await page.goto(toRelativeUrl(verifyLink));

  if (page.url().includes("/sign-in")) {
    await page.locator('form input[name="email"]').fill(user.email);
    await page.locator('input[autocomplete="current-password"]').fill(user.password);
    await page.getByRole("button", { name: "دخول" }).click();
  }
  await expect(page).toHaveURL(/\/ar\/app$/);
}

test.describe("Auth & Account UI E2E", () => {
  test("1. Sign up, verify email, onboard as university student, sign out, sign in", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    const user = makeUser("stud1");

    // 1. Sign up
    await page.goto("/ar/auth/sign-up");
    await expectNoHorizontalScroll(page);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("اعمل حساب جديد");

    await page.locator('input[name="name"]').fill(user.name);
    await page.locator('input[name="email"]').fill(user.email);
    await page.locator('input[name="password"]').fill(user.password);
    await page.getByRole("button", { name: "إنشاء حساب" }).click();

    // Lands on check-email
    await expect(page).toHaveURL(/\/ar\/auth\/check-email/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("افحص بريدك الإلكتروني");
    await expectNoHorizontalScroll(page);

    // 2. Open verification link from outbox
    const verifyLink = await getLatestEmailLink(user.email);
    await page.goto(toRelativeUrl(verifyLink));

    if (page.url().includes("/sign-in")) {
      await page.locator('form input[name="email"]').fill(user.email);
      await page.locator('input[autocomplete="current-password"]').fill(user.password);
      await page.getByRole("button", { name: "دخول" }).click();
    }

    // Lands on /ar/app signed in
    await expect(page).toHaveURL(/\/ar\/app$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(user.name);
    await expect(page.getByText("كمّل ملفك الأكاديمي")).toBeVisible();
    await expectNoHorizontalScroll(page);

    // 3. Complete onboarding as university student
    await page.getByRole("link", { name: "إكمال الملف" }).click();
    await expect(page).toHaveURL(/\/ar\/app\/onboarding$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("الملف الأكاديمي");
    await expectNoHorizontalScroll(page);

    await page.locator('input[name="major"]').fill("هندسة برمجيات");
    await page.getByRole("button", { name: "حفظ البيانات" }).click();

    // Returns to /ar/app without "complete profile" card
    await expect(page).toHaveURL(/\/ar\/app$/);
    await expect(page.getByText("كمّل ملفك الأكاديمي")).not.toBeVisible();
    await expect(page.getByText("موادك الدراسية")).toBeVisible();

    // 4. Sign out
    await page.getByRole("button", { name: "تسجيل خروج" }).click();
    await expect(page).toHaveURL(/\/ar$/);

    // 5. Sign in
    await page.goto("/ar/auth/sign-in");
    await expectNoHorizontalScroll(page);
    await page.locator('input[name="email"]').fill(user.email);
    await page.locator('input[name="password"]').fill(user.password);
    await page.getByRole("button", { name: "دخول" }).click();

    await expect(page).toHaveURL(/\/ar\/app$/);
    expect(errors.filter((e) => !e.includes("favicon"))).toEqual([]);
  });

  test("2. Unauthenticated route guard redirects to sign-in with next, then returns", async ({ page }) => {
    const user = makeUser("stud2");
    await registerAndVerifyUser(page, user);

    // Sign out
    await page.getByRole("button", { name: "تسجيل خروج" }).click();
    await expect(page).toHaveURL(/\/ar$/);

    // Navigate to protected route /ar/app while signed out
    await page.goto("/ar/app");
    await expect(page).toHaveURL(/\/ar\/auth\/sign-in\?next=%2Far%2Fapp/);

    // Sign in
    await page.locator('input[name="email"]').fill(user.email);
    await page.locator('input[name="password"]').fill(user.password);
    await page.getByRole("button", { name: "دخول" }).click();

    // Returns to requested next url
    await expect(page).toHaveURL(/\/ar\/app$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(user.name);
    await expectNoHorizontalScroll(page);
  });

  test("3. Device limit enforcement and device sign-out", async ({ browser }) => {
    const user = makeUser("stud3");

    // Device 1: registers and verifies
    const context1 = await browser.newContext();
    const page1 = await context1.newPage();
    await registerAndVerifyUser(page1, user);

    // Device 2: signs in
    const context2 = await browser.newContext();
    const page2 = await context2.newPage();
    await page2.goto("/ar/auth/sign-in");
    await page2.locator('input[name="email"]').fill(user.email);
    await page2.locator('input[name="password"]').fill(user.password);
    await page2.getByRole("button", { name: "دخول" }).click();
    await expect(page2).toHaveURL(/\/ar\/app$/);

    // Device 3: third context attempts sign-in -> blocked with DEVICE_LIMIT
    const context3 = await browser.newContext();
    const page3 = await context3.newPage();
    await page3.goto("/ar/auth/sign-in");
    await page3.locator('input[name="email"]').fill(user.email);
    await page3.locator('input[name="password"]').fill(user.password);
    await page3.getByRole("button", { name: "دخول" }).click();

    // Expect DEVICE_LIMIT message
    await expect(page3.getByTestId("auth-error")).toContainText("وصلت للحد الأقصى المسموح للأجهزة");

    // On Device 1: go to devices page and sign out device 2
    await page1.goto("/ar/app/devices");
    const signOutBtn = page1.getByRole("button", { name: "تسجيل خروج الجهاز" }).first();
    await signOutBtn.click();
    await page1.waitForTimeout(1000);

    // Device 3 tries again -> succeeds!
    await page3.getByRole("button", { name: "دخول" }).click();
    await expect(page3).toHaveURL(/\/ar\/app$/);

    await context1.close();
    await context2.close();
    await context3.close();
  });

  test("4. Forgot password flow", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    const user = makeUser("stud4");
    await registerAndVerifyUser(page, user);

    // Sign out
    await page.getByRole("button", { name: "تسجيل خروج" }).click();
    await expect(page).toHaveURL(/\/ar$/);

    // Request reset
    await page.goto("/ar/auth/forgot-password");
    await expectNoHorizontalScroll(page);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("نسيت كلمة المرور؟");

    await page.locator('input[name="email"]').fill(user.email);
    await page.getByRole("button", { name: "إرسال رابط الاستعادة" }).click();

    await expect(page.locator('[role="status"]')).toContainText("لو البريد مسجل عندنا");

    // Retrieve reset link from outbox
    const resetLink = await getLatestEmailLink(user.email);
    await page.goto(toRelativeUrl(resetLink));

    await expect(page.getByRole("heading", { level: 1 })).toContainText("تعيين كلمة المرور الجديدة");
    const newPassword = "NewPassword456!";
    await page.locator('input[name="password"]').fill(newPassword);
    await page.locator('input[name="confirmPassword"]').fill(newPassword);
    await page.getByRole("button", { name: "حفظ كلمة المرور" }).click();

    // Wait for navigation to sign-in page with success notice
    await expect(page).toHaveURL(/\/ar\/auth\/sign-in\?reset=success/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("سجّل دخول");
    await expect(page.locator('[role="status"]')).toContainText("تم تغيير كلمة المرور بنجاح");

    // Sign in with new password
    await page.locator('form input[name="email"]').fill(user.email);
    await page.locator('input[autocomplete="current-password"]').fill(newPassword);
    await page.getByRole("button", { name: "دخول" }).click();

    await expect(page).toHaveURL(/\/ar\/app$/);
    expect(errors.filter((e) => !e.includes("favicon"))).toEqual([]);
  });

  test("5. Normal student cannot access /admin/users (returns 404)", async ({ page }) => {
    const user = makeUser("stud5");
    await registerAndVerifyUser(page, user);

    // Attempt to access admin
    await page.goto("/ar/admin/users");
    await expect(page.getByRole("heading", { name: "الصفحة دي مش موجودة" })).toBeVisible();
  });

  test("6. Super admin can access /admin/users and reset devices", async ({ page }, testInfo) => {
    const adminEmail = `admin-${testInfo.project.name}@nata3lm.test`;
    const adminPassword = "AdminPassword123!";

    // Create admin account
    await page.goto("/ar/auth/sign-up");
    await page.locator('input[name="name"]').fill(`Super Admin ${testInfo.project.name}`);
    await page.locator('input[name="email"]').fill(adminEmail);
    await page.locator('input[name="password"]').fill(adminPassword);
    await page.getByRole("button", { name: "إنشاء حساب" }).click();

    // Verify email & ensure super_admin role
    const verifyLink = await getLatestEmailLink(adminEmail);
    await page.goto(toRelativeUrl(verifyLink));
    await page.waitForLoadState("networkidle");
    await grantSuperAdmin(adminEmail);

    // Sign in to guarantee fresh session with super_admin role
    await page.goto("/ar/auth/sign-in");
    await page.locator('form input[name="email"]').fill(adminEmail);
    await page.locator('input[autocomplete="current-password"]').fill(adminPassword);
    await page.getByRole("button", { name: "دخول" }).click();
    await expect(page).toHaveURL(/\/ar\/app$/);

    // Navigate to /ar/admin/users filtered by query
    await page.goto(`/ar/admin/users?q=${encodeURIComponent(adminEmail)}`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("المستخدمين");
    await expectNoHorizontalScroll(page);

    // Table should contain admin email
    await expect(page.getByRole("cell", { name: adminEmail })).toBeVisible();

    // Set dialog handler for confirm dialog
    page.once("dialog", (dialog) => dialog.accept());

    // Reset devices
    const resetBtn = page.getByRole("button", { name: "تصفير الأجهزة" }).first();
    await resetBtn.click();

    await expect(page.locator('[role="status"]')).toContainText("تصفير الأجهزة");
  });
});
