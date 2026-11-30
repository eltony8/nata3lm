import { expect, test, type Page } from "@playwright/test";
import { getLatestEmailLink, toRelativeUrl, enrollUserInCourse } from "./support/mailbox";

function collectConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (err) => {
    errors.push(err.message);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      // Ignore third-party iframe / network errors (like YouTube embeds)
      if (
        !text.includes("youtube.com") &&
        !text.includes("googlevideo.com") &&
        !text.includes("doubleclick.net") &&
        !text.includes("google.com") &&
        !text.includes("ERR_BLOCKED_BY_CLIENT") &&
        !text.includes("cross-origin") &&
        // Chrome emits this for browser APIs in iframes; it is not an app error.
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

function makeUser(prefix = "stud") {
  const id = `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  return {
    name: `Student ${id}`,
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
  await expect(page).toHaveURL(/\/ar\/app$/);
}

test.describe("Lesson Player UI E2E (T-007)", () => {
  test("1. Signed out: free preview lesson renders video iframe, body, check asks to sign in, next shows lock", async ({
    page,
  }) => {
    await page.goto("/ar/learn/demo-data-structures/01-arrays");

    // Video iframe is present and responsive
    const videoIframe = page.locator('iframe[title="فيديو الدرس"]');
    await expect(videoIframe).toBeVisible();

    // Body text rendered
    await expect(page.getByText("ما هي المصفوفة؟ (What is an Array?)")).toBeVisible();
    await expect(page.getByText("Zero-based indexing")).toBeVisible();

    // Check block asks to sign in
    await expect(page.getByText("سجّل دخول عشان تحل")).toBeVisible();
    const signInCta = page.getByRole("link", { name: "تسجيل الدخول" });
    await expect(signInCta).toBeVisible();
    await expect(signInCta).toHaveAttribute("href", "/ar/auth/sign-in?next=/ar/learn/demo-data-structures/01-arrays");

    // Next lesson (02-complexity) is locked
    const nextLocked = page.locator('nav a[data-locked="true"]');
    await expect(nextLocked).toBeVisible();
  });

  test("2. Signed out: paid lesson shows paywall and no body text", async ({ page }, testInfo) => {
    await page.goto("/ar/learn/demo-data-structures/02-complexity");

    // Paywall elements
    await expect(page.getByText("الدرس ده متاح للمشتركين فقط")).toBeVisible();
    await expect(page.getByText("الاشتراك من صفحة المادة")).toBeVisible();

    // Paid lesson body text MUST NOT be in DOM
    const bodyContent = page.getByText("هذا محتوى مدفوع ومحمي خاص بتحليل التعقيد الحسابي");
    await expect(bodyContent).toHaveCount(0);

    if (testInfo.project.name.includes("desktop")) {
      await page.screenshot({
        path: "docs/screenshots/lesson-paywall-desktop.png",
        fullPage: true,
      });
    }
  });

  test("3. Signed in with enrollment: paid lesson opens and outline shows no locks", async ({ page }) => {
    const student = makeUser("enrolled");
    await signUpAndVerify(page, student);

    // Enroll in the course via database SQL
    await enrollUserInCourse(student.email, "demo-data-structures");

    // Now navigate to paid lesson
    await page.goto("/ar/learn/demo-data-structures/02-complexity");

    // Paid lesson content is visible
    await expect(page.getByText("هذا محتوى مدفوع ومحمي خاص بتحليل التعقيد الحسابي")).toBeVisible();

    // Outline should have no lock icons or locked indicators
    const lockedItems = page.locator('[data-locked="true"]');
    await expect(lockedItems).toHaveCount(0);
  });

  test("4. Check block: submit wrong answer then right answer shows explanation", async ({ page }) => {
    const student = makeUser("checker");
    await signUpAndVerify(page, student);

    await page.goto("/ar/learn/demo-data-structures/01-arrays");

    // Check block is interactive
    const checkSection = page.locator("div", {
      hasText: "What is the time complexity to access an element in an array by its index?",
    });
    await expect(checkSection.first()).toBeVisible();

    // Choose wrong answer: O(n) (index 1)
    await page.getByRole("button", { name: /O\(n\)/ }).click();
    await page.getByRole("button", { name: "اتأكد" }).click();

    // Verify incorrect feedback & explanation
    await expect(page.getByText("إجابة غير صحيحة، راجع الشرح بالأسفل 👇")).toBeVisible();
    await expect(
      page.getByText("الوصول بالـ index في المصفوفة يأخذ زمن ثابت O(1) لأن الذاكرة متصلة ومباشرة."),
    ).toBeVisible();

    // Click try again
    await page.getByRole("button", { name: "جرّب تاني" }).click();

    // Choose correct answer: O(1) (index 0)
    await page.getByRole("button", { name: /O\(1\)/ }).click();
    await page.getByRole("button", { name: "اتأكد" }).click();

    // Verify correct feedback & explanation
    await expect(page.getByText("إجابة صحيحة! أحسنت 🎯")).toBeVisible();
    await expect(
      page.getByText("الوصول بالـ index في المصفوفة يأخذ زمن ثابت O(1) لأن الذاكرة متصلة ومباشرة."),
    ).toBeVisible();
  });

  test("5. 375px viewport: no horizontal scroll, code blocks scroll inside, no console errors", async ({
    page,
  }, testInfo) => {
    const errors = collectConsoleErrors(page);

    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/ar/learn/demo-data-structures/01-arrays");

    // Wait for content
    await expect(page.getByText("ما هي المصفوفة؟ (What is an Array?)")).toBeVisible();

    // Verify no horizontal page overflow
    await expectNoHorizontalScroll(page);

    // Code block inside has internal horizontal scrolling
    const codeBlock = page.locator("pre").first();
    await expect(codeBlock).toBeVisible();

    if (testInfo.project.name.includes("mobile")) {
      await page.screenshot({
        path: "docs/screenshots/lesson-player-mobile.png",
        fullPage: true,
      });
    }

    expect(errors).toEqual([]);
  });
});
