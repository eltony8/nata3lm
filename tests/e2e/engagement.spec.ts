import { expect, test, type Page } from "@playwright/test";
import { enrollUserInCourse, getLatestEmailLink, toRelativeUrl } from "./support/mailbox";
import { courseIdBySlug, makeCourseTeacher } from "./support/assessments-db";
import { grantRole } from "./support/admin-db";

/** T-013: progress, my subjects, favorites, lesson Q&A, bell, broadcast. */

const COURSE = "demo-data-structures";
const LESSON = "02-complexity";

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
    await page.locator('form input[name="email"]').fill(user.email);
    await page.locator('input[autocomplete="current-password"]').fill(user.password);
    await page.getByRole("button", { name: "دخول" }).click();
  }
  await expect(page).toHaveURL(/\/ar\/app$/);
}

async function student(page: Page, prefix = "eng") {
  const u = makeUser(prefix);
  await signUp(page, u);
  await enrollUserInCourse(u.email, COURSE);
  return u;
}

const noHorizontalScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

test.describe("Engagement (T-013)", () => {
  test("1. mark a lesson done → tick after reload → my subjects shows % and continue", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await student(page);
    await page.goto(`/ar/learn/${COURSE}/${LESSON}`);
    await page.getByRole("button", { name: "اتعلمت الدرس ده" }).click();
    await expect(page.getByText("خلّصت الدرس ده")).toBeVisible();
    await page.reload();
    await expect(page.getByText("خلّصت الدرس ده")).toBeVisible();
    // Outline tick (screen-reader text; the outline may be collapsed at this width).
    await expect(page.getByText("خلّصته", { exact: true }).first()).toBeAttached();
    await noHorizontalScroll(page);

    await page.goto("/ar/app/learning");
    const card = page.locator("li", { hasText: "تراكيب البيانات" }).first();
    await expect(card.getByRole("progressbar")).not.toHaveAttribute("aria-valuenow", "0");
    const cont = card.getByRole("link", { name: /^كمّل/ });
    await expect(cont).toBeVisible();
    const href = await cont.getAttribute("href");
    expect(href).toMatch(new RegExp(`/ar/learn/${COURSE}/`));
    expect(href).not.toContain(LESSON);
    await noHorizontalScroll(page);
    expect(errors).toEqual([]);
  });

  test("2. favorite on and off", async ({ page }) => {
    await student(page, "fav");
    await page.goto(`/ar/learn/${COURSE}/${LESSON}`);
    await page.getByRole("button", { name: /ضيف للمفضلة/ }).click();
    await expect(page.getByRole("button", { name: /في المفضلة/ })).toHaveAttribute("aria-pressed", "true");
    await page.waitForLoadState("networkidle");
    await page.goto("/ar/app/favorites");
    await expect(page.locator(`a[href$="/learn/${COURSE}/${LESSON}"]`)).toBeVisible();
    await page.goto(`/ar/learn/${COURSE}/${LESSON}`);
    await page.getByRole("button", { name: /في المفضلة/ }).click();
    await expect(page.getByRole("button", { name: /ضيف للمفضلة/ })).toBeVisible();
    await page.waitForLoadState("networkidle"); // let the save finish before leaving the page
    await page.goto("/ar/app/favorites");
    await expect(page.getByText("مفيش دروس في المفضلة.", { exact: false })).toBeVisible();
  });

  test("3. student asks → teacher answers from the inbox → student's bell → question", async ({ browser }) => {
    test.setTimeout(90_000);
    const sPage = await (await browser.newContext()).newPage();
    await student(sPage, "asker");
    const q = `ليه الـ binary search أسرع؟ ${Date.now()}`;
    await sPage.goto(`/ar/learn/${COURSE}/${LESSON}`);
    await sPage.getByLabel("اسأل في الدرس ده").fill(q);
    await sPage.getByRole("button", { name: "ابعت السؤال" }).click();
    await expect(sPage.getByText(q)).toBeVisible();

    const tPage = await (await browser.newContext()).newPage();
    const teacher = makeUser("answerer");
    await signUp(tPage, teacher);
    await makeCourseTeacher(teacher.email, COURSE);
    await tPage.goto("/ar/teach/questions");
    await tPage.getByRole("link", { name: new RegExp(q.slice(-13)) }).click();
    const item = tPage.locator("li", { hasText: q }).first();
    await item.getByLabel("اكتب رد").fill("عشان بيقسم المساحة على 2 كل خطوة.");
    await item.getByRole("button", { name: "رد", exact: true }).click();
    await expect(item.getByText("عشان بيقسم المساحة على 2 كل خطوة.")).toBeVisible();

    await sPage.goto("/ar/app");
    // At least this answer (a parallel broadcast to the course may add one).
    await expect(sPage.getByTestId("bell-count")).toHaveText(/^[1-9][0-9]*$/, { timeout: 15_000 });
    await sPage
      .getByRole("button", { name: /الإشعارات/ })
      .first()
      .click();
    await sPage.getByRole("button", { name: /في رد على سؤالك/ }).click();
    await expect(sPage).toHaveURL(/#q-[0-9a-f-]+$/);
    await expect(sPage.getByText("فريق المادة").first()).toBeVisible();
  });

  test("4. admin broadcast to the course reaches the student's bell", async ({ browser }) => {
    test.setTimeout(90_000);
    const sPage = await (await browser.newContext()).newPage();
    await student(sPage, "listener");

    const aPage = await (await browser.newContext()).newPage();
    const admin = makeUser("caster");
    await signUp(aPage, admin);
    await grantRole(admin.email, "super_admin");
    const title = `مراجعة ${Date.now()}`;
    await aPage.goto("/ar/admin/broadcast");
    await aPage.getByLabel("المادة").selectOption(await courseIdBySlug(COURSE));
    await aPage.getByLabel("العنوان بالعربي").fill(title);
    await aPage.getByLabel("العنوان بالإنجليزي").fill(`Review ${Date.now()}`);
    await aPage.getByRole("button", { name: "ابعت", exact: true }).click();
    await aPage.getByRole("button", { name: "أيوه، ابعت" }).click();
    await expect(aPage.getByText(/^اتبعت لـ \d+$/)).toBeVisible();

    await sPage.goto("/ar/app/notifications");
    await expect(sPage.getByText(title)).toBeVisible();
    await noHorizontalScroll(sPage);
  });
});
