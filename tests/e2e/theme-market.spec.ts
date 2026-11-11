import { test, expect, type Page } from "@playwright/test";

function collectConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  return errors;
}

async function expectNoHorizontalScroll(page: Page) {
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);
}

test.describe("Theme Market E2E", () => {
  test("1. Home page renders with market theme, visible h1, no errors, no horizontal scroll", async ({
    page,
  }, testInfo) => {
    const errors = collectConsoleErrors(page);
    await page.goto("/ar");

    // Theme verification
    await expect(page.locator("html")).toHaveAttribute("data-theme", "market");

    // H1 heading visible
    const h1 = page.getByRole("heading", { level: 1 });
    await expect(h1).toBeVisible();

    // Market header two-row on desktop, mobile search button on mobile
    if (testInfo.project.name === "market-desktop") {
      await expect(page.getByRole("searchbox", { name: "بحث" }).first()).toBeVisible();
      // Screenshot of Home Desktop
      await page.screenshot({ path: "docs/screenshots/market-home-desktop.png", fullPage: true });
    }

    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
  });

  test("2. /ar/universities/umm-al-qura renders catalog header and course grid with market theme", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await page.goto("/ar/universities/umm-al-qura");

    await expect(page.locator("html")).toHaveAttribute("data-theme", "market");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("تراكيب البيانات")).toBeVisible();

    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
  });

  test("3. /ar/courses/demo-data-structures renders course landing with market sticky purchase box", async ({
    page,
  }, testInfo) => {
    const errors = collectConsoleErrors(page);
    await page.goto("/ar/courses/demo-data-structures");

    await expect(page.locator("html")).toHaveAttribute("data-theme", "market");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // Purchase box / CTA is visible
    await expect(page.getByRole("button", { name: "الاشتراك والأسعار هتظهر هنا قريبًا" })).toBeVisible();

    // Screenshot of Course Landing Mobile
    if (testInfo.project.name === "market-mobile") {
      await page.screenshot({ path: "docs/screenshots/market-course-landing-mobile.png", fullPage: true });
    }

    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
  });

  test("4. /ar/auth/sign-in renders with market auth layout", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await page.goto("/ar/auth/sign-in");

    await expect(page.locator("html")).toHaveAttribute("data-theme", "market");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
  });

  test("5. /ar/faq renders with market info page and accordion", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await page.goto("/ar/faq");

    await expect(page.locator("html")).toHaveAttribute("data-theme", "market");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // Open an accordion question
    const firstFaq = page.locator("details").filter({ hasText: "إيه هي الجامعات والمواد" }).first();
    await expect(firstFaq).toBeVisible();
    await firstFaq.locator("summary").click();
    await expect(firstFaq).toHaveAttribute("open", "");

    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
  });
});
