import "server-only";
import { db } from "@/server/db/client";
import { getActiveThemeState } from "@/server/modules/settings/service/themes.service";

export type { ActiveThemeState } from "@/server/modules/settings/dto/themes.dto";

/** The active theme and its overrides (cached by `getActiveTheme` in src/themes/resolve.ts). */
export const loadActiveThemeState = () => getActiveThemeState(db());
