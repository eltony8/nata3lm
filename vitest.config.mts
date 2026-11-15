import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const dir = (p: string) => fileURLToPath(new URL(p, import.meta.url));
// Same aliases as tsconfig.json: backend/, shared/, frontend/src/ (most specific first).
const alias = [
  { find: /^@\/server\//, replacement: dir("./backend/") },
  { find: /^@shared\//, replacement: dir("./shared/") },
  { find: /^@\//, replacement: dir("./frontend/src/") },
  // `server-only` throws outside React Server Components; tests run server code directly.
  { find: /^server-only$/, replacement: dir("./tests/support/empty.ts") },
];

export default defineConfig({
  resolve: { alias },
  test: {
    projects: [
      { resolve: { alias }, test: { name: "unit", include: ["tests/unit/**/*.test.ts"], environment: "node" } },
      {
        resolve: { alias },
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          environment: "node",
          setupFiles: ["tests/support/load-env.ts"],
          fileParallelism: false,
        },
      },
    ],
  },
});
