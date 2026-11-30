import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/**
 * Backend modules (ADR-014): backend/modules/<module>/{controller,service,repository,dto,mapper,entity}.
 * Calls go page → controller → service → repository → entity; each layer may only import the layers
 * below it (in any module). These rules make a wrong import a lint error.
 */
const sql = { group: ["drizzle-orm", "drizzle-orm/*"], message: "SQL lives in a module's repository/ folder." };
const tables = {
  group: ["@/server/modules/*/entity/*", "@/server/db/schema"],
  message: "Tables are queried only by repositories (call the module's repository from a service).",
};
const repos = {
  group: ["@/server/modules/*/repository/*"],
  message: "Only services call repositories.",
};
const services = {
  group: ["@/server/modules/*/service/*"],
  message: "Pages and components call a module's controller, not its service (types come from its dto).",
  allowTypeImports: true,
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  { settings: { next: { rootDir: "frontend/" } } },
  {
    files: ["backend/modules/*/service/**/*.ts"],
    rules: { "no-restricted-imports": ["error", { patterns: [sql, tables] }] },
  },
  {
    files: ["backend/modules/*/controller/**/*.ts"],
    rules: { "no-restricted-imports": ["error", { patterns: [sql, tables, repos] }] },
  },
  {
    files: ["frontend/src/**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": ["error", { patterns: [sql, tables, repos, services] }] },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "frontend/.next/**",
    "frontend/next-env.d.ts",
    // The Expo app in mobile/ is a standalone project with its own tooling (`pnpm --dir mobile lint`).
    "mobile/**",
  ]),
]);

export default eslintConfig;
