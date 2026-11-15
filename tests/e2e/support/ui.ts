import { expect, type Page } from "@playwright/test";

/**
 * Shared UI helpers for E2E that must work in every theme and screen size.
 * Sign out lives in the sidebar on desktop and in the menu ("افتح القائمة") on phones (LearnX).
 */
export async function signOut(page: Page) {
  const direct = page.getByRole("button", { name: "تسجيل خروج", exact: true });
  if (
    !(await direct
      .first()
      .isVisible()
      .catch(() => false))
  ) {
    const menu = page.getByRole("button", { name: "افتح القائمة" });
    if (
      await menu
        .first()
        .isVisible()
        .catch(() => false)
    )
      await menu.first().click();
  }
  await page.getByRole("button", { name: "تسجيل خروج", exact: true }).filter({ visible: true }).first().click();
  // Themes send you home or to sign-in after signing out.
  await expect(page).toHaveURL(/\/ar(\/auth\/sign-in.*)?\/?$/);
}

/** Desktop language link: "Switch to English" (Bosla/Console/Market) or "English" (LearnX). */
export const englishLink = (page: Page) =>
  page
    .getByRole("link", { name: /^(Switch to English|English)$/ })
    .filter({ visible: true })
    .first();

/** Theme ids the site can be using (the owner picks one in Theme Studio). */
export const THEME_IDS = /^(bosla|market|console|learnx)$/;
