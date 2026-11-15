import { expect, test, type Page } from "@playwright/test";

function collectConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

test.describe("Catalog", () => {
  test("1. /ar/universities lists Umm Al-Qura with subject count and clicks through", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await page.goto("/ar/universities");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("الجامعات");

    const uquCard = page.getByRole("link", { name: /جامعة أم القرى/ });
    await expect(uquCard).toBeVisible();
    await expect(uquCard).toContainText(/\d+\s*(مادة|مواد)/);

    await uquCard.click();
    await expect(page).toHaveURL(/\/ar\/universities\/umm-al-qura$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("جامعة أم القرى");

    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
  });

  test("2. Branch filter: choosing branches filters courses appropriately", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await page.goto("/ar/universities/umm-al-qura");

    // Initially all courses at Umm Al-Qura are visible
    await expect(page.getByText("تراكيب البيانات")).toBeVisible();
    await expect(page.getByText("التصميم المنطقي")).toBeVisible();

    // Selecting Al-Abidiyah keeps both (Data Structures is tied to Al-Abidiyah, Digital Logic is for all branches)
    await page.getByRole("link", { name: "العابدية" }).click();
    await expect(page).toHaveURL(/branch=al-abidiyah/);
    await expect(page.getByText("تراكيب البيانات")).toBeVisible();
    await expect(page.getByText("التصميم المنطقي")).toBeVisible();

    // Selecting Al-Zahir hides Data Structures (limited to Al-Abidiyah), but keeps Digital Logic
    await page.getByRole("link", { name: "الزاهر" }).click();
    await expect(page).toHaveURL(/branch=al-zahir/);
    await expect(page.getByText("تراكيب البيانات")).not.toBeVisible();
    await expect(page.getByText("التصميم المنطقي")).toBeVisible();

    // Switching back to All branches shows both again
    await page.getByRole("link", { name: "كل الفروع" }).click();
    await expect(page.getByText("تراكيب البيانات")).toBeVisible();
    await expect(page.getByText("التصميم المنطقي")).toBeVisible();

    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
  });

  test("3. /ar/courses/demo-data-structures shows outline, free preview badge, CTA placeholder; /en/... shows English titles", async ({
    page,
  }) => {
    const errors = collectConsoleErrors(page);

    // Arabic course landing page
    await page.goto("/ar/courses/demo-data-structures");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("تراكيب البيانات");

    // Outline units and lessons
    await expect(page.getByText("الأساسيات")).toBeVisible();
    await expect(page.getByText("المصفوفات", { exact: true })).toBeVisible();

    // Free preview badge on المصفوفات
    const arrayLesson = page.locator("li").filter({ hasText: "المصفوفات" });
    await expect(arrayLesson.getByText("مجاني")).toBeVisible();

    // Subscription box (prices since T-009)
    await expect(page.getByRole("heading", { name: "الاشتراك في المادة" }).first()).toBeVisible();

    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);

    // English course landing page
    await page.goto("/en/courses/demo-data-structures");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Data Structures");
    await expect(page.getByText("Basics")).toBeVisible();
    await expect(page.getByText("Arrays", { exact: true })).toBeVisible();
    const arrayLessonEn = page.locator("li").filter({ hasText: "Arrays" });
    await expect(arrayLessonEn.getByText("Free preview")).toBeVisible();

    await expectNoHorizontalScroll(page);
  });

  test("4. /ar/tracks/qudurat lists the Qudurat demo course", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await page.goto("/ar/tracks/qudurat");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("القدرات");

    const courseLink = page.getByRole("link", { name: /القدرات: الكمي من الصفر/ });
    await expect(courseLink).toBeVisible();

    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
  });

  test("5. Search 'CS 214' finds Data Structures; random query shows empty state", async ({ page }) => {
    const errors = collectConsoleErrors(page);

    // Search finding CS 214
    await page.goto("/ar/search?q=CS+214");
    await expect(page.getByText("تراكيب البيانات")).toBeVisible();
    await expect(page.getByText("CS 214")).toBeVisible();

    // Search with random query
    await page.goto("/ar/search?q=randomqueryxyz999");
    await expect(page.getByText("لم يتم العثور على أي مواد مطابقة للبحث")).toBeVisible();
    await expect(page.getByText("تراكيب البيانات")).not.toBeVisible();

    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
  });

  test("6. Unknown slugs return 404, and catalog pages have no console errors or horizontal scroll at 375px", async ({
    page,
  }) => {
    const errors = collectConsoleErrors(page);

    // Unknown university
    await page.goto("/ar/universities/non-existent-university");
    await expect(page.getByRole("heading", { name: "الصفحة دي مش موجودة" })).toBeVisible();

    // Unknown track
    await page.goto("/ar/tracks/non-existent-track");
    await expect(page.getByRole("heading", { name: "الصفحة دي مش موجودة" })).toBeVisible();

    // Unknown course
    await page.goto("/ar/courses/non-existent-course");
    await expect(page.getByRole("heading", { name: "الصفحة دي مش موجودة" })).toBeVisible();

    // Check search page empty initial state
    await page.goto("/ar/search");
    await expectNoHorizontalScroll(page);
    await expect(page.getByText("اكتب اسم المادة أو رمزها")).toBeVisible();

    expect(errors).toEqual([]);
  });
});
