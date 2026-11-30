import { expect, test, type Locator, type Page } from "@playwright/test";
import { enrollUserInCourse, getLatestEmailLink, toRelativeUrl } from "./support/mailbox";
import { assessmentIdByTitle, courseIdBySlug, expireAttempt, makeCourseTeacher } from "./support/assessments-db";

/** T-010: quizzes, timed exams, assignments, grading and authoring. Needs `pnpm db:seed:demo-assessments`. */

const COURSE = "demo-data-structures";

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (
      m.type() === "error" &&
      !/youtube|google|ERR_BLOCKED_BY_CLIENT|cross-origin|Permissions policy violation/.test(m.text())
    )
      errors.push(m.text());
  });
  return errors;
}

async function noHorizontalScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
}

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

async function enrolledStudent(page: Page, prefix = "exam") {
  const user = makeUser(prefix);
  await signUp(page, user);
  await enrollUserInCourse(user.email, COURSE);
  return user;
}

async function startFromOverview(page: Page, titleEn: string) {
  const id = await assessmentIdByTitle(titleEn);
  await page.goto(`/ar/app/assessments/${id}`);
  await page.getByRole("button", { name: /^(ابدأ|كمّل المحاولة)$/ }).click();
  await expect(page).toHaveURL(/\/ar\/app\/exams\/[0-9a-f-]+$/);
  return page.url().split("/").pop()!;
}

async function submitAll(page: Page) {
  await page.getByRole("button", { name: "سلّم" }).last().click();
  await page.getByRole("button", { name: "أيوه، سلّم" }).click();
  await expect(page).toHaveURL(/\/result$/);
}

