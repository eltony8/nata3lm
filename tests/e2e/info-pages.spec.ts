import { expect, test, type Page } from "@playwright/test";
import { englishLink } from "./support/ui";
import { getInfoContent, type InfoPageId } from "@/content/pages";
import type { Locale } from "@/i18n/config";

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

const pages: { path: string; id: InfoPageId }[] = [
  { path: "about", id: "about" },
  { path: "faq", id: "faq" },
  { path: "terms", id: "terms" },
  { path: "privacy", id: "privacy" },
  { path: "refund-policy", id: "refund" },
];

const locales: Locale[] = ["ar", "en"];

for (const { path: pagePath, id: pageId } of pages) {
  for (const locale of locales) {
    test(`${pagePath} (${locale}) renders with 200, valid h1, TOC navigation, and no horizontal scroll`, async ({
      page,
      isMobile,
    }) => {
      const errors = collectConsoleErrors(page);
      const res = await page.goto(`/${locale}/${pagePath}`);
      expect(res?.status()).toBe(200);

      const content = getInfoContent(pageId, locale);
      await expect(page.getByRole("heading", { level: 1 })).toContainText(content.title);

      await expectNoHorizontalScroll(page);

      if (isMobile) {
        const mobileToc = page.getByTestId("mobile-toc");
        await mobileToc.locator("summary").click();
        const secondLink = mobileToc.locator("nav a").nth(1);
        const href = await secondLink.getAttribute("href");
        expect(href).toBeTruthy();
        await secondLink.click();
        expect(page.url()).toContain(href!);
      } else {
        const desktopToc = page.locator("aside nav");
        const secondLink = desktopToc.locator("a").nth(1);
        const href = await secondLink.getAttribute("href");
        expect(href).toBeTruthy();
        await secondLink.click();
        expect(page.url()).toContain(href!);
      }

      expect(errors).toEqual([]);
    });
  }
}

test("on the FAQ page, opening one question shows its answer", async ({ page }) => {
  const errors = collectConsoleErrors(page);
  await page.goto("/ar/faq");
  const firstFaq = page.locator("#faq details").first();

  await expect(firstFaq.locator("p")).not.toBeVisible();
  await firstFaq.locator("summary").click();
  await expect(firstFaq.locator("p")).toBeVisible();

  expect(errors).toEqual([]);
});

test("from /ar/terms, the language switch goes to /en/terms", async ({ page, isMobile }) => {
  const errors = collectConsoleErrors(page);
  await page.goto("/ar/terms");

  if (isMobile) {
    await page.getByLabel("افتح القائمة").click();
    await page.getByRole("link", { name: "English" }).last().click();
  } else {
    await englishLink(page).click();
  }

  await expect(page).toHaveURL(/\/en\/terms$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Terms of Service");
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});
