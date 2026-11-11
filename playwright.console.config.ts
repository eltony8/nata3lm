import { defineConfig, devices } from "@playwright/test";

const port = 3102;

export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "theme-console.spec.ts",
  timeout: 180_000,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure" },
  projects: [
    { name: "console-mobile", use: { ...devices["Pixel 7"], viewport: { width: 375, height: 812 } } },
    { name: "console-desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } } },
  ],
  webServer: {
    command: `pnpm dev --port ${port}`,
    port,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      FORCE_THEME: "console",
      BETTER_AUTH_URL: `http://localhost:${port}`,
      BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET || "dev-only-secret-change-me-0123456789abcdef",
      SUPER_ADMIN_EMAILS: "admin@nata3lm.test,admin-mobile@nata3lm.test,admin-desktop@nata3lm.test",
      AUTH_RATE_LIMIT_MAX: "100000",
    },
  },
});
