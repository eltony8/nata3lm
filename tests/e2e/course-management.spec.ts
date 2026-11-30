import { expect, test, type Page } from "@playwright/test";
import { signOut as sharedSignOut } from "./support/ui";
import postgres from "postgres";
import { getLatestEmailLink, toRelativeUrl } from "./support/mailbox";

const databaseUrl = process.env.DATABASE_URL || "postgres://nata3lm:nata3lm@localhost:5433/nata3lm";

async function grantRole(email: string, role: string): Promise<void> {
  const sql = postgres(databaseUrl, { max: 1 });
  try {
    const [user] = await sql<{ id: string }[]>`
      SELECT id FROM users WHERE email = ${email.toLowerCase()}
    `;
    if (user) {
      await sql`
        INSERT INTO user_roles (user_id, role, granted_by)
        VALUES (${user.id}, ${role}, 'e2e')
        ON CONFLICT DO NOTHING
      `;
    }
  } finally {
    await sql.end();
  }
}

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

async function signUpAndVerify(page: Page, email: string, name: string, password = "Password123!") {
  await page.goto("/ar/auth/sign-up");
  await page.locator('input[name="name"]').fill(name);
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: "إنشاء حساب" }).click();

  await expect(page).toHaveURL(/\/ar\/auth\/check-email/);
  const verifyLink = await getLatestEmailLink(email);
  await page.goto(toRelativeUrl(verifyLink), { waitUntil: "domcontentloaded" });

  if (page.url().includes("/sign-in")) {
    await page.locator('form input[name="email"]').fill(email);
    await page.locator('input[autocomplete="current-password"]').fill(password);
    await page.getByRole("button", { name: "دخول" }).click();
  }
  await expect(page).toHaveURL(/\/ar\/app$/);
}

async function signIn(page: Page, email: string, password = "Password123!") {
  await page.goto("/ar/auth/sign-in");
  await page.locator('form input[name="email"]').fill(email);
  await page.locator('input[autocomplete="current-password"]').fill(password);
  await page.getByRole("button", { name: "دخول" }).click();
  // Staff accounts land on the admin dashboard; students land on /app.
  await expect(page).toHaveURL(/\/ar\/(app|admin|teach)$/);
}

async function signOut(page: Page) {
  await sharedSignOut(page);
}

