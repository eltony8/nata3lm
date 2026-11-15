import { describe, expect, it } from "vitest";
import { authEmail } from "@/server/auth/emails";
import { can, deviceLimitApplies, roles } from "@/server/common/permissions";
import { profileInputSchema } from "@/server/modules/users/service/profiles.service";
import { initialRoles } from "@/server/modules/users/service/users.service";

describe("initialRoles", () => {
  it("gives everyone student, and super_admin only to listed emails (case-insensitive)", () => {
    expect(initialRoles("a@x.com", "")).toEqual(["student"]);
    expect(initialRoles("Boss@X.com", " boss@x.com , other@x.com")).toEqual(["student", "super_admin"]);
    expect(initialRoles("boss@x.com.evil", "boss@x.com")).toEqual(["student"]);
  });
});

describe("device limit scope", () => {
  it("applies to students only", () => {
    expect(deviceLimitApplies(["student"])).toBe(true);
    for (const staff of ["teacher", "marketer", "assistant_admin", "super_admin"] as const) {
      expect(deviceLimitApplies(["student", staff])).toBe(false);
    }
  });
});

describe("capabilities", () => {
  it("users.manage_roles is super_admin only; users.view includes assistant admins", () => {
    for (const role of roles) {
      expect(can({ id: "x", roles: [role] }, "users.manage_roles")).toBe(role === "super_admin");
      expect(can({ id: "x", roles: [role] }, "users.view")).toBe(role === "super_admin" || role === "assistant_admin");
    }
  });
});

describe("auth emails", () => {
  it("escapes the user's name and link and sets direction per locale", () => {
    const mail = authEmail("verify", "ar", "a@b.c", '<img src=x onerror="1">', 'https://x.test/v?t=1&a="b"');
    expect(mail.html).not.toContain("<img src=x");
    expect(mail.html).toContain("&lt;img");
    expect(mail.html).toContain("&amp;a=&quot;b&quot;");
    expect(mail.html).toContain('dir="rtl"');
    expect(authEmail("reset", "en", "a@b.c", "Sam", "https://x").html).toContain('dir="ltr"');
  });
});

describe("profile input", () => {
  const id = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
  it("accepts complete university and high-school profiles", () => {
    expect(
      profileInputSchema.safeParse({ stage: "university", universityId: id, branchId: id, major: "CS", level: "4" })
        .success,
    ).toBe(true);
    expect(profileInputSchema.safeParse({ stage: "high_school", trackId: id, grade: 11 }).success).toBe(true);
  });
  it("rejects missing fields, bad ids and out-of-range values", () => {
    expect(
      profileInputSchema.safeParse({ stage: "university", universityId: id, branchId: id, major: "C", level: 4 })
        .success,
    ).toBe(false);
    expect(
      profileInputSchema.safeParse({ stage: "university", universityId: "x", branchId: id, major: "CS", level: 4 })
        .success,
    ).toBe(false);
    expect(profileInputSchema.safeParse({ stage: "high_school", trackId: id, grade: 13 }).success).toBe(false);
    expect(profileInputSchema.safeParse({ stage: "teacher" }).success).toBe(false);
  });
});
