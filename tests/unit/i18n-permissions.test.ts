import { describe, expect, it } from "vitest";
import { dirOf, negotiateLocale } from "@/i18n/config";
import { assertCan, can, ForbiddenError, roles } from "@/server/common/permissions";

describe("negotiateLocale", () => {
  it("defaults to Arabic", () => {
    expect(negotiateLocale(null)).toBe("ar");
    expect(negotiateLocale("fr-FR,de;q=0.8")).toBe("ar");
  });
  it("picks English only when it ranks above Arabic", () => {
    expect(negotiateLocale("en-US,en;q=0.9")).toBe("en");
    expect(negotiateLocale("ar-SA,en;q=0.8")).toBe("ar");
    expect(negotiateLocale("ar;q=0.5,en;q=0.9")).toBe("en");
    expect(negotiateLocale("en;q=0")).toBe("ar");
  });
  it("maps direction", () => {
    expect(dirOf("ar")).toBe("rtl");
    expect(dirOf("en")).toBe("ltr");
  });
});

describe("permissions", () => {
  it("only super admins can manage themes", () => {
    for (const role of roles) {
      expect(can({ id: "u", roles: [role] }, "theme.manage")).toBe(role === "super_admin");
    }
    expect(can(null, "theme.manage")).toBe(false);
    expect(() => assertCan({ id: "t", roles: ["teacher", "assistant_admin"] }, "theme.manage")).toThrow(ForbiddenError);
  });
});
