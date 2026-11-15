import { describe, expect, it } from "vitest";
import { mergeOptions, overridesToCssVars, themeOverridesSchema } from "@shared/theme-options";
import { DEFAULT_THEME, isThemeId, loadSlots, loadTheme, themeIds } from "@/themes/registry";

describe("theme options", () => {
  it("emits CSS variables only for overridden keys", () => {
    expect(overridesToCssVars({ primary: "#112233", radius: "sm" })).toEqual({
      "--color-primary": "#112233",
      "--radius-card": "4px",
      "--radius-control": "3px",
    });
    expect(overridesToCssVars(null)).toEqual({});
  });

  it("rejects anything that could inject CSS", () => {
    expect(() => overridesToCssVars({ primary: "red;}body{display:none" } as never)).toThrow();
    expect(themeOverridesSchema.safeParse({ headerStyle: "bar;color:red" }).success).toBe(false);
    expect(themeOverridesSchema.safeParse({ unknownKey: 1 }).success).toBe(false);
  });

  it("merges overrides over the theme defaults", async () => {
    const { manifest } = await loadTheme("bosla");
    const merged = mergeOptions(manifest.defaults, { mode: "dark" });
    expect(merged.mode).toBe("dark");
    expect(merged.primary).toBe(manifest.defaults.primary);
  }, 30_000);
});

describe("theme registry", () => {
  it("has the default theme and validates ids", () => {
    expect(themeIds).toContain(DEFAULT_THEME);
    expect(isThemeId("bosla")).toBe(true);
    expect(isThemeId("toString")).toBe(false);
    expect(isThemeId("nope")).toBe(false);
  });

  it("every theme manifest matches its folder id and has valid defaults", async () => {
    for (const id of themeIds) {
      const { manifest } = await loadTheme(id);
      expect(manifest.id).toBe(id);
      expect(manifest.headerStyles).toContain(manifest.defaults.headerStyle);
      expect(manifest.footerStyles).toContain(manifest.defaults.footerStyle);
      expect(manifest.cardStyles).toContain(manifest.defaults.cardStyle);
    }
  }, 30_000);

  it("every theme resolves to a full set of slots", async () => {
    for (const id of themeIds) {
      const slots = await loadSlots(id);
      for (const name of [
        "Header",
        "Hero",
        "TrackList",
        "Footer",
        "InfoPage",
        "AuthLayout",
        "AppShell",
        "CourseCard",
        "CourseGrid",
        "CatalogHeader",
        "CourseLanding",
        "LessonLayout",
      ] as const) {
        expect(typeof slots[name], `${id}.${name}`).toBe("function");
      }
    }
  });
});
