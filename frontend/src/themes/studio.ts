import "server-only";
import type { CurrentUser } from "@/server/auth/session";
import { loadThemeStudioState } from "@/server/modules/reports/controller/admin.queries";
import { mergeOptions, overridesToCssVars } from "@shared/theme-options";
import { loadTheme } from "@/themes/registry";

/**
 * Theme Studio: every installed theme with its manifest, saved overrides, the merged options
 * and the CSS variables the overrides produce (for live previews inside the studio).
 */
export async function loadThemeStudio(user: CurrentUser) {
  const state = await loadThemeStudioState(user);
  const themes = await Promise.all(
    state.themes.map(async (t) => {
      const mod = await loadTheme(t.id);
      return {
        ...t,
        manifest: mod.manifest,
        options: mergeOptions(mod.manifest.defaults, t.overrides),
        cssVars: overridesToCssVars(t.overrides),
      };
    }),
  );
  return { activeId: state.activeId, themes };
}
