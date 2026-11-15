import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq, like } from "drizzle-orm";
import { createDb } from "@/server/db/client";
import { auditLog, settings } from "@/server/db/schema";
import { ForbiddenError, type Actor } from "@/server/common/permissions";
import {
  ACTIVE_THEME_KEY,
  activateTheme,
  getActiveThemeState,
  overridesKey,
  resetThemeOverrides,
  saveThemeOverrides,
} from "@/server/modules/settings/service/themes.service";
import { DEFAULT_THEME } from "@/themes/registry";

const db = createDb(process.env.DATABASE_URL!);
const admin: Actor = { id: "test-admin", roles: ["super_admin"] };
const teacher: Actor = { id: "test-teacher", roles: ["teacher", "assistant_admin"] };

async function clean() {
  await db.delete(settings).where(like(settings.key, "theme.%"));
  await db.delete(auditLog).where(like(auditLog.actorId, "test-%"));
}

// The suite shares the dev database: keep the real theme settings and put them back afterwards,
// or every test run would silently switch the live site back to the default theme.
let saved: (typeof settings.$inferSelect)[] = [];
beforeAll(async () => {
  saved = await db.select().from(settings).where(like(settings.key, "theme.%"));
});
beforeEach(clean);
afterAll(async () => {
  await clean();
  if (saved.length) await db.insert(settings).values(saved);
  await db.$client.end();
});

describe("themes service (real Postgres)", () => {
  it("falls back to the default theme when nothing is stored", async () => {
    expect(await getActiveThemeState(db)).toEqual({ id: DEFAULT_THEME, overrides: null });
  });

  it("persists the active theme and overrides, and audits each change", async () => {
    await activateTheme(db, admin, "bosla");
    await saveThemeOverrides(db, admin, "bosla", { primary: "#123456", mode: "dark" });
    expect(await getActiveThemeState(db)).toEqual({ id: "bosla", overrides: { primary: "#123456", mode: "dark" } });

    const audit = await db.select().from(auditLog).where(eq(auditLog.actorId, admin.id));
    expect(audit.map((a) => a.action).sort()).toEqual(["theme.activate", "theme.customize"]);

    await resetThemeOverrides(db, admin, "bosla");
    expect((await getActiveThemeState(db)).overrides).toBeNull();
  });

  it("refuses non-super-admins and leaves data untouched", async () => {
    await expect(activateTheme(db, teacher, "bosla")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(saveThemeOverrides(db, null, "bosla", { primary: "#000000" })).rejects.toBeInstanceOf(ForbiddenError);
    expect(await db.select().from(settings).where(like(settings.key, "theme.%"))).toHaveLength(0);
  });

  it("rejects unknown themes and invalid overrides", async () => {
    await expect(activateTheme(db, admin, "nope")).rejects.toThrow(/Unknown theme/);
    await expect(saveThemeOverrides(db, admin, "bosla", { primary: "red" })).rejects.toThrow();
  });

  it("ignores corrupt stored values instead of breaking pages", async () => {
    await db.insert(settings).values([
      { key: ACTIVE_THEME_KEY, value: "removed-theme" },
      { key: overridesKey(DEFAULT_THEME), value: { primary: "javascript:alert(1)" } },
    ]);
    expect(await getActiveThemeState(db)).toEqual({ id: DEFAULT_THEME, overrides: null });
  });
});
