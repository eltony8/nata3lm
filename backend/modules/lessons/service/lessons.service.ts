import type { Db } from "@/server/db/client";
import { assertCan, can, ForbiddenError, type Actor } from "@/server/common/permissions";
import { lessonBodySchema, referencedFileIds, type LessonBody } from "@shared/lesson-body";
import { publicEmbedUrl, videoSourceSchema, type VideoSource } from "@shared/video";
import { signedBunnyEmbedUrl } from "@/server/integrations/bunny";
import {
  attachmentInput,
  contentInput,
  type AccessReason,
  type PlaybackSource,
  type SaveContentResult,
} from "@/server/modules/lessons/dto/lessons.dto";
import { lessonsMapper } from "@/server/modules/lessons/mapper/lessons.mapper";
import { auditRepository } from "@/server/common/audit.repository";
import {
  lessonsRepository as repo,
  type CourseRow,
  type LessonRow,
} from "@/server/modules/lessons/repository/lessons.repository";
import type { Executor } from "@/server/common/executor";
import { CourseRuleError } from "@/server/modules/catalog/service/courses.service";
import { getSetting } from "@/server/modules/settings/service/settings.service";
import { signedFileUrl } from "@/server/modules/lessons/service/files.service";

export type { AccessReason, PlaybackSource, SaveContentResult } from "@/server/modules/lessons/dto/lessons.dto";

/* ───────────── Helpers ───────────── */

export async function lessonContext(db: Executor, lessonId: string) {
  const row = await repo.findWithCourse(db, lessonId);
  if (!row) throw new CourseRuleError("not_found");
  return row;
}

export const staffRole = (db: Executor, courseId: string, userId: string) => repo.staffRole(db, courseId, userId);

/** Image files referenced by a body must exist, be uploaded images, and belong to the editor (or the editor is an admin). */
async function assertBodyFiles(db: Executor, actor: Actor, body: LessonBody) {
  const ids = referencedFileIds(body);
  if (!ids.length) return;
  const rows = await repo.filesByIds(db, ids);
  const ok = rows.length === ids.length && rows.every((f) => f.uploaded && f.purpose === "image");
  if (!ok) throw new CourseRuleError("invalid_reference");
  if (!can(actor, "courses.manage_any") && rows.some((f) => f.ownerId !== actor.id))
    throw new CourseRuleError("invalid_reference");
}

