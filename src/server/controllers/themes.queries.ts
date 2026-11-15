import "server-only";
import { db } from "@/server/db/client";
import { getActiveThemeState } from "@/server/services/themes.service";

export type { ActiveThemeState } from "@/server/dto/themes.dto";

/** The active theme and its overrides (cached by `getActiveTheme` in src/themes/resolve.ts). */
export const loadActiveThemeState = () => getActiveThemeState(db());
