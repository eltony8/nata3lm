import { expect, test, type Page } from "@playwright/test";
import { getLatestEmailLink, toRelativeUrl } from "./support/mailbox";
import { grantRole } from "./support/admin-db";
import { makeTeacherCourse } from "./support/editor-db";

/** T-008 (written by Claude while reviewing): lesson editor saves, and the revision flow on published courses. */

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

const codeBox = (page: Page) => page.getByPlaceholder("اكتب أو الصق الكود البرمجي هنا...");

test.describe("Lesson editor (T-008)", () => {
  test("1. draft course: add a heading and code, save, reload: content persists and the player shows it", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const teacher = makeUser("editor");
    await signUp(page, teacher);
    const c = await makeTeacherCourse(teacher.email, "draft");

    await page.goto(`/ar/teach/courses/${c.courseId}/lessons/${c.lessonId}`);
    await page.getByRole("button", { name: "H2 عنوان" }).click();
    await page.getByRole("button", { name: "</> كود" }).click();
    const code = `print("editor-${Date.now()}")`;
    await codeBox(page).last().fill(code);
    await page.getByRole("button", { name: "حفظ المحتوى" }).click();
    await expect(page.getByText("توجد تعديلات غير محفوظة")).toHaveCount(0, { timeout: 10_000 });

    await page.reload();
    // Blocks open for editing when clicked; the code block is the second one.
    await page.getByText("CODE", { exact: true }).first().click();
    await expect(codeBox(page).last()).toHaveValue(code);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

    await page.goto(`/ar/learn/${c.courseSlug}/l1`);
    await expect(page.getByText(code)).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("2. published course: save makes a revision; admin rejects with a note, then approves; the player updates", async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const tPage = await (await browser.newContext()).newPage();
    const teacher = makeUser("reviser");
    await signUp(tPage, teacher);
    const c = await makeTeacherCourse(teacher.email, "published");

    const editor = `/ar/teach/courses/${c.courseId}/lessons/${c.lessonId}`;
    const submit = async (code: string, note: string) => {
      await tPage.goto(editor);
      await tPage.getByRole("button", { name: "</> كود" }).click();
      await codeBox(tPage).last().fill(code);
      await tPage.getByPlaceholder("ملاحظات المراجعة للمشرف...").fill(note);
      await tPage.getByRole("button", { name: "ابعت التعديل للمراجعة" }).click();
      await expect(tPage.getByText("تم إرسال التعديل بنجاح", { exact: false })).toBeVisible();
    };
    await submit(`print("v1-${Date.now()}")`, "نسخة أولى");

    const aPage = await (await browser.newContext()).newPage();
    const admin = makeUser("reviewer");
    await signUp(aPage, admin);
    await grantRole(admin.email, "super_admin");
    const decide = async (note: string, decision: "approve" | "reject") => {
      await aPage.goto("/ar/admin/revisions");
      await aPage.getByText(note).first().click();
      await aPage
        .getByPlaceholder("اكتب التوجيهات أو سبب الرفض للمدرس هنا...")
        .fill(decision === "reject" ? "ناقص شرح" : "تمام");
      await aPage
        .getByRole("button", { name: decision === "approve" ? "قبول واعتماد التعديل" : /رفض/ })
        .first()
        .click();
      // Wait until the decision is saved before anyone reloads.
      await expect(
        aPage.getByText(decision === "approve" ? "تم قبول واعتماد التعديل" : "تم رفض التعديل"),
      ).toBeVisible();
    };
    await decide("نسخة أولى", "reject");
    await tPage.goto(editor);
    await expect(tPage.getByText("ملاحظة المشرف: ناقص شرح")).toBeVisible({ timeout: 10_000 });

    const v2 = `print("v2-${Date.now()}")`;
    await submit(v2, "نسخة تانية");
    await decide("نسخة تانية", "approve");
    await expect
      .poll(
        async () => {
          await tPage.goto(`/ar/learn/${c.courseSlug}/l1`);
          return tPage.getByText(v2).count();
        },
        { timeout: 20_000 },
      )
      .toBeGreaterThan(0);
  });
});
