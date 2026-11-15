import { and, asc, count, desc, eq, inArray, isNull, max } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import {
  auditLog,
  branches,
  courseBranches,
  courseStaff,
  courses,
  lessons,
  reviewRequests,
  tracks,
  units,
  universities,
  userRoles,
} from "@/server/db/schema";
import { assertCan, can, ForbiddenError, type Actor } from "@/server/permissions";
import { onLessonAdded } from "./notify-events.service";
import { slugSchema } from "@/server/dto/catalog-admin.dto";

/* ───────────── Errors ───────────── */

/** A rule about the course's state was broken (e.g. editing while in review). `code` goes to the UI. */
export class CourseRuleError extends Error {
  constructor(
    public readonly code:
      | "not_found"
      | "not_editable"
      | "wrong_status"
      | "empty_course"
      | "slug_taken"
      | "invalid_reference"
      | "invalid_order"
      | "not_a_teacher",
  ) {
    super(code);
    this.name = "CourseRuleError";
  }
}

/* ───────────── Input schemas ───────────── */

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const text = (min: number, maxLen: number) => z.string().trim().min(min).max(maxLen);

export const courseInputSchema = z
  .object({
    slug: slugSchema,
    kind: z.enum(["university_subject", "track_course", "general"]),
    universityId: z.string().uuid().nullish(),
    branchIds: z.array(z.string().uuid()).max(50).default([]),
    trackId: z.string().uuid().nullish(),
    titleAr: text(2, 140),
    titleEn: text(2, 140),
    summaryAr: text(0, 2000).default(""),
    summaryEn: text(0, 2000).default(""),
    code: text(1, 30).nullish(),
    color: hexColor.default("#4338CA"),
    termLabel: text(1, 60).nullish(),
    termEndsAt: z.coerce.date().nullish(),
    groupLink: z
      .string()
      .trim()
      .url()
      .refine((u) => /^https:\/\/(chat\.whatsapp\.com|t\.me)\//.test(u), "WhatsApp or Telegram invite link")
      .nullish(),
  })
  .superRefine((c, ctx) => {
    if (c.kind === "university_subject" && !c.universityId)
      ctx.addIssue({ code: "custom", path: ["universityId"], message: "required" });
    if (c.kind !== "university_subject" && (c.universityId || c.branchIds.length))
      ctx.addIssue({ code: "custom", path: ["universityId"], message: "only for university subjects" });
    if (c.kind === "track_course" && !c.trackId)
      ctx.addIssue({ code: "custom", path: ["trackId"], message: "required" });
    if (c.kind !== "track_course" && c.trackId)
      ctx.addIssue({ code: "custom", path: ["trackId"], message: "only for track courses" });
  });
export type CourseInput = z.input<typeof courseInputSchema>;

const unitInput = z.object({ titleAr: text(1, 140), titleEn: text(1, 140) });
const lessonInput = z.object({
  slug: slugSchema,
  titleAr: text(1, 160),
  titleEn: text(1, 160),
  isFreePreview: z.boolean().default(false),
  estimatedMinutes: z.coerce.number().int().min(1).max(600).default(10),
});

/* ───────────── Access helpers ───────────── */

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Course = typeof courses.$inferSelect;

async function audit(tx: Tx, actor: Actor, action: string, entityId: string, before: unknown, after: unknown) {
  await tx.insert(auditLog).values({ actorId: actor.id, action, entity: "courses", entityId, before, after });
}

async function loadCourse(db: Db | Tx, courseId: string): Promise<Course> {
  const [course] = await db.select().from(courses).where(eq(courses.id, courseId));
  if (!course) throw new CourseRuleError("not_found");
  return course;
}

async function staffRole(db: Db | Tx, courseId: string, userId: string) {
  const [row] = await db
    .select({ role: courseStaff.role })
    .from(courseStaff)
    .where(and(eq(courseStaff.courseId, courseId), eq(courseStaff.userId, userId)));
  return row?.role ?? null;
}

/**
 * Admins edit any course at any time. A course's teacher edits it only while it's a draft
 * (submitting freezes it for review; published-content edits arrive with revisions in S4).
 */
async function assertCanEdit(db: Db | Tx, actor: Actor | null, course: Course): Promise<Actor> {
  if (!actor) throw new ForbiddenError("self");
  if (can(actor, "courses.manage_any")) return actor;
  if ((await staffRole(db, course.id, actor.id)) !== "teacher") throw new ForbiddenError("courses.manage_any");
  if (course.status !== "draft") throw new CourseRuleError("not_editable");
  return actor;
}

/** Who may see a course's full structure in the dashboard: its staff and admins. */
async function assertCanView(db: Db | Tx, actor: Actor | null, courseId: string): Promise<Actor> {
  if (!actor) throw new ForbiddenError("self");
  if (can(actor, "courses.manage_any")) return actor;
  if (!(await staffRole(db, courseId, actor.id))) throw new ForbiddenError("courses.manage_any");
  return actor;
}

async function checkReferences(tx: Tx, data: z.infer<typeof courseInputSchema>) {
  if (data.universityId) {
    const [uni] = await tx
      .select({ id: universities.id })
      .from(universities)
      .where(eq(universities.id, data.universityId));
    if (!uni) throw new CourseRuleError("invalid_reference");
    if (data.branchIds.length) {
      const rows = await tx
        .select({ id: branches.id })
        .from(branches)
        .where(and(inArray(branches.id, data.branchIds), eq(branches.universityId, data.universityId)));
      if (rows.length !== new Set(data.branchIds).size) throw new CourseRuleError("invalid_reference");
    }
  }
  if (data.trackId) {
    const [track] = await tx.select({ id: tracks.id }).from(tracks).where(eq(tracks.id, data.trackId));
    if (!track) throw new CourseRuleError("invalid_reference");
  }
}

async function assertSlugFree(tx: Tx, slug: string, exceptId?: string) {
  const [row] = await tx.select({ id: courses.id }).from(courses).where(eq(courses.slug, slug));
  if (row && row.id !== exceptId) throw new CourseRuleError("slug_taken");
}

function courseColumns(data: z.infer<typeof courseInputSchema>) {
  return {
    slug: data.slug,
    kind: data.kind,
    universityId: data.universityId ?? null,
    trackId: data.trackId ?? null,
    titleAr: data.titleAr,
    titleEn: data.titleEn,
    summaryAr: data.summaryAr,
    summaryEn: data.summaryEn,
    code: data.code ?? null,
    color: data.color,
    termLabel: data.termLabel ?? null,
    termEndsAt: data.termEndsAt ?? null,
    groupLink: data.groupLink ?? null,
  };
}

/* ───────────── Courses ───────────── */

/** New draft. A teacher who creates a course becomes its teacher (revenue share is set later by the owner). */
export async function createCourse(db: Db, actor: Actor | null, input: unknown) {
  assertCan(actor, "courses.create");
  const data = courseInputSchema.parse(input);
  return db.transaction(async (tx) => {
    await assertSlugFree(tx, data.slug);
    await checkReferences(tx, data);
    const [course] = await tx
      .insert(courses)
      .values({ ...courseColumns(data), status: "draft", createdBy: actor.id })
      .returning();
    if (data.branchIds.length)
      await tx.insert(courseBranches).values(data.branchIds.map((branchId) => ({ courseId: course.id, branchId })));
    if (actor.roles.includes("teacher"))
      await tx.insert(courseStaff).values({ courseId: course.id, userId: actor.id, role: "teacher" });
    await audit(tx, actor, "course.create", course.id, null, course);
    return course;
  });
}

export async function updateCourse(db: Db, actor: Actor | null, courseId: string, input: unknown) {
  const data = courseInputSchema.parse(input);
  return db.transaction(async (tx) => {
    const before = await loadCourse(tx, courseId);
    const editor = await assertCanEdit(tx, actor, before);
    await assertSlugFree(tx, data.slug, courseId);
    await checkReferences(tx, data);
    const [course] = await tx.update(courses).set(courseColumns(data)).where(eq(courses.id, courseId)).returning();
    await tx.delete(courseBranches).where(eq(courseBranches.courseId, courseId));
    if (data.branchIds.length)
      await tx.insert(courseBranches).values(data.branchIds.map((branchId) => ({ courseId, branchId })));
    await audit(tx, editor, "course.update", courseId, before, course);
    return course;
  });
}

/* ───────────── Staff ───────────── */

const staffInput = z.object({
  userId: z.string().min(1).max(100),
  role: z.enum(["teacher", "assistant"]),
  revenueShareBps: z.coerce.number().int().min(0).max(10_000).default(0),
});

export async function setCourseStaff(db: Db, actor: Actor | null, courseId: string, input: unknown) {
  assertCan(actor, "courses.manage_any");
  const data = staffInput.parse(input);
  if (data.revenueShareBps > 0 || data.role === "teacher") assertCan(actor, "courses.set_revenue_share");
  return db.transaction(async (tx) => {
    await loadCourse(tx, courseId);
    // Course teachers must hold the platform-level teacher role.
    if (data.role === "teacher") {
      const [r] = await tx
        .select({ role: userRoles.role })
        .from(userRoles)
        .where(and(eq(userRoles.userId, data.userId), eq(userRoles.role, "teacher")));
      if (!r) throw new CourseRuleError("not_a_teacher");
    }
    const share = data.role === "assistant" ? 0 : data.revenueShareBps;
    const [before] = await tx
      .select()
      .from(courseStaff)
      .where(and(eq(courseStaff.courseId, courseId), eq(courseStaff.userId, data.userId)));
    await tx
      .insert(courseStaff)
      .values({ courseId, userId: data.userId, role: data.role, revenueShareBps: share })
      .onConflictDoUpdate({
        target: [courseStaff.courseId, courseStaff.userId],
        set: { role: data.role, revenueShareBps: share },
      });
    await audit(tx, actor, "course.staff.set", courseId, before ?? null, { ...data, revenueShareBps: share });
  });
}

export async function removeCourseStaff(db: Db, actor: Actor | null, courseId: string, userId: string) {
  assertCan(actor, "courses.manage_any");
  await db.transaction(async (tx) => {
    const removed = await tx
      .delete(courseStaff)
      .where(and(eq(courseStaff.courseId, courseId), eq(courseStaff.userId, userId)))
      .returning();
    await audit(tx, actor, "course.staff.remove", courseId, removed[0] ?? null, null);
  });
}

/* ───────────── Units & lessons ───────────── */

export async function addUnit(db: Db, actor: Actor | null, courseId: string, input: unknown) {
  const data = unitInput.parse(input);
  return db.transaction(async (tx) => {
    const editor = await assertCanEdit(tx, actor, await loadCourse(tx, courseId));
    const [{ last }] = await tx
      .select({ last: max(units.position) })
      .from(units)
      .where(eq(units.courseId, courseId));
    const [unit] = await tx
      .insert(units)
      .values({ courseId, position: (last ?? -1) + 1, ...data })
      .returning();
    await audit(tx, editor, "course.unit.add", courseId, null, unit);
    return unit;
  });
}

async function unitWithCourse(tx: Tx, unitId: string) {
  const [unit] = await tx.select().from(units).where(eq(units.id, unitId));
  if (!unit) throw new CourseRuleError("not_found");
  return { unit, course: await loadCourse(tx, unit.courseId) };
}

export async function updateUnit(db: Db, actor: Actor | null, unitId: string, input: unknown) {
  const data = unitInput.parse(input);
  return db.transaction(async (tx) => {
    const { unit, course } = await unitWithCourse(tx, unitId);
    const editor = await assertCanEdit(tx, actor, course);
    const [row] = await tx.update(units).set(data).where(eq(units.id, unitId)).returning();
    await audit(tx, editor, "course.unit.update", course.id, unit, row);
    return row;
  });
}

/** Deletes a unit and its lessons. Not allowed on a published course (students may be in it). */
export async function deleteUnit(db: Db, actor: Actor | null, unitId: string) {
  await db.transaction(async (tx) => {
    const { unit, course } = await unitWithCourse(tx, unitId);
    const editor = await assertCanEdit(tx, actor, course);
    if (course.status === "published") throw new CourseRuleError("not_editable");
    await tx.delete(units).where(eq(units.id, unitId));
    await audit(tx, editor, "course.unit.delete", course.id, unit, null);
  });
}

/** `orderedIds` must be exactly the course's unit ids, in the new order. */
export async function reorderUnits(db: Db, actor: Actor | null, courseId: string, orderedIds: unknown) {
  const ids = z.array(z.string().uuid()).max(500).parse(orderedIds);
  await db.transaction(async (tx) => {
    const editor = await assertCanEdit(tx, actor, await loadCourse(tx, courseId));
    const current = await tx.select({ id: units.id }).from(units).where(eq(units.courseId, courseId));
    if (
      !sameSet(
        current.map((u) => u.id),
        ids,
      )
    )
      throw new CourseRuleError("invalid_order");
    for (const [position, id] of ids.entries()) await tx.update(units).set({ position }).where(eq(units.id, id));
    await audit(tx, editor, "course.unit.reorder", courseId, null, ids);
  });
}

export async function addLesson(db: Db, actor: Actor | null, unitId: string, input: unknown) {
  const data = lessonInput.parse(input);
  return db.transaction(async (tx) => {
    const { course } = await unitWithCourse(tx, unitId);
    const editor = await assertCanEdit(tx, actor, course);
    await assertLessonSlugFree(tx, course.id, data.slug);
    const [{ last }] = await tx
      .select({ last: max(lessons.position) })
      .from(lessons)
      .where(eq(lessons.unitId, unitId));
    const [lesson] = await tx
      .insert(lessons)
      .values({ unitId, position: (last ?? -1) + 1, ...data })
      .returning();
    await audit(tx, editor, "course.lesson.add", course.id, null, lesson);
    await onLessonAdded(tx, course, lesson);
    return lesson;
  });
}

async function lessonWithCourse(tx: Tx, lessonId: string) {
  const [lesson] = await tx.select().from(lessons).where(eq(lessons.id, lessonId));
  if (!lesson) throw new CourseRuleError("not_found");
  const { course } = await unitWithCourse(tx, lesson.unitId);
  return { lesson, course };
}

async function assertLessonSlugFree(tx: Tx, courseId: string, slug: string, exceptId?: string) {
  const rows = await tx
    .select({ id: lessons.id })
    .from(lessons)
    .innerJoin(units, eq(units.id, lessons.unitId))
    .where(and(eq(units.courseId, courseId), eq(lessons.slug, slug)));
  if (rows.some((r) => r.id !== exceptId)) throw new CourseRuleError("slug_taken");
}

export async function updateLesson(db: Db, actor: Actor | null, lessonId: string, input: unknown) {
  const data = lessonInput.parse(input);
  return db.transaction(async (tx) => {
    const { lesson, course } = await lessonWithCourse(tx, lessonId);
    const editor = await assertCanEdit(tx, actor, course);
    await assertLessonSlugFree(tx, course.id, data.slug, lessonId);
    const [row] = await tx.update(lessons).set(data).where(eq(lessons.id, lessonId)).returning();
    await audit(tx, editor, "course.lesson.update", course.id, lesson, row);
    return row;
  });
}

export async function deleteLesson(db: Db, actor: Actor | null, lessonId: string) {
  await db.transaction(async (tx) => {
    const { lesson, course } = await lessonWithCourse(tx, lessonId);
    const editor = await assertCanEdit(tx, actor, course);
    if (course.status === "published") throw new CourseRuleError("not_editable");
    await tx.delete(lessons).where(eq(lessons.id, lessonId));
    await audit(tx, editor, "course.lesson.delete", course.id, lesson, null);
  });
}

/** Moves lessons within or between units of the same course. `layout` = every unit with its lesson ids in order. */
export async function arrangeLessons(db: Db, actor: Actor | null, courseId: string, layout: unknown) {
  const data = z
    .array(z.object({ unitId: z.string().uuid(), lessonIds: z.array(z.string().uuid()).max(500) }))
    .max(500)
    .parse(layout);
  await db.transaction(async (tx) => {
    const editor = await assertCanEdit(tx, actor, await loadCourse(tx, courseId));
    const courseUnits = await tx.select({ id: units.id }).from(units).where(eq(units.courseId, courseId));
    const unitIds = courseUnits.map((u) => u.id);
    const courseLessons = unitIds.length
      ? await tx.select({ id: lessons.id }).from(lessons).where(inArray(lessons.unitId, unitIds))
      : [];
    if (
      !sameSet(
        unitIds,
        data.map((d) => d.unitId),
      ) ||
      !sameSet(
        courseLessons.map((l) => l.id),
        data.flatMap((d) => d.lessonIds),
      )
    )
      throw new CourseRuleError("invalid_order");
    for (const { unitId, lessonIds } of data)
      for (const [position, id] of lessonIds.entries())
        await tx.update(lessons).set({ unitId, position }).where(eq(lessons.id, id));
    await audit(tx, editor, "course.lesson.arrange", courseId, null, data);
  });
}

function sameSet(a: string[], b: string[]) {
  return a.length === b.length && new Set(b).size === b.length && a.every((x) => b.includes(x));
}

/* ───────────── Review & publishing ───────────── */

export async function submitForReview(db: Db, actor: Actor | null, courseId: string, note?: unknown) {
  const message = z
    .string()
    .trim()
    .max(1000)
    .optional()
    .parse(note || undefined);
  await db.transaction(async (tx) => {
    const course = await loadCourse(tx, courseId);
    if (course.status !== "draft") throw new CourseRuleError("wrong_status");
    const editor = await assertCanEdit(tx, actor, course);
    const [{ n }] = await tx
      .select({ n: count() })
      .from(lessons)
      .innerJoin(units, eq(units.id, lessons.unitId))
      .where(eq(units.courseId, courseId));
    if (n === 0) throw new CourseRuleError("empty_course");
    await tx.update(courses).set({ status: "in_review" }).where(eq(courses.id, courseId));
    await tx.insert(reviewRequests).values({ courseId, submittedBy: editor.id, note: message ?? null });
    await audit(tx, editor, "course.submit", courseId, { status: course.status }, { status: "in_review" });
  });
}

/** Approve publishes the course; requesting changes sends it back to draft with a note for the teacher. */
export async function decideReview(
  db: Db,
  actor: Actor | null,
  courseId: string,
  decision: "approved" | "changes_requested",
  note?: unknown,
) {
  assertCan(actor, "courses.manage_any");
  const message = z
    .string()
    .trim()
    .max(2000)
    .optional()
    .parse(note || undefined);
  if (decision !== "approved" && decision !== "changes_requested") throw new CourseRuleError("wrong_status");
  if (decision === "changes_requested" && !message) throw new CourseRuleError("wrong_status");
  await db.transaction(async (tx) => {
    const course = await loadCourse(tx, courseId);
    if (course.status !== "in_review") throw new CourseRuleError("wrong_status");
    const [request] = await tx
      .select()
      .from(reviewRequests)
      .where(eq(reviewRequests.courseId, courseId))
      .orderBy(desc(reviewRequests.submittedAt))
      .limit(1);
    if (request)
      await tx
        .update(reviewRequests)
        .set({ decidedBy: actor.id, decidedAt: new Date(), decision, decisionNote: message ?? null })
        .where(eq(reviewRequests.id, request.id));
    const status = decision === "approved" ? "published" : "draft";
    await tx
      .update(courses)
      .set({ status, publishedAt: status === "published" ? (course.publishedAt ?? new Date()) : course.publishedAt })
      .where(eq(courses.id, courseId));
    await audit(tx, actor, `course.review.${decision}`, courseId, { status: course.status }, { status, note: message });
  });
}

/** Admin status moves outside the review flow: archive a published course, or bring an archived one back to draft. */
export async function setCourseStatus(db: Db, actor: Actor | null, courseId: string, status: "archived" | "draft") {
  assertCan(actor, "courses.manage_any");
  await db.transaction(async (tx) => {
    const course = await loadCourse(tx, courseId);
    const allowed =
      (status === "archived" && course.status !== "archived") || (status === "draft" && course.status === "archived");
    if (!allowed) throw new CourseRuleError("wrong_status");
    await tx.update(courses).set({ status }).where(eq(courses.id, courseId));
    await audit(tx, actor, `course.status.${status}`, courseId, { status: course.status }, { status });
  });
}

/* ───────────── Dashboard reads ───────────── */

/** Courses where the actor is staff (teacher dashboard), or all courses for admins. */
export async function listManagedCourses(db: Db, actor: Actor | null, filter: { status?: string } = {}) {
  if (!actor) throw new ForbiddenError("self");
  const status = z
    .enum(["draft", "in_review", "published", "archived"])
    .optional()
    .parse(filter.status || undefined);
  const base = db
    .select({
      id: courses.id,
      slug: courses.slug,
      titleAr: courses.titleAr,
      titleEn: courses.titleEn,
      kind: courses.kind,
      status: courses.status,
      updatedAt: courses.updatedAt,
    })
    .from(courses);
  if (can(actor, "courses.manage_any")) {
    return base.where(status ? eq(courses.status, status) : undefined).orderBy(desc(courses.updatedAt));
  }
  const mine = await db.select({ id: courseStaff.courseId }).from(courseStaff).where(eq(courseStaff.userId, actor.id));
  if (!mine.length) return [];
  const ids = mine.map((m) => m.id);
  return base
    .where(and(inArray(courses.id, ids), status ? eq(courses.status, status) : undefined))
    .orderBy(desc(courses.updatedAt));
}

/** Full structure for the editor (staff and admins), including drafts. */
export async function getCourseForEditor(db: Db, actor: Actor | null, courseId: string) {
  await assertCanView(db, actor, courseId);
  const course = await loadCourse(db, courseId);
  const [courseUnits, staff, branchRows, reviews] = await Promise.all([
    db.select().from(units).where(eq(units.courseId, courseId)).orderBy(asc(units.position)),
    db.select().from(courseStaff).where(eq(courseStaff.courseId, courseId)),
    db.select({ branchId: courseBranches.branchId }).from(courseBranches).where(eq(courseBranches.courseId, courseId)),
    db
      .select()
      .from(reviewRequests)
      .where(eq(reviewRequests.courseId, courseId))
      .orderBy(desc(reviewRequests.submittedAt)),
  ]);
  const unitIds = courseUnits.map((u) => u.id);
  const courseLessons = unitIds.length
    ? await db
        .select({
          id: lessons.id,
          unitId: lessons.unitId,
          position: lessons.position,
          slug: lessons.slug,
          titleAr: lessons.titleAr,
          titleEn: lessons.titleEn,
          isFreePreview: lessons.isFreePreview,
          estimatedMinutes: lessons.estimatedMinutes,
        })
        .from(lessons)
        .where(inArray(lessons.unitId, unitIds))
        .orderBy(asc(lessons.position))
    : [];
  const canEdit =
    can(actor, "courses.manage_any") ||
    (course.status === "draft" && staff.some((s) => s.userId === actor!.id && s.role === "teacher"));
  return {
    course,
    branchIds: branchRows.map((b) => b.branchId),
    staff: can(actor, "courses.set_revenue_share") ? staff : staff.map((s) => ({ ...s, revenueShareBps: null })),
    units: courseUnits.map((u) => ({ ...u, lessons: courseLessons.filter((l) => l.unitId === u.id) })),
    reviews,
    canEdit,
  };
}

/** Courses waiting for review, oldest first (admin queue). */
export async function listReviewQueue(db: Db, actor: Actor | null) {
  assertCan(actor, "courses.manage_any");
  return db
    .select({
      courseId: courses.id,
      titleAr: courses.titleAr,
      titleEn: courses.titleEn,
      submittedAt: reviewRequests.submittedAt,
      submittedBy: reviewRequests.submittedBy,
      note: reviewRequests.note,
    })
    .from(courses)
    .innerJoin(reviewRequests, eq(reviewRequests.courseId, courses.id))
    .where(and(eq(courses.status, "in_review"), isNull(reviewRequests.decision)))
    .orderBy(asc(reviewRequests.submittedAt));
}
