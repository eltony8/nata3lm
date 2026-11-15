import { describe, expect, it } from "vitest";
import { can, roles } from "@/server/common/permissions";
import { courseInputSchema } from "@/server/modules/catalog/service/courses.service";

const id = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
const base = { slug: "data-structures", titleAr: "تراكيب", titleEn: "DS" };

describe("course input", () => {
  it("ties the kind to the right reference", () => {
    expect(courseInputSchema.safeParse({ ...base, kind: "university_subject", universityId: id }).success).toBe(true);
    expect(courseInputSchema.safeParse({ ...base, kind: "university_subject" }).success).toBe(false);
    expect(courseInputSchema.safeParse({ ...base, kind: "track_course", trackId: id }).success).toBe(true);
    expect(courseInputSchema.safeParse({ ...base, kind: "track_course", trackId: id, universityId: id }).success).toBe(
      false,
    );
    expect(courseInputSchema.safeParse({ ...base, kind: "general" }).success).toBe(true);
    expect(courseInputSchema.safeParse({ ...base, kind: "general", branchIds: [id] }).success).toBe(false);
  });

  it("accepts only kebab-case slugs, #RRGGBB colors and WhatsApp/Telegram group links", () => {
    const ok = (extra: object) => courseInputSchema.safeParse({ ...base, kind: "general", ...extra }).success;
    expect(ok({ slug: "Data Structures" })).toBe(false);
    expect(ok({ slug: "../etc" })).toBe(false);
    expect(ok({ color: "red" })).toBe(false);
    expect(ok({ color: "#0E7490" })).toBe(true);
    expect(ok({ groupLink: "https://chat.whatsapp.com/AbC123" })).toBe(true);
    expect(ok({ groupLink: "https://t.me/+xyz" })).toBe(true);
    expect(ok({ groupLink: "http://t.me/+xyz" })).toBe(false);
    expect(ok({ groupLink: "https://example.com/t.me/" })).toBe(false);
  });
});

describe("catalog capabilities", () => {
  it("money is super-admin only; teachers can create; students can't", () => {
    for (const role of roles) {
      const actor = { id: "x", roles: [role] };
      expect(can(actor, "courses.set_revenue_share")).toBe(role === "super_admin");
      expect(can(actor, "courses.create")).toBe(["teacher", "assistant_admin", "super_admin"].includes(role));
      expect(can(actor, "catalog.manage")).toBe(["assistant_admin", "super_admin"].includes(role));
    }
  });
});
