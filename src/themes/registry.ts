import type { ThemeModule, ThemeSlots } from "./contracts";

/**
 * Every theme is a lazy import, so a page only ships the active theme's components.
 * Adding a theme = a folder under src/themes/<id> + one line here.
 */
const themes = {
  bosla: () => import("./bosla"),
  market: () => import("./market"),
  console: () => import("./console"),
  learnx: () => import("./learnx"),
} satisfies Record<string, () => Promise<{ default: ThemeModule }>>;

export type ThemeId = keyof typeof themes;
export const DEFAULT_THEME: ThemeId = "learnx";
export const themeIds = Object.keys(themes) as ThemeId[];

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && Object.hasOwn(themes, value);
}

export async function loadTheme(id: ThemeId): Promise<ThemeModule> {
  return (await themes[id]()).default;
}

/** The theme's slots, with any slot it doesn't implement taken from the default theme. */
export async function loadSlots(id: ThemeId): Promise<ThemeSlots> {
  const [theme, base] = await Promise.all([loadTheme(id), loadTheme(DEFAULT_THEME)]);
  return { ...(base.slots as ThemeSlots), ...theme.slots };
}
