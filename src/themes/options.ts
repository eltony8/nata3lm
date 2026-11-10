import { z } from "zod";

/**
 * What the Super Admin can customize per theme (Theme Studio, S9.5).
 * Colors are strict hex so a saved value can never inject CSS.
 */
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Expected a #RRGGBB color");

export const fontPairIds = ["alexandria-tajawal", "ibm-plex", "noto-naskh", "cairo"] as const;
export type FontPairId = (typeof fontPairIds)[number];

export const themeOptionsSchema = z.object({
  primary: hex,
  secondary: hex,
  background: hex,
  text: hex,
  font: z.enum(fontPairIds),
  radius: z.enum(["none", "sm", "md", "lg", "xl"]),
  buttonStyle: z.enum(["solid", "outline", "pill", "sharp"]),
  headerStyle: z.string().regex(/^[a-z][a-z0-9-]{0,31}$/),
  footerStyle: z.string().regex(/^[a-z][a-z0-9-]{0,31}$/),
  cardStyle: z.string().regex(/^[a-z][a-z0-9-]{0,31}$/),
  mode: z.enum(["light", "dark", "system"]),
});

export type ThemeOptions = z.infer<typeof themeOptionsSchema>;

/** A saved override only stores what differs from the theme defaults. */
export const themeOverridesSchema = themeOptionsSchema.partial().strict();
export type ThemeOverrides = z.infer<typeof themeOverridesSchema>;

const radiusPx: Record<ThemeOptions["radius"], number> = { none: 0, sm: 4, md: 10, lg: 14, xl: 20 };

export function mergeOptions(defaults: ThemeOptions, overrides: ThemeOverrides | null | undefined) {
  return themeOptionsSchema.parse({ ...defaults, ...(overrides ?? {}) });
}

/**
 * CSS custom properties for the admin's overrides. Only keys the admin changed are emitted,
 * so each theme's own tokens.css (light and dark) stays the source of every other value.
 */
export function overridesToCssVars(overrides: ThemeOverrides | null | undefined): Record<string, string> {
  if (!overrides) return {};
  const parsed = themeOverridesSchema.parse(overrides);
  const vars: Record<string, string> = {};
  if (parsed.primary) vars["--color-primary"] = parsed.primary;
  if (parsed.secondary) vars["--color-signal"] = parsed.secondary;
  if (parsed.background) vars["--color-bg"] = parsed.background;
  if (parsed.text) vars["--color-ink"] = parsed.text;
  if (parsed.radius) {
    const r = radiusPx[parsed.radius];
    vars["--radius-card"] = `${r}px`;
    vars["--radius-control"] = `${Math.round(r * 0.7)}px`;
  }
  return vars;
}