test.describe("Assessments (T-010)", () => {
  test("1. enrolled student takes the 6-type quiz from the course page and sees explanations", async ({ page }) => {
    const errors = collectErrors(page);
    await enrolledStudent(page, "quiz");

    await page.goto(`/ar/courses/${COURSE}`);
    await expect(page.getByRole("heading", { name: "الاختبارات والواجبات" })).toBeVisible();
    await page.getByRole("link", { name: /كويز: المصفوفات والستاك/ }).click();
    await page.getByRole("button", { name: "ابدأ" }).click();
    await expect(page).toHaveURL(/\/app\/exams\//);

    // 1 single, 2 multiple, 3 true/false, 4 order, 5 match, 6 fill (quiz keeps the authored order)
    await page.getByRole("radio", { name: "O(1)" }).check();
    await page.getByRole("button", { name: "اللي بعده" }).click();
    for (const o of ["Array", "Stack", "Queue"]) await page.getByRole("checkbox", { name: o }).check();
    await page.getByRole("button", { name: "اللي بعده" }).click();
    await page.getByRole("radio", { name: "صح" }).check();
    await page.getByRole("button", { name: "اللي بعده" }).click();
    await expect(page.getByRole("button", { name: /^لتحت/ }).first()).toBeVisible();
    await page.getByRole("button", { name: "اللي بعده" }).click();
    await page.getByLabel("Stack").selectOption({ label: "push / pop" });
    await page.getByLabel("Queue").selectOption({ label: "enqueue / dequeue" });
    await page.getByLabel("Array").selectOption({ label: "index access" });
    await page.getByRole("button", { name: "اللي بعده" }).click();
    await page.getByRole("textbox").fill("fifo");
    await noHorizontalScroll(page);

    await submitAll(page);
    await expect(page.getByRole("heading", { name: "النتيجة" })).toBeVisible();
    // 5 of 6 at least (the ordering question may have been left in its shuffled order)
    await expect(page.getByText(/^(5|6) \/ 6$/)).toBeVisible();
    await expect(page.getByText("الكيو FIFO: أول واحد دخل هو أول واحد يطلع.")).toBeVisible();
    await noHorizontalScroll(page);
    expect(errors).toEqual([]);
  });

  test("2. timed exam: reload resumes with the server deadline and saved answers, submit gives a score", async ({
    page,
  }) => {
    await enrolledStudent(page);
    await startFromOverview(page, "Short exam (2 minutes)");

    const timer = page.locator('[aria-label="الوقت الفاضل"]');
    await expect(timer).toHaveText(/^0[01]:[0-5]\d$/);
    // Answer the first question shown (exam order is shuffled per attempt).
    await page.locator("fieldset").first().waitFor();
    const radios = page.getByRole("radio");
    if (await radios.count()) await radios.first().check();
    else await page.getByRole("textbox").fill("log n");
    await expect(page.getByText("اتحفظ")).toBeVisible({ timeout: 10_000 });

    await page.reload();
    await expect(timer).toHaveText(/^0[01]:[0-5]\d$/);
    const answered = page.getByRole("button", { name: /متجاوب$/ });
    await expect(answered).toHaveCount(3);
    await expect(page.getByRole("button", { name: /: متجاوب$/ })).toHaveCount(1);

    await submitAll(page);
    await expect(page.getByText(/^\d \/ 3$/)).toBeVisible();
  });

  test("3. exam whose deadline passed: saving shows time up, then the results", async ({ page }) => {
    await enrolledStudent(page);
    const attemptId = await startFromOverview(page, "Short exam (2 minutes)");
    await expireAttempt(attemptId);
    await page.locator("fieldset").first().waitFor();
    const radios = page.getByRole("radio");
    if (await radios.count()) await radios.first().check();
    else await page.getByRole("textbox").fill("x");
    await expect(page.getByText("الوقت خلص. بنودّيك للنتيجة…")).toBeVisible({ timeout: 10_000 });
    await expect(page).toHaveURL(/\/result$/, { timeout: 15_000 });
    await expect(page.getByText("اتسلّم لوحده لما الوقت خلص")).toBeVisible();
  });

  test("4. assignment: student submits, teacher grades, student sees score and feedback", async ({ browser }) => {
    const studentPage = await (await browser.newContext()).newPage();
    const student = await enrolledStudent(studentPage, "hw");
    const answer = `class Stack: # ${student.email}`;
    const hwId = await assessmentIdByTitle("Assignment: implement a stack");
    await studentPage.goto(`/ar/app/assessments/${hwId}`);
    await studentPage.getByLabel("أو اكتب الحل هنا").fill(answer);
    await studentPage.getByRole("button", { name: "سلّم الواجب" }).click();
    await expect(studentPage.getByText("مستني التصحيح.", { exact: false })).toBeVisible();

    const teacherPage = await (await browser.newContext()).newPage();
    const teacher = makeUser("teacher");
    await signUp(teacherPage, teacher);
    await makeCourseTeacher(teacher.email, COURSE);
    await teacherPage.goto("/ar/teach/grading");
    const card = teacherPage.locator("li", { hasText: answer }).first();
    await card.getByLabel("الدرجة (من 10)").fill("9");
    await card.getByLabel("ملاحظات المدرس").fill("شغل كويس، ناقص peek");
    await card.getByRole("button", { name: "سجّل الدرجة" }).click();
    await expect(card.getByText("اتسجلت الدرجة.")).toBeVisible();

    await studentPage.reload();
    await expect(studentPage.getByText("9/10")).toBeVisible();
    await expect(studentPage.getByText("شغل كويس، ناقص peek")).toBeVisible();
  });

  test("5. teacher creates a quiz with every question type; invalid questions show errors", async ({ page }) => {
    test.setTimeout(120_000);
    const teacher = makeUser("author");
    await signUp(page, teacher);
    await makeCourseTeacher(teacher.email, COURSE);
    const cid = await courseIdBySlug(COURSE);
    await page.goto(`/ar/teach/courses/${cid}/assessments`);
    await page.getByLabel("العنوان بالعربي").fill("كويز تجربة");
    await page.getByLabel("العنوان بالإنجليزي").fill(`E2E quiz ${Date.now()}`);
    await page.getByRole("button", { name: "اعمله" }).click();
    await expect(page).toHaveURL(/\/assessments\/[0-9a-f-]+$/);

    // Invalid: no prompt, no options.
    await page.getByRole("button", { name: "+ ضيف سؤال" }).click();
    await page.locator("form").filter({ visible: true }).last().getByRole("button", { name: "احفظ" }).click();
    await expect(page.locator("form [role=alert]").first()).toBeVisible();
    await page.locator("form").filter({ visible: true }).last().getByRole("button", { name: "رجوع" }).click();

    // The builder now uses type buttons and one input per option/pair.
    let savedCount = 0;
    const add = async (typeButton: string, fill: (form: Locator) => Promise<void>) => {
      savedCount += 1;
      await page.getByRole("button", { name: "+ ضيف سؤال" }).click();
      const form = page.locator("form").filter({ visible: true }).last();
      await form.getByRole("button", { name: typeButton, exact: true }).click();
      await form.getByLabel("السؤال (بالإنجليزي زي الامتحان)").fill(`Question ${typeButton}`);
      await form.getByLabel("معناه بالعربي").fill(`سؤال ${typeButton}`);
      await form.getByLabel("الشرح بالعربي (بيظهر بعد الإجابة)").fill("شرح");
      await fill(form);
      await form.getByRole("button", { name: "احفظ" }).click();
      // The prompt is also text inside the textarea, so wait for the durable list count instead.
      await expect(page.getByRole("heading", { name: `الأسئلة (${savedCount})` })).toBeVisible({ timeout: 15_000 });
      // The editor keeps its local state after a refresh; reload for a genuinely blank next form.
      await page.reload();
    };
    await add("اختيار واحد", async (form) => {
      await form.getByPlaceholder("اكتب الاختيار رقم 1...").fill("A");
      await form.getByPlaceholder("اكتب الاختيار رقم 2...").fill("B");
      await form.getByRole("button", { name: "+ إضافة اختيار" }).click();
      await form.getByPlaceholder("اكتب الاختيار رقم 3...").fill("C");
    });
    await add("أكتر من اختيار", async (form) => {
      await form.getByPlaceholder("اكتب الاختيار رقم 1...").fill("A");
      await form.getByPlaceholder("اكتب الاختيار رقم 2...").fill("B");
      await form.getByRole("button", { name: "+ إضافة اختيار" }).click();
      await form.getByPlaceholder("اكتب الاختيار رقم 3...").fill("C");
      await form.getByRole("checkbox", { name: "تحديد الاختيار 2 كإجابة صحيحة" }).check();
    });
    await add("صح وغلط", async () => {});
    await add("ترتيب", async (form) => {
      await form.getByPlaceholder("الخطوة 1...").fill("one");
      await form.getByPlaceholder("الخطوة 2...").fill("two");
      await form.getByRole("button", { name: "+ إضافة خطوة" }).click();
      await form.getByPlaceholder("الخطوة 3...").fill("three");
    });
    await add("توصيل", async (form) => {
      await form.getByPlaceholder("العنصر 1").fill("a");
      await form.getByPlaceholder("المقابل 1").fill("1");
      await form.getByPlaceholder("العنصر 2").fill("b");
      await form.getByPlaceholder("المقابل 2").fill("2");
    });
    await add("املا الفراغ", async (form) => {
      await form.getByLabel("الجملة وفيها ___ مكان الفراغ").fill("TCP is ___.");
      await form.getByPlaceholder("إجابة مقبولة 1").fill("reliable");
    });
    await add("مقالي / مسألة", async (form) => {
      await form.getByPlaceholder("اكتب خطوات الحل النموذجية لتظهر للطالب بعد التسليم...").fill("TCP is reliable.");
    });
    await expect(page.getByRole("heading", { name: "الأسئلة (7)" })).toBeVisible();
    await noHorizontalScroll(page);
  });
});
