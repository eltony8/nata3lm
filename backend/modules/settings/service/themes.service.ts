import type { Db } from "@/server/db/client";
import { assertCan, type Actor } from "@/server/common/permissions";
import { auditRepository } from "@/server/common/audit.repository";
import { settingsRepository } from "@/server/modules/settings/repository/settings.repository";
import { DEFAULT_THEME, isThemeId, themeIds, type ThemeId } from "@shared/themes";
import { themeOverridesSchema, type ThemeOverrides } from "@shared/theme-options";
import type { ActiveThemeState, ThemeStudioDto } from "@/server/modules/settings/dto/themes.dto";

/** Settings keys owned by this service. */
export const ACTIVE_THEME_KEY = "theme.active";
export const overridesKey = (id: ThemeId) => `theme.overrides.${id}`;

export type { ActiveThemeState, ThemeStudioDto } from "@/server/modules/settings/dto/themes.dto";

const readSetting = async (db: Db, key: string): Promise<unknown> =>
  (await settingsRepository.findValue(db, key)) ?? null;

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
    const before = await settingsRepository.findValue(tx, key);
    if (value === null) await settingsRepository.delete(tx, key);
    else await settingsRepository.upsert(tx, key, value, actor.id);
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action,
      entity: "settings",
      entityId: key,
      before: before ?? null,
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
export async function getThemeStudioState(db: Db, actor: Actor | null): Promise<ThemeStudioDto> {
  assertCan(actor, "theme.manage");
  const active = await getActiveThemeState(db);
  const themes: ThemeStudioDto["themes"] = [];
  for (const id of themeIds) {
    const parsed = themeOverridesSchema.safeParse(await readSetting(db, overridesKey(id)));
    themes.push({ id, active: id === active.id, overrides: parsed.success ? parsed.data : null });
  }
  return { activeId: active.id, themes };
}
