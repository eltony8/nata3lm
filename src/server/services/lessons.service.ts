import { and, asc, desc, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import {
  attachments,
  auditLog,
  courseStaff,
  courses,
  enrollments,
  files,
  lessonRevisions,
  lessons,
  units,
} from "@/server/db/schema";
import { assertCan, can, ForbiddenError, type Actor } from "@/server/permissions";
import { lessonBodySchema, referencedFileIds, type LessonBody } from "@/lib/lesson-body";
import { publicEmbedUrl, videoSourceSchema, type VideoSource } from "@/lib/video";
import { signedBunnyEmbedUrl } from "@/server/integrations/bunny";
import { CourseRuleError } from "./courses.service";
import { getSetting } from "./settings.service";
import { signedFileUrl } from "./files.service";

/* ───────────── Helpers ───────────── */

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export async function lessonContext(db: Db | Tx, lessonId: string) {
  const [row] = await db
    .select({ lesson: lessons, course: courses })
    .from(lessons)
    .innerJoin(units, eq(units.id, lessons.unitId))
    .innerJoin(courses, eq(courses.id, units.courseId))
    .where(eq(lessons.id, lessonId));
  if (!row) throw new CourseRuleError("not_found");
  return row;
}

export async function staffRole(db: Db | Tx, courseId: string, userId: string) {
  const [row] = await db
    .select({ role: courseStaff.role })
    .from(courseStaff)
    .where(and(eq(courseStaff.courseId, courseId), eq(courseStaff.userId, userId)));
  return row?.role ?? null;
}

/** Image files referenced by a body must exist, be uploaded images, and belong to the editor (or the editor is an admin). */
async function assertBodyFiles(db: Db | Tx, actor: Actor, body: LessonBody) {
  const ids = referencedFileIds(body);
  if (!ids.length) return;
  const rows = await db.select().from(files).where(inArray(files.id, ids));
  const ok = rows.length === ids.length && rows.every((f) => f.uploaded && f.purpose === "image");
  if (!ok) throw new CourseRuleError("invalid_reference");
  if (!can(actor, "courses.manage_any") && rows.some((f) => f.ownerId !== actor.id))
    throw new CourseRuleError("invalid_reference");
}

const contentInput = z.object({
  body: lessonBodySchema.nullable(),
  video: videoSourceSchema.nullable(),
});

/* ───────────── Editing (FR-041, FR-045) ───────────── */

export type SaveContentResult = { mode: "saved" } | { mode: "revision"; revisionId: string };

/**
 * Saves a lesson's body and video. Admins and a draft course's teacher write directly.
 * A teacher editing a **published** course creates a revision for admin approval instead (FR-045).
 */
export async function saveLessonContent(
  db: Db,
  actor: Actor | null,
  lessonId: string,
  input: unknown,
  note?: string,
): Promise<SaveContentResult> {
  if (!actor) throw new ForbiddenError("self");
  const data = contentInput.parse(input);
  return db.transaction(async (tx) => {
    const { lesson, course } = await lessonContext(tx, lessonId);
    if (data.body) await assertBodyFiles(tx, actor, data.body);
    if (
      can(actor, "courses.manage_any") ||
      (course.status === "draft" && (await staffRole(tx, course.id, actor.id)) === "teacher")
    ) {
      await tx.update(lessons).set({ body: data.body, video: data.video }).where(eq(lessons.id, lessonId));
      await tx.insert(auditLog).values({
        actorId: actor.id,
        action: "lesson.content.save",
        entity: "lessons",
        entityId: lessonId,
        before: { hadBody: lesson.body !== null, video: lesson.video },
        after: { blocks: data.body?.blocks.length ?? 0, video: data.video },
      });
      return { mode: "saved" } as const;
    }
    if (course.status === "published" && (await staffRole(tx, course.id, actor.id)) === "teacher") {
      const [rev] = await tx
        .insert(lessonRevisions)
        .values({
          lessonId,
          authorId: actor.id,
          body: data.body,
          video: data.video,
          note: note?.slice(0, 1000) ?? null,
        })
        .returning({ id: lessonRevisions.id });
      await tx.insert(auditLog).values({
        actorId: actor.id,
        action: "lesson.revision.submit",
        entity: "lessons",
        entityId: lessonId,
        after: { revisionId: rev.id },
      });
      return { mode: "revision", revisionId: rev.id } as const;
    }
    if (await staffRole(tx, course.id, actor.id)) throw new CourseRuleError("not_editable");
    throw new ForbiddenError("courses.manage_any");
  });
}

export async function decideRevision(
  db: Db,
  actor: Actor | null,
  revisionId: string,
  decision: "approved" | "rejected",
  note?: string,
) {
  assertCan(actor, "courses.manage_any");
  if (decision === "rejected" && !note?.trim()) throw new CourseRuleError("wrong_status");
  await db.transaction(async (tx) => {
    const [rev] = await tx.select().from(lessonRevisions).where(eq(lessonRevisions.id, revisionId));
    if (!rev) throw new CourseRuleError("not_found");
    if (rev.status !== "in_review") throw new CourseRuleError("wrong_status");
    if (decision === "approved") {
      // Re-validate: the schema may have changed since submission.
      const content = contentInput.parse({ body: rev.body, video: rev.video });
      await tx.update(lessons).set({ body: content.body, video: content.video }).where(eq(lessons.id, rev.lessonId));
    }
    await tx
      .update(lessonRevisions)
      .set({ status: decision, decidedBy: actor.id, decidedAt: new Date(), decisionNote: note?.slice(0, 2000) ?? null })
      .where(eq(lessonRevisions.id, revisionId));
    await tx.insert(auditLog).values({
      actorId: actor.id,
      action: `lesson.revision.${decision}`,
      entity: "lessons",
      entityId: rev.lessonId,
      after: { revisionId, note },
    });
  });
}

export async function listPendingRevisions(db: Db, actor: Actor | null) {
  assertCan(actor, "courses.manage_any");
  return db
    .select({
      id: lessonRevisions.id,
      lessonId: lessonRevisions.lessonId,
      lessonTitleAr: lessons.titleAr,
      lessonTitleEn: lessons.titleEn,
      courseId: courses.id,
      courseTitleAr: courses.titleAr,
      authorId: lessonRevisions.authorId,
      note: lessonRevisions.note,
      createdAt: lessonRevisions.createdAt,
    })
    .from(lessonRevisions)
    .innerJoin(lessons, eq(lessons.id, lessonRevisions.lessonId))
    .innerJoin(units, eq(units.id, lessons.unitId))
    .innerJoin(courses, eq(courses.id, units.courseId))
    .where(eq(lessonRevisions.status, "in_review"))
    .orderBy(asc(lessonRevisions.createdAt));
}

/* ───────────── Attachments (FR-044) ───────────── */

const attachmentInput = z.object({
  fileId: z.string().uuid(),
  titleAr: z.string().trim().min(1).max(200),
  titleEn: z.string().trim().min(1).max(200),
  downloadable: z.boolean().default(false),
});

async function assertCanEditLesson(tx: Db | Tx, actor: Actor | null, lessonId: string) {
  if (!actor) throw new ForbiddenError("self");
  const { course } = await lessonContext(tx, lessonId);
  if (can(actor, "courses.manage_any")) return { actor, course };
  if ((await staffRole(tx, course.id, actor.id)) !== "teacher") throw new ForbiddenError("courses.manage_any");
  if (course.status !== "draft") throw new CourseRuleError("not_editable");
  return { actor, course };
}

export async function addAttachment(db: Db, actor: Actor | null, lessonId: string, input: unknown) {
  const data = attachmentInput.parse(input);
  return db.transaction(async (tx) => {
    const ctx = await assertCanEditLesson(tx, actor, lessonId);
    const [file] = await tx.select().from(files).where(eq(files.id, data.fileId));
    if (!file || !file.uploaded || file.purpose !== "attachment") throw new CourseRuleError("invalid_reference");
    if (file.ownerId !== ctx.actor.id && !can(ctx.actor, "courses.manage_any"))
      throw new CourseRuleError("invalid_reference");
    const existing = await tx
      .select({ id: attachments.id })
      .from(attachments)
      .where(eq(attachments.lessonId, lessonId));
    const [row] = await tx
      .insert(attachments)
      .values({ lessonId, ...data, position: existing.length })
      .returning();
    await tx.insert(auditLog).values({
      actorId: ctx.actor.id,
      action: "lesson.attachment.add",
      entity: "lessons",
      entityId: lessonId,
      after: row,
    });
    return row;
  });
}

export async function removeAttachment(db: Db, actor: Actor | null, attachmentId: string) {
  await db.transaction(async (tx) => {
    const [att] = await tx.select().from(attachments).where(eq(attachments.id, attachmentId));
    if (!att) throw new CourseRuleError("not_found");
    const ctx = await assertCanEditLesson(tx, actor, att.lessonId);
    await tx.delete(attachments).where(eq(attachments.id, attachmentId));
    await tx.insert(auditLog).values({
      actorId: ctx.actor.id,
      action: "lesson.attachment.remove",
      entity: "lessons",
      entityId: att.lessonId,
      before: att,
    });
  });
}

/* ───────────── Access (RULE-012, enrollments) ───────────── */

export type Viewer = (Actor & { email: string }) | null;
export type AccessReason = "free_preview" | "enrolled" | "staff" | "admin";

/**
 * An active, unexpired enrollment for the course. With `lessonId`, a single-lesson enrollment for
 * that lesson also counts; without it, only whole-course enrollments count.
 */
export async function hasActiveEnrollment(
  db: Db | Tx,
  userId: string,
  courseId: string,
  lessonId?: string,
  now = new Date(),
) {
  const [row] = await db
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(
      and(
        eq(enrollments.userId, userId),
        eq(enrollments.courseId, courseId),
        eq(enrollments.status, "active"),
        or(isNull(enrollments.endsAt), gt(enrollments.endsAt, now)),
        lessonId ? or(isNull(enrollments.lessonId), eq(enrollments.lessonId, lessonId)) : isNull(enrollments.lessonId),
      ),
    )
    .limit(1);
  return Boolean(row);
}

/**
 * The one access rule for lesson content. Unpublished courses: staff and admins only.
 * Published: admins, course staff, free previews for anyone (even signed out), active enrollments.
 */
export async function lessonAccess(
  db: Db | Tx,
  viewer: Viewer,
  lesson: typeof lessons.$inferSelect,
  course: typeof courses.$inferSelect,
): Promise<AccessReason | null> {
  if (viewer && can(viewer, "courses.manage_any")) return "admin";
  if (viewer && (await staffRole(db, course.id, viewer.id))) return "staff";
  if (course.status !== "published") return null;
  if (lesson.isFreePreview) return "free_preview";
  if (viewer && (await hasActiveEnrollment(db, viewer.id, course.id, lesson.id))) return "enrolled";
  return null;
}

/* ───────────── Player (FR-046) ───────────── */

export type PlaybackSource =
  { kind: "embed"; provider: "youtube" | "gdrive" | "bunny"; url: string } | { kind: "unavailable" };

function playback(video: VideoSource | null): PlaybackSource | null {
  if (!video) return null;
  if (video.provider === "bunny") {
    const url = signedBunnyEmbedUrl(video.videoId);
    return url ? { kind: "embed", provider: "bunny", url } : { kind: "unavailable" };
  }
  return { kind: "embed", provider: video.provider, url: publicEmbedUrl(video)! };
}

/**
 * Video anti-piracy (owner request 2026-11-15). Bunny URLs are signed and expire in 10 minutes.
 * With `paidRequiresProtected`, a paid lesson's YouTube/Drive link is not given to students at all
 * (those links can be copied and shared); staff still see it to fix the lesson.
 */
async function securePlayback(
  db: Db,
  video: VideoSource | null,
  lesson: typeof lessons.$inferSelect,
  access: AccessReason,
): Promise<PlaybackSource | null> {
  const p = playback(video);
  if (!p || p.kind !== "embed" || p.provider === "bunny") return p;
  if (lesson.isFreePreview || access === "admin" || access === "staff") return p;
  const policy = await getSetting(db, "video_security");
  return policy.paidRequiresProtected ? { kind: "unavailable" } : p;
}

/** Name, email and a short id: enough to trace a leaked recording back to the account. */
function watermarkFor(viewer: NonNullable<Viewer>) {
  return `${viewer.email} · ${viewer.id.slice(0, 6)}`;
}

export type PlayerResult =
  | { status: "not_found" }
  | {
      status: "locked";
      course: { id: string; slug: string; titleAr: string; titleEn: string };
      lesson: { titleAr: string; titleEn: string };
      signInRequired: boolean;
    }
  | { status: "ok"; data: Awaited<ReturnType<typeof buildPlayer>> };

/**
 * Everything the lesson page needs, already access-checked. Signed URLs inside expire in 10 minutes,
 * so this is never cached. Locked lessons return only titles (for the paywall), never content.
 */
export async function getLessonForPlayer(
  db: Db,
  viewer: Viewer,
  courseSlug: string,
  lessonSlug: string,
): Promise<PlayerResult> {
  const [row] = await db
    .select({ lesson: lessons, course: courses })
    .from(lessons)
    .innerJoin(units, eq(units.id, lessons.unitId))
    .innerJoin(courses, eq(courses.id, units.courseId))
    .where(and(eq(courses.slug, courseSlug), eq(lessons.slug, lessonSlug)));
  if (!row) return { status: "not_found" };
  const access = await lessonAccess(db, viewer, row.lesson, row.course);
  if (!access) {
    if (row.course.status !== "published") return { status: "not_found" };
    return {
      status: "locked",
      course: { id: row.course.id, slug: row.course.slug, titleAr: row.course.titleAr, titleEn: row.course.titleEn },
      lesson: { titleAr: row.lesson.titleAr, titleEn: row.lesson.titleEn },
      signInRequired: !viewer,
    };
  }
  return { status: "ok", data: await buildPlayer(db, viewer, row.lesson, row.course, access) };
}

async function buildPlayer(
  db: Db,
  viewer: Viewer,
  lesson: typeof lessons.$inferSelect,
  course: typeof courses.$inferSelect,
  access: AccessReason,
) {
  const body = lesson.body ? lessonBodySchema.parse(lesson.body) : null;
  const video = lesson.video ? videoSourceSchema.parse(lesson.video) : null;

  const [courseUnits, atts] = await Promise.all([
    db.select().from(units).where(eq(units.courseId, course.id)).orderBy(asc(units.position)),
    db
      .select({ att: attachments, file: files })
      .from(attachments)
      .innerJoin(files, eq(files.id, attachments.fileId))
      .where(eq(attachments.lessonId, lesson.id))
      .orderBy(asc(attachments.position)),
  ]);
  const unitIds = courseUnits.map((u) => u.id);
  const outlineRows = unitIds.length
    ? await db
        .select({
          id: lessons.id,
          unitId: lessons.unitId,
          slug: lessons.slug,
          titleAr: lessons.titleAr,
          titleEn: lessons.titleEn,
          isFreePreview: lessons.isFreePreview,
          estimatedMinutes: lessons.estimatedMinutes,
          position: lessons.position,
        })
        .from(lessons)
        .where(inArray(lessons.unitId, unitIds))
        .orderBy(asc(lessons.position))
    : [];
  // Whole-course access (admins, staff, course enrollment) vs. lessons bought one by one.
  const wholeCourse =
    access === "admin" || access === "staff" || (viewer ? await hasActiveEnrollment(db, viewer.id, course.id) : false);
  const ownedLessons = new Set<string>();
  if (viewer && !wholeCourse) {
    const rows = await db
      .select({ lessonId: enrollments.lessonId })
      .from(enrollments)
      .where(
        and(
          eq(enrollments.userId, viewer.id),
          eq(enrollments.courseId, course.id),
          eq(enrollments.status, "active"),
          or(isNull(enrollments.endsAt), gt(enrollments.endsAt, new Date())),
        ),
      );
    rows.forEach((r) => r.lessonId && ownedLessons.add(r.lessonId));
  }
  const isLocked = (l: { id: string; isFreePreview: boolean }) =>
    !wholeCourse && !l.isFreePreview && !ownedLessons.has(l.id);
  const ordered = courseUnits.flatMap((u) => outlineRows.filter((l) => l.unitId === u.id));
  const index = ordered.findIndex((l) => l.id === lesson.id);

  // Signed URLs for images used in the body (only uploaded images).
  const imageIds = body ? referencedFileIds(body) : [];
  const imageFiles = imageIds.length ? await db.select().from(files).where(inArray(files.id, imageIds)) : [];
  const images: Record<string, string> = {};
  for (const f of imageFiles) if (f.uploaded) images[f.id] = await signedFileUrl(f, null, { download: false });

  return {
    access,
    course: { id: course.id, slug: course.slug, titleAr: course.titleAr, titleEn: course.titleEn, color: course.color },
    lesson: {
      id: lesson.id,
      slug: lesson.slug,
      titleAr: lesson.titleAr,
      titleEn: lesson.titleEn,
      estimatedMinutes: lesson.estimatedMinutes,
      isFreePreview: lesson.isFreePreview,
    },
    body,
    images,
    playback: await securePlayback(db, video, lesson, access),
    /** Moving-watermark text for the signed-in viewer (null: no watermark). */
    watermark: viewer && (await getSetting(db, "video_security")).watermark ? watermarkFor(viewer) : null,
    watermarkOpacity: (await getSetting(db, "video_security")).watermarkOpacity,
    attachments: atts.map(({ att, file }) => ({
      id: att.id,
      titleAr: att.titleAr,
      titleEn: att.titleEn,
      downloadable: att.downloadable,
      mime: file.mime,
      size: file.size,
    })),
    outline: courseUnits.map((u) => ({
      id: u.id,
      titleAr: u.titleAr,
      titleEn: u.titleEn,
      lessons: outlineRows
        .filter((l) => l.unitId === u.id)
        .map((l) => ({ ...l, locked: isLocked(l), current: l.id === lesson.id })),
    })),
    prev: index > 0 ? { slug: ordered[index - 1].slug, locked: isLocked(ordered[index - 1]) } : null,
    next:
      index >= 0 && index < ordered.length - 1
        ? { slug: ordered[index + 1].slug, locked: isLocked(ordered[index + 1]) }
        : null,
    /** RULE-012: signed-out viewers can read a free preview but need to sign in for checks and progress. */
    canInteract: viewer !== null,
    viewerId: viewer?.id ?? null,
  };
}

/** Signed URL for an attachment: access-checked; view-only files refuse download. PDFs are watermarked. */
export async function getAttachmentUrl(db: Db, viewer: Viewer, attachmentId: string, mode: "view" | "download") {
  const [row] = await db
    .select({ att: attachments, file: files })
    .from(attachments)
    .innerJoin(files, eq(files.id, attachments.fileId))
    .where(eq(attachments.id, attachmentId));
  if (!row) throw new CourseRuleError("not_found");
  const { lesson, course } = await lessonContext(db, row.att.lessonId);
  const access = await lessonAccess(db, viewer, lesson, course);
  // Attachments of free previews still need a signed-in viewer (watermark needs an identity).
  if (!access || !viewer) throw new ForbiddenError("self");
  if (mode === "download" && !row.att.downloadable && access !== "admin" && access !== "staff")
    throw new ForbiddenError("self");
  await db.insert(auditLog).values({
    actorId: viewer.id,
    action: `lesson.attachment.${mode}`,
    entity: "attachments",
    entityId: attachmentId,
  });
  return signedFileUrl(row.file, viewer, { download: mode === "download" });
}

/** Editor read: lesson with raw body/video and attachments, plus pending revisions. Staff and admins. */
export async function getLessonForEditor(db: Db, actor: Actor | null, lessonId: string) {
  if (!actor) throw new ForbiddenError("self");
  const { lesson, course } = await lessonContext(db, lessonId);
  const role = await staffRole(db, course.id, actor.id);
  if (!can(actor, "courses.manage_any") && !role) throw new ForbiddenError("courses.manage_any");
  const [atts, revisions] = await Promise.all([
    db
      .select({ att: attachments, file: files })
      .from(attachments)
      .innerJoin(files, eq(files.id, attachments.fileId))
      .where(eq(attachments.lessonId, lessonId))
      .orderBy(asc(attachments.position)),
    db
      .select()
      .from(lessonRevisions)
      .where(eq(lessonRevisions.lessonId, lessonId))
      .orderBy(desc(lessonRevisions.createdAt)),
  ]);
  const directEdit = can(actor, "courses.manage_any") || (role === "teacher" && course.status === "draft");
  const proposeEdit = !directEdit && role === "teacher" && course.status === "published";
  return {
    course: { id: course.id, slug: course.slug, status: course.status, titleAr: course.titleAr },
    lesson,
    attachments: atts.map(({ att, file }) => ({
      ...att,
      file: { name: file.originalName, mime: file.mime, size: file.size },
    })),
    revisions,
    mode: directEdit ? ("direct" as const) : proposeEdit ? ("revision" as const) : ("read_only" as const),
  };
}
