import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

/**
 * Same tests and settings as playwright.config.ts, but on its own port and output folder, so two
 * agents can run E2E at the same time in this one working copy without sharing a server or
 * trace files. Port via E2E_PORT (default 3200). Run `pnpm build` first.
 *
 *   E2E_PORT=3200 pnpm exec playwright test -c playwright.isolated.config.ts tests/e2e/<spec>.ts
 */
const port = Number(process.env.E2E_PORT ?? 3200);

export default defineConfig({
  ...base,
  outputDir: `test-results-${port}`,
  use: { ...base.use, baseURL: `http://localhost:${port}` },
  webServer: {
    ...(base.webServer as object),
    command: `pnpm start --port ${port}`,
    port,
    reuseExistingServer: false,
    env: {
      ...((base.webServer as { env?: Record<string, string> }).env ?? {}),
      BETTER_AUTH_URL: `http://localhost:${port}`,
    },
  },
});
