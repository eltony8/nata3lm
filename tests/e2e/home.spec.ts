import { expect, test, type Page } from "@playwright/test";
import { englishLink, THEME_IDS } from "./support/ui";

function collectConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => msg.type() === "error" && errors.push(msg.text()));
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

test("/ redirects to Arabic by default", async ({ browser }) => {
  // The browser locale drives Accept-Language (it overrides extraHTTPHeaders).
  const context = await browser.newContext({ locale: "fr-FR" });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page).toHaveURL(/\/ar$/);
  await context.close();
});

test("/ redirects to English when the browser prefers it", async ({ browser }) => {
  const context = await browser.newContext({
    locale: "en-US",
    extraHTTPHeaders: { "accept-language": "en-US,en;q=0.9" },
  });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page).toHaveURL(/\/en$/);
  await context.close();
});

test("Arabic home renders RTL with the active theme", async ({ page }) => {
  const errors = collectConsoleErrors(page);
  await page.goto("/ar");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("dir", "rtl");
  await expect(html).toHaveAttribute("lang", "ar");
  await expect(html).toHaveAttribute("data-theme", THEME_IDS);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("افهم مادتك من أول مرة");
  await expect(page.getByRole("link", { name: "سجّل دخول" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "اختار مسارك" })).toBeVisible();
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test("English home renders LTR and the language switch works", async ({ page, isMobile }) => {
  const errors = collectConsoleErrors(page);
  await page.goto("/ar");
  if (isMobile) {
    await page.getByLabel("افتح القائمة").click();
    await page.getByRole("link", { name: "English" }).last().click();
  } else {
    await englishLink(page).click();
  }
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Understand your subject");
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test("unknown pages show the localized 404", async ({ page }) => {
  const response = await page.goto("/ar/does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "الصفحة دي مش موجودة" })).toBeVisible();
});