/* ───────────── Editing (FR-041, FR-045) ───────────── */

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
      await repo.updateContent(tx, lessonId, data);
      await auditRepository.insert(tx, {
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
      const revisionId = await repo.insertRevision(tx, {
        lessonId,
        authorId: actor.id,
        body: data.body,
        video: data.video,
        note: note?.slice(0, 1000) ?? null,
      });
      await auditRepository.insert(tx, {
        actorId: actor.id,
        action: "lesson.revision.submit",
        entity: "lessons",
        entityId: lessonId,
        after: { revisionId },
      });
      return { mode: "revision", revisionId } as const;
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
    const rev = await repo.findRevision(tx, revisionId);
    if (!rev) throw new CourseRuleError("not_found");
    if (rev.status !== "in_review") throw new CourseRuleError("wrong_status");
    if (decision === "approved") {
      // Re-validate: the schema may have changed since submission.
      await repo.updateContent(tx, rev.lessonId, contentInput.parse({ body: rev.body, video: rev.video }));
    }
    await repo.updateRevision(tx, revisionId, {
      status: decision,
      decidedBy: actor.id,
      decidedAt: new Date(),
      decisionNote: note?.slice(0, 2000) ?? null,
    });
    await auditRepository.insert(tx, {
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
  return repo.pendingRevisions(db);
}

/* ───────────── Attachments (FR-044) ───────────── */

async function assertCanEditLesson(tx: Executor, actor: Actor | null, lessonId: string) {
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
    const file = await repo.findFile(tx, data.fileId);
    if (!file || !file.uploaded || file.purpose !== "attachment") throw new CourseRuleError("invalid_reference");
    if (file.ownerId !== ctx.actor.id && !can(ctx.actor, "courses.manage_any"))
      throw new CourseRuleError("invalid_reference");
    const row = await repo.insertAttachment(tx, {
      lessonId,
      ...data,
      position: await repo.countAttachments(tx, lessonId),
    });
    await auditRepository.insert(tx, {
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
    const att = await repo.findAttachment(tx, attachmentId);
    if (!att) throw new CourseRuleError("not_found");
    const ctx = await assertCanEditLesson(tx, actor, att.lessonId);
    await repo.deleteAttachment(tx, attachmentId);
    await auditRepository.insert(tx, {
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

/**
 * An active, unexpired enrollment for the course. With `lessonId`, a single-lesson enrollment for
 * that lesson also counts; without it, only whole-course enrollments count.
 */
export const hasActiveEnrollment = (
  db: Executor,
  userId: string,
  courseId: string,
  lessonId?: string,
  now = new Date(),
) => repo.hasActiveEnrollment(db, userId, courseId, lessonId, now);

/**
 * The one access rule for lesson content. Unpublished courses: staff and admins only.
 * Published: admins, course staff, free previews for anyone (even signed out), active enrollments.
 */
export async function lessonAccess(
  db: Executor,
  viewer: Viewer,
  lesson: LessonRow,
  course: CourseRow,
): Promise<AccessReason | null> {
  if (viewer && can(viewer, "courses.manage_any")) return "admin";
  if (viewer && (await staffRole(db, course.id, viewer.id))) return "staff";
  if (course.status !== "published") return null;
  if (lesson.isFreePreview) return "free_preview";
  if (viewer && (await hasActiveEnrollment(db, viewer.id, course.id, lesson.id))) return "enrolled";
  return null;
}

/* ───────────── Player (FR-046) ───────────── */

function playback(video: VideoSource | null): PlaybackSource | null {
  if (!video) return null;
  if (video.provider === "upload") {
    return { kind: "video", provider: "upload", url: `/api/videos/${video.fileId}` };
  }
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
  lesson: LessonRow,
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
  const row = await repo.findBySlugs(db, courseSlug, lessonSlug);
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

async function buildPlayer(db: Db, viewer: Viewer, lesson: LessonRow, course: CourseRow, access: AccessReason) {
  const body = lesson.body ? lessonBodySchema.parse(lesson.body) : null;
  const video = lesson.video ? videoSourceSchema.parse(lesson.video) : null;
  const now = new Date();

  const [courseUnits, atts] = await Promise.all([
    repo.unitsOf(db, course.id),
    repo.attachmentsWithFiles(db, lesson.id),
  ]);
  const outlineRows = await repo.outline(
    db,
    courseUnits.map((u) => u.id),
  );
  // Whole-course access (admins, staff, course enrollment) vs. lessons bought one by one.
  const wholeCourse =
    access === "admin" || access === "staff" || (viewer ? await hasActiveEnrollment(db, viewer.id, course.id) : false);
  const ownedLessons = new Set(viewer && !wholeCourse ? await repo.ownedLessonIds(db, viewer.id, course.id, now) : []);
  const isLocked = (l: { id: string; isFreePreview: boolean }) =>
    !wholeCourse && !l.isFreePreview && !ownedLessons.has(l.id);
  const ordered = courseUnits.flatMap((u) => outlineRows.filter((l) => l.unitId === u.id));
  const index = ordered.findIndex((l) => l.id === lesson.id);

  // Signed URLs for images used in the body (only uploaded images).
  const imageFiles = await repo.filesByIds(db, body ? referencedFileIds(body) : []);
  const images: Record<string, string> = {};
  for (const f of imageFiles) if (f.uploaded) images[f.id] = await signedFileUrl(f, null, { download: false });
  const videoPolicy = await getSetting(db, "video_security");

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
    watermark: viewer && videoPolicy.watermark ? watermarkFor(viewer) : null,
    watermarkOpacity: videoPolicy.watermarkOpacity,
    attachments: atts.map(lessonsMapper.toPlayerAttachment),
    outline: lessonsMapper.toOutline(courseUnits, outlineRows, lesson.id, isLocked),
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
  const row = await repo.findAttachmentWithFile(db, attachmentId);
  if (!row) throw new CourseRuleError("not_found");
  const { lesson, course } = await lessonContext(db, row.att.lessonId);
  const access = await lessonAccess(db, viewer, lesson, course);
  // Attachments of free previews still need a signed-in viewer (watermark needs an identity).
  if (!access || !viewer) throw new ForbiddenError("self");
  if (mode === "download" && !row.att.downloadable && access !== "admin" && access !== "staff")
    throw new ForbiddenError("self");
  await auditRepository.insert(db, {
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
    repo.attachmentsWithFiles(db, lessonId),
    repo.revisionsOf(db, lessonId),
  ]);
  const directEdit = can(actor, "courses.manage_any") || (role === "teacher" && course.status === "draft");
  const proposeEdit = !directEdit && role === "teacher" && course.status === "published";
  return {
    course: { id: course.id, slug: course.slug, status: course.status, titleAr: course.titleAr },
    lesson,
    attachments: atts.map(lessonsMapper.toEditorAttachment),
    revisions,
    mode: directEdit ? ("direct" as const) : proposeEdit ? ("revision" as const) : ("read_only" as const),
  };
}
