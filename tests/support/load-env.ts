try {
  process.loadEnvFile(".env.local");
} catch {
  // CI sets DATABASE_URL directly.
}
if (!process.env.DATABASE_URL) throw new Error("Integration tests need DATABASE_URL (run `pnpm db:up`).");
