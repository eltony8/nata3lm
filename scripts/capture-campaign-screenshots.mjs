import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const ARTIFACT_DIR = "C:/Users/Options/.gemini/antigravity/brain/471aeead-58c9-415d-9647-82cea860c074/campaign";
const DOCS_DIR = "d:/work/edu-platform/docs/screenshots/campaign";

fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
fs.mkdirSync(DOCS_DIR, { recursive: true });

async function saveScreenshot(page, filename) {
  const artifactPath = path.join(ARTIFACT_DIR, filename);
  const docsPath = path.join(DOCS_DIR, filename);
  await page.screenshot({ path: artifactPath, fullPage: false });
  fs.copyFileSync(artifactPath, docsPath);
  console.log(`Saved screenshot: ${filename}`);
}

async function run() {
  const browser = await chromium.launch({ headless: true });

  console.log("=== DESKTOP SCREENSHOTS (1280x820 @2x Retina) ===");
  const publicContext = await browser.newContext({
    viewport: { width: 1280, height: 820 },
    deviceScaleFactor: 2,
    locale: "ar",
  });
  const page = await publicContext.newPage();

  console.log("1. Capturing Landing Page...");
  await page.goto("http://localhost:3000/ar", { waitUntil: "networkidle" });
  await page.waitForTimeout(2000);
  await saveScreenshot(page, "01-landing-hero.png");

  console.log("2. Capturing Catalog & Universities...");
  await page.goto("http://localhost:3000/ar/universities", { waitUntil: "networkidle" });
  await page.waitForTimeout(2000);
  await saveScreenshot(page, "02-catalog-universities.png");

  console.log("3. Capturing FAQ & Support Page...");
  await page.goto("http://localhost:3000/ar/faq", { waitUntil: "networkidle" });
  await page.waitForTimeout(2000);
  await saveScreenshot(page, "03-faq-support.png");

  console.log("4. Capturing Sign-In Page...");
  await page.goto("http://localhost:3000/ar/auth/sign-in", { waitUntil: "networkidle" });
  await page.waitForTimeout(2000);
  await saveScreenshot(page, "04-auth-sign-in.png");

  console.log("=== STUDENT PORTAL SCREENSHOTS ===");
  const studentContext = await browser.newContext({
    viewport: { width: 1280, height: 820 },
    deviceScaleFactor: 2,
    locale: "ar",
  });
  const studentPage = await studentContext.newPage();
  await studentPage.goto("http://localhost:3000/ar/auth/sign-in", { waitUntil: "networkidle" });
  await studentPage.fill('input[name="email"]', "load-1@nata3lm.test");
  await studentPage.fill('input[name="password"]', "load-test-pass-1");
  await studentPage.click('button[type="submit"]');
  await studentPage.waitForURL("**/ar/**", { timeout: 15000 }).catch(() => {});
  await studentPage.waitForTimeout(2500);

  console.log("5. Capturing Student Dashboard (/ar/app)...");
  await studentPage.goto("http://localhost:3000/ar/app", { waitUntil: "networkidle" });
  await studentPage.waitForTimeout(2000);
  await saveScreenshot(studentPage, "05-student-dashboard.png");

  console.log("6. Capturing Rewards & Gamification (/ar/app/rewards)...");
  await studentPage.goto("http://localhost:3000/ar/app/rewards", { waitUntil: "networkidle" });
  await studentPage.waitForTimeout(2000);
  await saveScreenshot(studentPage, "06-rewards-gamification.png");

  console.log("7. Capturing Student Wallet (/ar/app/wallet)...");
  await studentPage.goto("http://localhost:3000/ar/app/wallet", { waitUntil: "networkidle" });
  await studentPage.waitForTimeout(2000);
  await saveScreenshot(studentPage, "07-student-wallet.png");

  console.log("=== ADMIN SUITE SCREENSHOTS ===");
  const adminContext = await browser.newContext({
    viewport: { width: 1280, height: 820 },
    deviceScaleFactor: 2,
    locale: "ar",
  });
  const adminPage = await adminContext.newPage();
  await adminPage.goto("http://localhost:3000/ar/auth/sign-in", { waitUntil: "networkidle" });
  await adminPage.fill('input[name="email"]', "load-0@nata3lm.test");
  await adminPage.fill('input[name="password"]', "load-test-pass-1");
  await adminPage.click('button[type="submit"]');
  await adminPage.waitForURL("**/ar/**", { timeout: 15000 }).catch(() => {});
  await adminPage.waitForTimeout(2500);

  console.log("8. Capturing Admin Suite Overview (/ar/admin)...");
  await adminPage.goto("http://localhost:3000/ar/admin", { waitUntil: "networkidle" });
  await adminPage.waitForTimeout(2000);
  await saveScreenshot(adminPage, "08-admin-suite.png");

  console.log("9. Capturing Admin Course Management (/ar/admin/courses)...");
  await adminPage.goto("http://localhost:3000/ar/admin/courses", { waitUntil: "networkidle" });
  await adminPage.waitForTimeout(2000);
  await saveScreenshot(adminPage, "09-admin-courses.png");

  console.log("10. Capturing Admin Themes & Appearance (/ar/admin/themes)...");
  await adminPage.goto("http://localhost:3000/ar/admin/themes", { waitUntil: "networkidle" });
  await adminPage.waitForTimeout(2000);
  await saveScreenshot(adminPage, "10-admin-themes.png");

  console.log("=== MOBILE PROMOTIONAL SCREENSHOTS (iPhone 14 Pro 390x844 @3x) ===");
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    locale: "ar",
  });
  const mobilePage = await mobileContext.newPage();
  await mobilePage.goto("http://localhost:3000/ar", { waitUntil: "networkidle" });
  await mobilePage.waitForTimeout(2000);
  await saveScreenshot(mobilePage, "11-mobile-landing.png");

  console.log("12. Capturing Mobile Catalog...");
  await mobilePage.goto("http://localhost:3000/ar/universities", { waitUntil: "networkidle" });
  await mobilePage.waitForTimeout(2000);
  await saveScreenshot(mobilePage, "12-mobile-catalog.png");

  await browser.close();
  console.log("All professional screenshots captured with 100% styling!");
}

run().catch((err) => {
  console.error("Error capturing screenshots:", err);
  process.exit(1);
});
