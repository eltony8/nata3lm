import type { ThemeModule, ThemeSlots } from "./contracts";
import { DEFAULT_THEME, type ThemeId } from "@shared/themes";

export { DEFAULT_THEME, isThemeId, themeIds, type ThemeId } from "@shared/themes";

/**
 * Every theme is a lazy import, so a page only ships the active theme's components.
 * Adding a theme = a folder under src/themes/<id> + one line here.
 */
const themes = {
  bosla: () => import("./bosla"),
  market: () => import("./market"),
  console: () => import("./console"),
  learnx: () => import("./learnx"),
  sama: () => import("./sama"),
  waha: () => import("./waha"),
} satisfies Record<ThemeId, () => Promise<{ default: ThemeModule }>>;

export async function loadTheme(id: ThemeId): Promise<ThemeModule> {
  return (await themes[id]()).default;
}

/** The theme's slots, with any slot it doesn't implement taken from the default theme. */
export async function loadSlots(id: ThemeId): Promise<ThemeSlots> {
  const [theme, base] = await Promise.all([loadTheme(id), loadTheme(DEFAULT_THEME)]);
  return { ...(base.slots as ThemeSlots), ...theme.slots };
}
