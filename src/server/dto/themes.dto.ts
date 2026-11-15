import type { ThemeId } from "@/themes/registry";
import type { ThemeOverrides } from "@/themes/options";

/** Themes: the active theme and the Theme Studio view (overrides are validated by themeOverridesSchema). */

export type ActiveThemeState = { id: ThemeId; overrides: ThemeOverrides | null };

export type ThemeStudioDto = {
  activeId: ThemeId;
  themes: { id: ThemeId; active: boolean; overrides: ThemeOverrides | null }[];
};
