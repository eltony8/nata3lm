import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { loadActiveThemeState, type ActiveThemeState } from "@/server/modules/settings/controller/themes.queries";
import { DEFAULT_THEME, isThemeId, loadTheme } from "./registry";
import { mergeOptions, overridesToCssVars } from "@shared/theme-options";

import { THEME_CACHE_TAG } from "@shared/themes";

export { THEME_CACHE_TAG };

/** Cached for every visitor; a theme change calls updateTag(THEME_CACHE_TAG) (Theme Studio, S9.5). */
async function cachedThemeState(): Promise<ActiveThemeState> {
  "use cache";
  cacheTag(THEME_CACHE_TAG);
  // Short life so a build-time fallback (DB unreachable while prerendering) heals quickly.
  cacheLife("minutes");
  try {
    return await loadActiveThemeState();
  } catch (error) {
    // The site must still render if the DB is unreachable; log so it doesn't go unnoticed.
    console.error("[theme] falling back to default theme:", error);
    return { id: DEFAULT_THEME, overrides: null };
  }
}

/**
 * FORCE_THEME=<id> renders every page with that theme and no overrides. For local previews,
 * screenshots and E2E of a theme before the Theme Studio exists. Never set it in production.
 */
function forcedTheme(): ActiveThemeState | null {
  const id = process.env.FORCE_THEME;
  return id && isThemeId(id) ? { id, overrides: null } : null;
}

export async function getActiveTheme() {
  const state = forcedTheme() ?? (await cachedThemeState());
  const theme = await loadTheme(state.id);
  return {
    id: state.id,
    manifest: theme.manifest,
    options: mergeOptions(theme.manifest.defaults, state.overrides),
    cssVars: overridesToCssVars(state.overrides),
  };
}
