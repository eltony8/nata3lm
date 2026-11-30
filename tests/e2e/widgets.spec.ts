import { expect, test, type Page } from "@playwright/test";

/**
 * T-011: every widget and lab kind renders inside a lesson (needs `pnpm db:seed:demo-widgets`).
 * The lesson is a free preview, so this runs signed out. Python (Pyodide) and SQL (sql.js) load
 * from jsDelivr inside Web Workers, so those steps need internet and allow up to 60 s.
 */
const LESSON = "/ar/learn/demo-data-structures/widgets-demo";

const VIZ = [
  "logic-gate",
  "truth-table",
  "logic-circuit",
  "kmap",
  "base-converter",
  "sort",
  "data-structures",
  "hash-table",
  "automaton",
  "parse-tree",
  "packet-flow",
  "diagram",
  "code-runner",
  "output-predict",
  "trace",
];
const LABS = ["code", "sql", "circuit", "ds", "trace", "mixed"];

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (
      m.type() === "error" &&
      !/youtube|google|ERR_BLOCKED_BY_CLIENT|cross-origin|jsdelivr|Permissions policy violation/.test(m.text())
    )
      errors.push(m.text());
  });
  return errors;
}

/** The blocks between one "viz: …"/"lab: …" heading and the next. */
const section = (page: Page, title: string) =>
  page.locator(`xpath=//h2[normalize-space()='${title}']/following-sibling::*[1]`);

test.describe("Lesson widgets and labs (T-011)", () => {
  test("every widget and lab renders without a settings error, no horizontal scroll, no console errors", async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.goto(LESSON);
    for (const name of VIZ) await expect(page.getByRole("heading", { name: `viz: ${name}` })).toBeVisible();
    for (const kind of LABS) await expect(page.getByRole("heading", { name: `lab: ${kind}` })).toBeVisible();
    // Widgets load lazily: wait until no loading placeholder is left.
    await expect(page.locator(".lw .animate-pulse, .animate-pulse.h-48")).toHaveCount(0, { timeout: 20_000 });
    await expect(page.getByText("التفاعل ده إعداداته فيها مشكلة")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test("a widget step works (sort: next step changes the state)", async ({ page }) => {
    await page.goto(LESSON);
    const sort = section(page, "viz: sort");
    const next = sort.getByRole("button", { name: "الخطوة اللي بعدها" });
    await expect(next).toBeVisible({ timeout: 20_000 });
    const before = await sort.innerText();
    await next.click();
    await expect.poll(() => sort.innerText()).not.toBe(before);
  });

  test("Python lab runs print(1) in a worker and passes", async ({ page }) => {
    // Pyodide is fetched from a CDN inside a worker; give it room on a loaded machine.
    test.setTimeout(180_000);
    await page.goto(LESSON);
    const lab = section(page, "lab: code");
    await lab.getByRole("button", { name: "اتأكد" }).click();
    await expect(lab.getByText(/كل الـ tests عدّت/)).toBeVisible({ timeout: 150_000 });
  });

  test("SQL lab returns rows", async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto(LESSON);
    const lab = section(page, "lab: sql");
    await lab.getByRole("button", { name: "نفّذ" }).click();
    await expect(lab.getByRole("cell", { name: "Omar" })).toBeVisible({ timeout: 60_000 });
    await expect(lab.getByRole("cell", { name: "Ali" })).toBeVisible();
  });
});
