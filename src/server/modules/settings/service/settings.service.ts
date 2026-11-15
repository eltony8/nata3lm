import type { Db } from "@/server/db/client";
import { assertCan, type Actor } from "@/server/common/permissions";
import {
  settingDefaults,
  settingSchemas,
  type SettingKey,
  type SettingValue,
} from "@/server/modules/settings/dto/settings.dto";
import { auditRepository } from "@/server/common/audit.repository";
import { settingsRepository } from "@/server/modules/settings/repository/settings.repository";
import { settingsMapper } from "@/server/modules/settings/mapper/settings.mapper";

/**
 * Platform settings with defaults. An invalid stored value falls back to the default, so a bad
 * row never breaks a page.
 */

export {
  settingDefaults,
  settingSchemas,
  type SettingKey,
  type SettingValue,
} from "@/server/modules/settings/dto/settings.dto";

const keys = Object.keys(settingSchemas) as SettingKey[];

export async function getSetting<K extends SettingKey>(db: Db, key: K): Promise<SettingValue<K>> {
  return settingsMapper.toValue(key, await settingsRepository.findValue(db, key));
}

export async function getAllSettings(db: Db) {
  const rows = await settingsRepository.findMany(db, keys);
  const out = { ...settingDefaults } as { [K in SettingKey]: SettingValue<K> };
  for (const row of rows) {
    const key = row.key as SettingKey;
    (out as Record<string, unknown>)[key] = settingsMapper.toValue(key, row.value);
  }
  return out;
}

export async function setSetting<K extends SettingKey>(db: Db, actor: Actor | null, key: K, value: unknown) {
  assertCan(actor, "settings.manage");
  if (!keys.includes(key)) throw new Error("Unknown setting");
  const parsed = settingSchemas[key].parse(value);
  await db.transaction(async (tx) => {
    const before = await settingsRepository.findValue(tx, key);
    await settingsRepository.upsert(tx, key, parsed, actor.id);
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: "settings.update",
      entity: "settings",
      entityId: key,
      before: before ?? null,
      after: parsed,
    });
  });
  return parsed;
}
