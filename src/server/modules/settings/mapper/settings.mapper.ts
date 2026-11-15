import {
  settingDefaults,
  settingSchemas,
  type SettingKey,
  type SettingValue,
} from "@/server/modules/settings/dto/settings.dto";

/** Stored JSON → typed setting. An invalid or missing value becomes the default. */
export const settingsMapper = {
  toValue<K extends SettingKey>(key: K, raw: unknown): SettingValue<K> {
    const parsed = settingSchemas[key].safeParse(raw);
    return (parsed.success ? parsed.data : settingDefaults[key]) as SettingValue<K>;
  },
};