test.describe("Course Management & Admin E2E", () => {
  test("1. Teacher creates a university course, adds 2 units and 3 lessons, moves a lesson to the other unit, reorders units; the order persists after reload", async ({
    page,
  }, testInfo) => {
    const errors = collectConsoleErrors(page);
    const suffix = `${testInfo.project.name}-${Date.now()}`;
    const teacherEmail = `teach1-${suffix}@nata3lm.test`;
    const courseSlug = `algo-${suffix}`;

    // 1. Sign up and make teacher
    await signUpAndVerify(page, teacherEmail, "Teacher One");
    await grantRole(teacherEmail, "teacher");

    // 2. Go to /ar/teach -> click new course
    await page.goto("/ar/teach");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("موادي");
    await page.getByRole("link", { name: /مادة جديدة/ }).click();
    await expect(page).toHaveURL(/\/ar\/teach\/courses\/new/);

    // 3. Fill course form
    await page.locator('input[placeholder="مثال: تراكيب البيانات"]').fill("الخوارزميات المتقدمة");
    await page.locator('input[placeholder="e.g. Data Structures"]').fill("Advanced Algorithms");
    await page.locator('input[placeholder="e.g. data-structures"]').fill(courseSlug);
    await page.locator('input[placeholder="e.g. CS 214"]').fill("CS 311");
    await page.getByRole("button", { name: "إنشاء المادة" }).click();

    // Lands on course editor Details tab
    await expect(page).toHaveURL(new RegExp(`/ar/teach/courses/[0-9a-f-]+`));

    // 4. Switch to Structure tab
    await page.getByRole("link", { name: "المحتوى والدروس" }).click();

    // Add Unit 1
    await page.getByRole("button", { name: "+ إضافة وحدة جديدة" }).click();
    const addUnitForm1 = page.locator("form").filter({ hasText: "إضافة وحدة جديدة" });
    await addUnitForm1.locator('input[placeholder*="اسم الوحدة (بالعربية)"]').fill("الوحدة الأولى: التعقيد");
    await addUnitForm1.locator('input[placeholder*="اسم الوحدة (بالإنجليزية)"]').fill("Unit 1: Complexity");
    await addUnitForm1.getByRole("button", { name: "+ إضافة وحدة جديدة" }).click();
    await expect(page.getByText("الوحدة الأولى: التعقيد")).toBeVisible();

    // Add Unit 2
    await page.getByRole("button", { name: "+ إضافة وحدة جديدة" }).click();
    const addUnitForm2 = page.locator("form").filter({ hasText: "إضافة وحدة جديدة" });
    await addUnitForm2.locator('input[placeholder*="اسم الوحدة (بالعربية)"]').fill("الوحدة الثانية: الرسوم");
    await addUnitForm2.locator('input[placeholder*="اسم الوحدة (بالإنجليزية)"]').fill("Unit 2: Graphs");
    await addUnitForm2.getByRole("button", { name: "+ إضافة وحدة جديدة" }).click();
    await expect(page.getByText("الوحدة الثانية: الرسوم")).toBeVisible();

    // Add Lesson 1 in Unit 1
    const unit1Box = page
      .locator('[data-testid="unit-card"]')
      .filter({ has: page.getByRole("heading", { name: "الوحدة الأولى: التعقيد" }) });
    await unit1Box.getByRole("button", { name: "+ إضافة درس" }).click();
    const lessonForm1 = unit1Box.locator("form").filter({ hasText: "إضافة درس" });
    await lessonForm1.locator('input[placeholder*="اسم الدرس (بالعربية)"]').fill("تحليل بيج أوه");
    await lessonForm1.locator('input[placeholder*="اسم الدرس (بالإنجليزية)"]').fill("Big O Analysis");
    await lessonForm1.getByRole("button", { name: "+ إضافة درس" }).click();
    await expect(page.getByText("تحليل بيج أوه")).toBeVisible();

    // Add Lesson 2 in Unit 1
    await unit1Box.getByRole("button", { name: "+ إضافة درس" }).click();
    const lessonForm2 = unit1Box.locator("form").filter({ hasText: "إضافة درس" });
    await lessonForm2.locator('input[placeholder*="اسم الدرس (بالعربية)"]').fill("علاقات التكرار");
    await lessonForm2.locator('input[placeholder*="اسم الدرس (بالإنجليزية)"]').fill("Recurrence Relations");
    await lessonForm2.getByRole("button", { name: "+ إضافة درس" }).click();
    await expect(page.getByText("علاقات التكرار")).toBeVisible();

    // Add Lesson 3 in Unit 2
    const unit2Box = page
      .locator('[data-testid="unit-card"]')
      .filter({ has: page.getByRole("heading", { name: "الوحدة الثانية: الرسوم" }) });
    await unit2Box.getByRole("button", { name: "+ إضافة درس" }).click();
    const lessonForm3 = unit2Box.locator("form").filter({ hasText: "إضافة درس" });
    await lessonForm3.locator('input[placeholder*="اسم الدرس (بالعربية)"]').fill("خوارزمية ديكسترا");
    await lessonForm3.locator('input[placeholder*="اسم الدرس (بالإنجليزية)"]').fill("Dijkstra Algorithm");
    await lessonForm3.getByRole("button", { name: "+ إضافة درس" }).click();
    await expect(page.getByText("خوارزمية ديكسترا")).toBeVisible();

    // Move Lesson 2 ("علاقات التكرار") to Unit 2
    const moveToUnitSelect = page.getByRole("combobox", { name: "نقل إلى وحدة علاقات التكرار" });
    await moveToUnitSelect.selectOption({ index: 1 });

    // Reorder units: move Unit 1 down
    const unit1Header = page.locator("div").filter({ hasText: "الوحدة الأولى: التعقيد" }).first();
    await unit1Header.getByRole("button", { name: /أسفل الوحدة الأولى/ }).click();
    await expect(page.getByRole("heading", { level: 2 }).first()).toContainText("الوحدة الثانية: الرسوم");
    await page.waitForTimeout(1000);

    // 5. Reload and assert persistence
    await page.reload();
    await expect(page.getByRole("heading", { level: 2 }).first()).toContainText("الوحدة الثانية: الرسوم");
    await expect(page.getByText("علاقات التكرار")).toBeVisible();
    await expect(page.getByText("خوارزمية ديكسترا")).toBeVisible();

    // Take screenshot of Structure tab on desktop
    if (testInfo.project.name === "desktop") {
      await page.screenshot({ path: "docs/screenshots/course-editor-structure-desktop.png", fullPage: true });
    }

    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
  });

  test("2. Submit with zero lessons shows the empty_course message (use a second course)", async ({
    page,
  }, testInfo) => {
    const errors = collectConsoleErrors(page);
    const suffix = `${testInfo.project.name}-${Date.now()}`;
    const teacherEmail = `teach2-${suffix}@nata3lm.test`;
    const courseSlug = `empty-${suffix}`;

    await signUpAndVerify(page, teacherEmail, "Teacher Two");
    await grantRole(teacherEmail, "teacher");

    // Create course without lessons
    await page.goto("/ar/teach/courses/new");
    await page.locator('input[placeholder="مثال: تراكيب البيانات"]').fill("مادة فارغة");
    await page.locator('input[placeholder="e.g. Data Structures"]').fill("Empty Course");
    await page.locator('input[placeholder="e.g. data-structures"]').fill(courseSlug);
    await page.getByRole("button", { name: "إنشاء المادة" }).click();

    await expect(page).toHaveURL(new RegExp(`/ar/teach/courses/[0-9a-f-]+`));

    // Switch to Review tab and submit
    await page.getByRole("link", { name: "المراجعة والنشر" }).click();
    await page.getByRole("button", { name: "إرسال للمراجعة" }).click();

    // Assert error message
    await expect(page.getByText("لا يمكن إرسال المادة للمراجعة بدون إضافة دروس على الأقل")).toBeVisible();

    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
  });

  test("3. Submit -> editor turns read-only; admin sees it in admin/reviews, requests changes with a note -> teacher sees the note and can edit again -> resubmit -> admin approves -> course appears at /ar/courses/<slug>", async ({
    page,
  }, testInfo) => {
    test.setTimeout(150_000);
    const errors = collectConsoleErrors(page);
    const suffix = `${testInfo.project.name}-${Date.now()}`;
    const teacherEmail = `teach3-${suffix}@nata3lm.test`;
    const adminEmail = `admin3-${suffix}@nata3lm.test`;
    const courseSlug = `publish-${suffix}`;
    const courseTitleAr = `مادة النشر الكامل ${suffix}`;
    const courseTitleEn = `Full Publish Course ${suffix}`;

    // 1. Teacher creates course with a unit and a lesson
    await signUpAndVerify(page, teacherEmail, "Teacher Three");
    await grantRole(teacherEmail, "teacher");

    await page.goto("/ar/teach/courses/new");
    await page.locator('input[placeholder="مثال: تراكيب البيانات"]').fill(courseTitleAr);
    await page.locator('input[placeholder="e.g. Data Structures"]').fill(courseTitleEn);
    await page.locator('input[placeholder="e.g. data-structures"]').fill(courseSlug);
    await page.getByRole("button", { name: "إنشاء المادة" }).click();
    await expect(page).toHaveURL(new RegExp(`/ar/teach/courses/[0-9a-f-]+`));
    const courseUrl = page.url();

    // Add unit and lesson
    await page.getByRole("link", { name: "المحتوى والدروس" }).click();
    await page.getByRole("button", { name: "+ إضافة وحدة جديدة" }).click();
    const addUnitForm = page.locator("form").filter({ hasText: "إضافة وحدة جديدة" });
    await addUnitForm.locator('input[placeholder*="اسم الوحدة (بالعربية)"]').fill("الوحدة التمهيدية");
    await addUnitForm.locator('input[placeholder*="اسم الوحدة (بالإنجليزية)"]').fill("Intro Unit");
    await addUnitForm.getByRole("button", { name: "+ إضافة وحدة جديدة" }).click();

    const unitBox = page
      .locator('[data-testid="unit-card"]')
      .filter({ has: page.getByRole("heading", { name: "الوحدة التمهيدية" }) });
    await unitBox.getByRole("button", { name: "+ إضافة درس" }).click();
    const addLessonForm = unitBox.locator("form").filter({ hasText: "إضافة درس" });
    await addLessonForm.locator('input[placeholder*="اسم الدرس (بالعربية)"]').fill("مقدمة المادة");
    await addLessonForm.locator('input[placeholder*="اسم الدرس (بالإنجليزية)"]').fill("Course Intro");
    await addLessonForm.getByRole("button", { name: "+ إضافة درس" }).click();
    await expect(page.getByText("مقدمة المادة")).toBeVisible();

    // 2. Submit for review
    await page.getByRole("link", { name: "المراجعة والنشر" }).click();
    await page.locator('textarea[id="review-note"]').fill("يرجى مراجعة محتوى المادة ووحداتها");
    await page.getByRole("button", { name: "إرسال للمراجعة" }).click();

    // Editor turns read-only
    await expect(page.getByText("المادة قيد المراجعة حاليًا من قبل الإدارة ولا يمكن تعديلها").first()).toBeVisible();

    // 3. Admin logs in and opens /ar/admin/reviews
    await signOut(page);
    await signUpAndVerify(page, adminEmail, "Super Admin");
    await grantRole(adminEmail, "super_admin");

    await page.goto("/ar/admin/reviews");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("مراجعة الكورسات");
    await expect(page.getByText(courseTitleAr)).toBeVisible();

    // Take mobile screenshot of review queue
    if (testInfo.project.name === "mobile") {
      await page.screenshot({ path: "docs/screenshots/review-queue-mobile.png", fullPage: true });
    }

    // Admin requests changes with note
    const courseRow = page.locator("tr").filter({ hasText: courseTitleAr }).first();
    await courseRow.getByRole("button", { name: "طلب تعديلات" }).click();
    await page.locator('textarea[id="decision-note"]').fill("يرجى إضافة مزيد من التفاصيل للدرس الأول");
    await page.getByRole("button", { name: "إرسال طلب التعديلات" }).click();
    // router.refresh() may clear the toast before we see it, so wait for the durable outcome.
    await expect(courseRow).toHaveCount(0, { timeout: 15_000 });

    // 4. Teacher signs back in
    await signOut(page);
    await signIn(page, teacherEmail);
    await page.goto(courseUrl);

    // Teacher can edit again and sees admin note in Review tab
    await page.getByRole("link", { name: "المراجعة والنشر" }).click();
    await expect(page.getByText("يرجى إضافة مزيد من التفاصيل للدرس الأول")).toBeVisible();
    await expect(page.getByRole("button", { name: "إرسال للمراجعة" })).toBeVisible();

    // Resubmit
    await page.locator('textarea[id="review-note"]').fill("تمت مراجعة المطلوب وإرساله");
    await page.getByRole("button", { name: "إرسال للمراجعة" }).click();
    await expect(page.getByText("المادة قيد المراجعة حاليًا من قبل الإدارة ولا يمكن تعديلها").first()).toBeVisible();

    // 5. Admin logs in and approves
    await signOut(page);
    await signIn(page, adminEmail);
    await page.goto("/ar/admin/reviews");
    await expect(page.getByText(courseTitleAr)).toBeVisible();

    const courseRowApprove = page.locator("tr").filter({ hasText: courseTitleAr }).first();
    await courseRowApprove.getByRole("button", { name: "قبول ونشر" }).click();
    await page.locator("form").getByRole("button", { name: "قبول ونشر" }).click();
    await expect(courseRowApprove).toHaveCount(0, { timeout: 15_000 });

    // 6. The course appears at /ar/courses/<slug>
    await page.goto(`/ar/courses/${courseSlug}`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(courseTitleAr);
    await expect(page.getByText("مقدمة المادة")).toBeVisible();

    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
  });

  test("4. Admin sets the teacher's share to 40%; an assistant admin doesn't see the share field", async ({
    page,
  }, testInfo) => {
    const errors = collectConsoleErrors(page);
    const suffix = `${testInfo.project.name}-${Date.now()}`;
    const teacherEmail = `teach4-${suffix}@nata3lm.test`;
    const superAdminEmail = `sadmin4-${suffix}@nata3lm.test`;
    const asstAdminEmail = `asst4-${suffix}@nata3lm.test`;

    // Sign up teacher
    await signUpAndVerify(page, teacherEmail, "Teacher Four");
    await grantRole(teacherEmail, "teacher");
    await signOut(page);

    // Super Admin sets share
    await signUpAndVerify(page, superAdminEmail, "Super Admin Four");
    await grantRole(superAdminEmail, "super_admin");

    await page.goto("/ar/admin/courses");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("جميع المواد");

    // Open staff panel for demo course
    const demoRow = page.locator("tr").filter({ hasText: "تراكيب البيانات" }).first();
    await demoRow.getByRole("button", { name: "فريق العمل" }).click();

    // Lookup teacher
    await page.locator('input[placeholder="البريد الإلكتروني للعضو"]').fill(teacherEmail);
    await page.getByRole("button", { name: "بحث" }).click();
    await expect(page.getByText("Teacher Four")).toBeVisible();

    // Set share to 40%
    const shareInput = page.locator('input[id="staff-share"]');
    await expect(shareInput).toBeVisible();
    await shareInput.fill("40");
    await page.getByRole("button", { name: "حفظ العضو" }).click();

    // Verify 40% shows in staff list
    await expect(page.locator('[data-testid="staff-member"]').filter({ hasText: "40%" }).first()).toBeVisible();
    await signOut(page);

    // Assistant admin checks courses - does NOT see revenue share field
    await signUpAndVerify(page, asstAdminEmail, "Assistant Admin");
    await grantRole(asstAdminEmail, "assistant_admin");

    await page.goto("/ar/admin/courses");
    const demoRowAsst = page.locator("tr").filter({ hasText: "تراكيب البيانات" }).first();
    await demoRowAsst.getByRole("button", { name: "فريق العمل" }).click();

    // Lookup teacher
    await page.locator('input[placeholder="البريد الإلكتروني للعضو"]').fill(teacherEmail);
    await page.getByRole("button", { name: "بحث" }).click();
    await expect(page.getByText("Teacher Four")).toBeVisible();

    // Verify share field is NOT in the DOM
    await expect(page.locator('input[id="staff-share"]')).toHaveCount(0);

    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
  });

  test("5. Admin adds a branch to a university in admin/catalog; it appears in the course form", async ({
    page,
  }, testInfo) => {
    const errors = collectConsoleErrors(page);
    const suffix = `${testInfo.project.name}-${Date.now()}`;
    const adminEmail = `admin5-${suffix}@nata3lm.test`;
    const branchSlug = `jumum-${suffix}`;

    await signUpAndVerify(page, adminEmail, "Admin Five");
    await grantRole(adminEmail, "super_admin");

    // Admin visits /ar/admin/catalog
    await page.goto("/ar/admin/catalog");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("إدارة الجامعات والمسارات");

    // Add branch to Umm Al-Qura
    const uquCard = page.locator('[data-testid="university-card"]').filter({ hasText: "جامعة أم القرى" });
    await uquCard.getByRole("button", { name: "+ إضافة فرع" }).click();

    const branchNameAr = `فرع الجموم ${suffix}`;
    const branchNameEn = `Al-Jumum Campus ${suffix}`;

    await page.locator('input[placeholder="الاسم بالعربية"]').fill(branchNameAr);
    await page.locator('input[placeholder="الاسم بالإنجليزية"]').fill(branchNameEn);
    await page.locator('input[placeholder="الاسم اللطيف (Slug)"]').fill(branchSlug);
    await uquCard.getByRole("button", { name: "حفظ" }).click();

    // Verify branch appears in catalog
    await expect(page.getByText(branchNameAr)).toBeVisible();

    // Navigate to /ar/teach/courses/new and verify branch is in the checkbox list
    await page.goto("/ar/teach/courses/new");
    await expect(page.getByText(branchNameAr)).toBeVisible();

    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
  });

  test("6. A student opening /ar/teach or /ar/admin/reviews gets 404. 375px: no horizontal scroll (tables scroll in a box), no console errors", async ({
    page,
  }, testInfo) => {
    const errors = collectConsoleErrors(page);
    const suffix = `${testInfo.project.name}-${Date.now()}`;
    const studentEmail = `student6-${suffix}@nata3lm.test`;

    await signUpAndVerify(page, studentEmail, "Normal Student");

    // Attempting /ar/teach as student gives 404
    await page.goto("/ar/teach");
    await expect(page.getByRole("heading", { name: "الصفحة دي مش موجودة" })).toBeVisible();

    // Attempting /ar/admin/reviews as student gives 404
    await page.goto("/ar/admin/reviews");
    await expect(page.getByRole("heading", { name: "الصفحة دي مش موجودة" })).toBeVisible();

    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
  });
});
