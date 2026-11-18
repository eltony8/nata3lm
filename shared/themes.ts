/** Installed themes. The frontend registry maps each id to its components (src/themes/registry.ts). */
export const themeIds = ["bosla", "market", "console", "learnx", "sama", "waha"] as const;
export type ThemeId = (typeof themeIds)[number];
export const DEFAULT_THEME: ThemeId = "waha";

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && (themeIds as readonly string[]).includes(value);
}

/** Cache tag of the active theme (refreshed when an admin changes it). */
export const THEME_CACHE_TAG = "theme";
