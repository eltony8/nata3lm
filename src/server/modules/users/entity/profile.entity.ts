import { boolean, index, integer, pgTable, primaryKey, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { ts, createdAt, updatedAt } from "../../../common/columns.ts";
import { users } from "./auth.entity.ts";

/* ───────────── Roles & profiles ───────────── */
export const roleValues = ["student", "teacher", "marketer", "assistant_admin", "super_admin"] as const;

export const userRoles = pgTable(
  "user_roles",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role", { enum: roleValues }).notNull(),
    grantedBy: text("granted_by"),
    grantedAt: ts("granted_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.role] })],
);

export const universities = pgTable("universities", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  nameAr: text("name_ar").notNull(),
  nameEn: text("name_en").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

export const branches = pgTable(
  "branches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    universityId: uuid("university_id")
      .notNull()
      .references(() => universities.id, { onDelete: "restrict" }),
    slug: text("slug").notNull(),
    nameAr: text("name_ar").notNull(),
    nameEn: text("name_en").notNull(),
    active: boolean("active").notNull().default(true),
  },
  (t) => [uniqueIndex("branches_university_slug_idx").on(t.universityId, t.slug)],
);

/** High-school tracks (Qudurat, Tahsili, …). */
export const tracks = pgTable("tracks", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  nameAr: text("name_ar").notNull(),
  nameEn: text("name_en").notNull(),
  active: boolean("active").notNull().default(true),
});

export const studentProfiles = pgTable(
  "student_profiles",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    stage: text("stage", { enum: ["university", "high_school"] }).notNull(),
    universityId: uuid("university_id").references(() => universities.id, { onDelete: "set null" }),
    branchId: uuid("branch_id").references(() => branches.id, { onDelete: "set null" }),
    major: text("major"),
    level: integer("level"),
    trackId: uuid("track_id").references(() => tracks.id, { onDelete: "set null" }),
    grade: integer("grade"),
    updatedAt: updatedAt(),
  },
  (t) => [index("student_profiles_university_idx").on(t.universityId, t.branchId)],
);
