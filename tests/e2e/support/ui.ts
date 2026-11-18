import { expect, type Page } from "@playwright/test";

/**
 * Shared UI helpers for E2E that must work in every theme and screen size.
 * Sign out lives in the sidebar on desktop and in the menu ("افتح القائمة") on phones (LearnX).
 */
export async function signOut(page: Page) {
  const signOutBtn = page.getByRole("button", { name: "تسجيل خروج", exact: true }).filter({ visible: true });
  const menuBtn = page.getByRole("button", { name: "افتح القائمة" }).filter({ visible: true });
  // Wait for the page to show one of them (streamed pages render in steps).
  await expect(signOutBtn.or(menuBtn).first()).toBeVisible({ timeout: 15_000 });
  if (!(await signOutBtn.count())) {
    // The menu is a client component: retry until hydration has attached the click handler.
    await expect(async () => {
      await menuBtn.first().click();
      await expect(page.getByRole("dialog", { name: "القائمة" })).toBeVisible({ timeout: 3000 });
    }).toPass({ timeout: 30_000 });
  }
  await signOutBtn.first().click();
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
export const THEME_IDS = /^(bosla|market|console|learnx|sama|waha)$/;
