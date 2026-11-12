import { eq } from "drizzle-orm";
import type { Db } from "@/server/db/client";
import { auditLog, settings } from "@/server/db/schema";
import { assertCan, type Actor } from "@/server/permissions";
import { DEFAULT_THEME, isThemeId, themeIds, type ThemeId } from "@/themes/registry";
import { themeOverridesSchema, type ThemeOverrides } from "@/themes/options";

/** Settings keys owned by this service. */
export const ACTIVE_THEME_KEY = "theme.active";
export const overridesKey = (id: ThemeId) => `theme.overrides.${id}`;

export type ActiveThemeState = { id: ThemeId; overrides: ThemeOverrides | null };

async function readSetting(db: Db, key: string): Promise<unknown> {
  const rows = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, key)).limit(1);
  return rows[0]?.value ?? null;
}

/**
 * Active theme + its overrides. Anything invalid in the DB (a removed theme, a bad override)
 * falls back to safe defaults instead of breaking every page.
 */
export async function getActiveThemeState(db: Db): Promise<ActiveThemeState> {
  const stored = await readSetting(db, ACTIVE_THEME_KEY);
  const id = isThemeId(stored) ? stored : DEFAULT_THEME;
  const parsed = themeOverridesSchema.safeParse(await readSetting(db, overridesKey(id)));
  return { id, overrides: parsed.success ? parsed.data : null };
}

async function writeSetting(db: Db, actor: Actor, key: string, value: unknown, action: string) {
  await db.transaction(async (tx) => {
    const before = await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, key)).limit(1);
    if (value === null) {
      await tx.delete(settings).where(eq(settings.key, key));
    } else {
      await tx
        .insert(settings)
        .values({ key, value, updatedBy: actor.id })
        .onConflictDoUpdate({ target: settings.key, set: { value, updatedBy: actor.id, updatedAt: new Date() } });
    }
    await tx.insert(auditLog).values({
      actorId: actor.id,
      action,
      entity: "settings",
      entityId: key,
      before: before[0]?.value ?? null,
      after: value,
    });
  });
}

export async function activateTheme(db: Db, actor: Actor | null, id: string): Promise<void> {
  assertCan(actor, "theme.manage");
  if (!isThemeId(id)) throw new Error(`Unknown theme: ${id}`);
  await writeSetting(db, actor, ACTIVE_THEME_KEY, id, "theme.activate");
}

export async function saveThemeOverrides(
  db: Db,
  actor: Actor | null,
  id: string,
  input: unknown,
): Promise<ThemeOverrides> {
  assertCan(actor, "theme.manage");
  if (!isThemeId(id)) throw new Error(`Unknown theme: ${id}`);
  const overrides = themeOverridesSchema.parse(input);
  await writeSetting(db, actor, overridesKey(id), overrides, "theme.customize");
  return overrides;
}

export async function resetThemeOverrides(db: Db, actor: Actor | null, id: string): Promise<void> {
  assertCan(actor, "theme.manage");
  if (!isThemeId(id)) throw new Error(`Unknown theme: ${id}`);
  await writeSetting(db, actor, overridesKey(id), null, "theme.reset");
}

/** Theme Studio data (FR-121): the active theme and the saved overrides of every installed theme. */
export async function getThemeStudioState(db: Db, actor: Actor | null) {
  assertCan(actor, "theme.manage");
  const active = await getActiveThemeState(db);
  const themes = [];
  for (const id of themeIds) {
    const parsed = themeOverridesSchema.safeParse(await readSetting(db, overridesKey(id)));
    themes.push({ id, active: id === active.id, overrides: parsed.success ? parsed.data : null });
  }
  return { activeId: active.id, themes };
}
