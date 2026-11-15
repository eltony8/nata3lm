import type { ThemeId } from "@shared/themes";
import type { ThemeOverrides } from "@shared/theme-options";

/** Themes: the active theme and the Theme Studio view (overrides are validated by themeOverridesSchema). */

export type ActiveThemeState = { id: ThemeId; overrides: ThemeOverrides | null };

export type ThemeStudioDto = {
  activeId: ThemeId;
  themes: { id: ThemeId; active: boolean; overrides: ThemeOverrides | null }[];
};
