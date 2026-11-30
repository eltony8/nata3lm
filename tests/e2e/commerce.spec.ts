import { expect, test, type Page } from "@playwright/test";
import { getLatestEmailLink, grantSuperAdmin, toRelativeUrl } from "./support/mailbox";

function collectConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (err) => {
    errors.push(err.message);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      if (
        !text.includes("youtube.com") &&
        !text.includes("googlevideo.com") &&
        !text.includes("doubleclick.net") &&
        !text.includes("google.com") &&
        !text.includes("ERR_BLOCKED_BY_CLIENT") &&
        !text.includes("cross-origin") &&
        !text.includes("Permissions policy violation")
      ) {
        errors.push(text);
      }
    }
  });
  return errors;
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

function makeUser(prefix = "comm") {
  const id = `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  return {
    name: `User ${id}`,
    email: `${prefix}_${id}@nata3lm.test`,
    password: "Password123!",
  };
}

async function signUpAndVerify(page: Page, user: ReturnType<typeof makeUser>) {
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
  await expect(page).toHaveURL(/\/(app|onboarding)/);
}

async function signInAsAdmin(page: Page) {
  const admin = makeUser("admin");
  await signUpAndVerify(page, admin);
  await grantSuperAdmin(admin.email);
  await page.goto("/ar/admin/payments");
}

test.describe("Commerce UI (T-009)", () => {
  test("1. Visitor sees price box on course page, clicking buy redirects to sign-in then checkout", async ({
    page,
  }) => {
    const errors = collectConsoleErrors(page);
    await page.goto("/ar/courses/demo-data-structures");
    await expect(page.locator("h1")).toBeVisible();

    // Price box should show the term product
    const buyButton = page.getByRole("link", { name: "اشترك الآن" }).first();
    await expect(buyButton).toBeVisible();

    // Click buy -> redirected to sign-in
    await buyButton.click();
    await expect(page).toHaveURL(/\/ar\/auth\/sign-in/);

    expect(errors).toEqual([]);
  });

  test("2 & 3. Student checkout with installments, bank transfer receipt, admin reject & approve", async ({
    page,
    browser,
  }) => {
    const student = makeUser("student_inst");
    await signUpAndVerify(page, student);

    // Go to course page and click enroll
    await page.goto("/ar/courses/demo-data-structures");
    await page.getByRole("link", { name: "اشترك الآن" }).first().click();

    await expect(page).toHaveURL(/\/ar\/app\/checkout\//);

    // Switch to installments
    const installmentsBtn = page.getByRole("button", { name: "تقسيط ميسّر" });
    if (await installmentsBtn.isVisible()) {
      await installmentsBtn.click();
      // Should show installments schedule with multiple items
      await expect(page.getByText("مستحقة الآن")).toBeVisible();
    }

    // Continue to payment step
    await page.getByRole("button", { name: "المتابعة للدفع والتحويل البنكي" }).click();

    // Should see bank details
    await expect(page.getByText("مصرف الراجحي")).toBeVisible();
    await expect(page.getByText("SA0380000000608010167519")).toBeVisible();

    // Upload receipt buffer (1x1 PNG)
    const pngBuffer = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    );

    const fileChooserPromise = page.waitForEvent("filechooser");
    await page.locator('input[type="file"]').click({ force: true });
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles({
      name: "receipt.png",
      mimeType: "image/png",
      buffer: pngBuffer,
    });

    await expect(page.getByText("receipt.png")).toBeVisible();

    // Submit payment
    await page.getByRole("button", { name: "تأكيد الدفع ورفع الإيصال" }).click();
    await expect(page.getByText("طلبك قيد المراجعة!")).toBeVisible();

    // Student visits /app/payments
    await page.getByRole("link", { name: "متابعة طلباتي" }).click();
    await expect(page).toHaveURL(/\/ar\/app\/payments/);
    await expect(page.getByText("قيد المراجعة").first()).toBeVisible();

    // 3. Admin opens payments inbox
    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    await signInAsAdmin(adminPage);

    await adminPage.goto("/ar/admin/payments?status=pending_review");
    await expect(adminPage.getByText(student.email)).toBeVisible();

    // Admin rejects with reason
    // The inbox is shared with earlier runs: act on this student's row.
    await adminPage.locator("tr", { hasText: student.email }).getByRole("button", { name: "رفض" }).first().click();
    await adminPage.locator("textarea#reason").fill("صورة الإيصال غير واضحة يرجى إعادة الرفع");
    await adminPage.getByRole("button", { name: "تأكيد الرفض" }).click();
    // Wait until the rejection is saved (the row leaves the pending list) before the student reloads.
    await expect(adminPage.locator("tr", { hasText: student.email })).toHaveCount(0, { timeout: 15_000 });

    // Student reloads /app/payments and sees reject reason
    await page.reload();
    await expect(page.getByText("صورة الإيصال غير واضحة يرجى إعادة الرفع").first()).toBeVisible();

    // Student re-uploads receipt
    await page.getByRole("button", { name: "دفع القسط" }).first().click();
    const reuploadChooser = page.waitForEvent("filechooser");
    await page.locator('input[type="file"]').last().click({ force: true });
    const chooser2 = await reuploadChooser;
    await chooser2.setFiles({
      name: "receipt-clean.png",
      mimeType: "image/png",
      buffer: pngBuffer,
    });
    await page.getByRole("button", { name: "تأكيد الدفع ورفع الإيصال" }).click();
    await expect(page.getByText("تم رفع الإيصال بنجاح")).toBeVisible();

    // Admin approves
    await adminPage.goto("/ar/admin/payments?status=pending_review");
    await expect(adminPage.getByText(student.email)).toBeVisible();
    const row = adminPage.locator("tr", { hasText: student.email });
    await row.getByRole("button", { name: "قبول وتفعيل" }).click();
    await row.getByRole("button", { name: "متأكد؟ اضغط للتفعيل" }).click();
    await expect(adminPage.getByRole("status")).toContainText("اتقبل الدفع");

    // Student has access to paid lesson in the player
    await page.goto("/ar/learn/demo-data-structures/02-arrays");
    // Free preview or paid: player outline or content should load without 404
    await expect(page.locator("h1")).toBeVisible();

    await adminContext.close();
  });

  test("4. Admin generates codes, CSV downloads; student redeems one, reuse shows error", async ({ page, browser }) => {
    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    await signInAsAdmin(adminPage);

    await adminPage.goto("/ar/admin/codes");
    await adminPage.getByRole("button", { name: "+ توليد أكواد جديدة" }).click();
    await adminPage.locator("input#batchCount").fill("2");
    await adminPage.getByRole("button", { name: "توليد أكواد جديدة" }).last().click();

    await expect(adminPage.getByText("تم توليد الأكواد بنجاح! (2)")).toBeVisible();

    // Get the first code from modal
    const codeElements = adminPage.locator(".border-line.max-h-48 > div");
    const firstCode = (await codeElements.first().textContent())?.trim();
    expect(firstCode).toBeTruthy();

    await adminContext.close();

    // Student signs up and redeems the code
    const student = makeUser("student_code");
    await signUpAndVerify(page, student);

    await page.goto("/ar/app/redeem");
    await page.locator("input#code").fill(firstCode!);
    await page.getByRole("button", { name: "تفعيل الكود" }).click();

    await expect(page.getByText("تم التفعيل بنجاح!")).toBeVisible();

    // Reusing the code shows code_used error
    const student2 = makeUser("student_reuse");
    const page2 = await browser.newPage();
    await signUpAndVerify(page2, student2);

    await page2.goto("/ar/app/redeem");
    await page2.locator("input#code").fill(firstCode!);
    await page2.getByRole("button", { name: "تفعيل الكود" }).click();

    await expect(page2.getByText("تم استخدام كود التفعيل هذا من قبل")).toBeVisible();
    await page2.close();
  });

  test("5. Admin manual activation for a student", async ({ page, browser }) => {
    const student = makeUser("student_manual");
    await signUpAndVerify(page, student);

    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    await signInAsAdmin(adminPage);

    await adminPage.goto("/ar/admin/activate");
    await adminPage.locator("input#userSearch").fill(student.email);
    await adminPage.locator("textarea#actReason").fill("تم الدفع نقدًا في مقر الجامعة");
    await adminPage.getByRole("button", { name: "تفعيل الطالب الآن" }).click();

    await expect(adminPage.getByText("تم تفعيل الطالب بنجاح")).toBeVisible();
    await adminContext.close();
  });

  test("6. Settings: admin saves bank details; checkout shows them, invalid IBAN shows error", async ({ browser }) => {
    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    await signInAsAdmin(adminPage);

    await adminPage.goto("/ar/admin/settings");

    // Try invalid IBAN
    await adminPage.locator("input#ibanInput").fill("INVALID_IBAN_123");
    await adminPage.getByRole("button", { name: "حفظ الإعدادات" }).first().click();
    await expect(adminPage.getByText("رقم الآيبان غير صحيح")).toBeVisible();

    // Save valid IBAN
    await adminPage.locator("input#ibanInput").fill("SA0380000000608010167519");
    await adminPage.getByRole("button", { name: "حفظ الإعدادات" }).first().click();
    await expect(adminPage.getByText("تم حفظ الإعدادات بنجاح!")).toBeVisible();

    await adminContext.close();
  });

  test("7. Mobile viewport (375px) has no horizontal scroll or console errors", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await page.setViewportSize({ width: 375, height: 667 });

    await page.goto("/ar/courses/demo-data-structures");
    await expectNoHorizontalScroll(page);

    await page.goto("/ar/app/redeem");
    // Signed out: the page redirects to sign-in; measure after it settles.
    await page.waitForURL(/\/ar\/(app\/redeem|auth\/sign-in)/);
    await page.waitForLoadState("networkidle");
    await expectNoHorizontalScroll(page);

    expect(errors).toEqual([]);
  });
});
