import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/**
 * Layered backend (ADR-014): page → controller → service → repository → entity.
 * Each layer may only import the layers below it; these rules make a wrong import a lint error.
 */
const sql = { group: ["drizzle-orm", "drizzle-orm/*"], message: "SQL lives in src/server/repositories." };
const tables = {
  group: ["@/server/entities", "@/server/entities/*", "@/server/db/schema"],
  message: "Tables are queried only in src/server/repositories (use a repository).",
};
const repos = {
  group: ["@/server/repositories/*", "!@/server/repositories/types"],
  message: "Only services call repositories.",
};
const services = {
  group: ["@/server/services/*"],
  message: "Pages and components call src/server/controllers, not services (types come from src/server/dto).",
  allowTypeImports: true,
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/server/services/**/*.ts"],
    rules: { "no-restricted-imports": ["error", { patterns: [sql, tables] }] },
  },
  {
    files: ["src/server/controllers/**/*.ts"],
    rules: { "no-restricted-imports": ["error", { patterns: [sql, tables, repos] }] },
  },
  {
    files: ["src/app/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}", "src/themes/**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": ["error", { patterns: [sql, tables, repos, services] }] },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
