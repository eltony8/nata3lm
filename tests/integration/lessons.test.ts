import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq, inArray, like } from "drizzle-orm";
import { PDFDocument } from "pdf-lib";
import { createDb } from "@/server/db/client";
import { auditLog, courses, enrollments, files, lessons, units, userRoles, users } from "@/server/db/schema";
import { ForbiddenError, type Actor } from "@/server/common/permissions";
import { ensureBucket, headObject } from "@/server/integrations/storage";
import {
  addLesson,
  addUnit,
  createCourse,
  decideReview,
  submitForReview,
} from "@/server/modules/catalog/service/courses.service";
import {
  confirmUpload,
  createUpload,
  storeUploadContent,
  UploadRejectedError,
} from "@/server/modules/lessons/service/files.service";
import {
  addAttachment,
  decideRevision,
  getAttachmentUrl,
  getLessonForEditor,
  getLessonForPlayer,
  saveLessonContent,
} from "@/server/modules/lessons/service/lessons.service";
import { tracks } from "@/server/db/schema";

const db = createDb(process.env.DATABASE_URL!);
const P = "itl-";
const admin: Actor = { id: `${P}admin`, roles: ["super_admin"] };
const teacher: Actor = { id: `${P}teacher`, roles: ["teacher"] };
const student = { id: `${P}student`, roles: ["student"] as const, email: `${P}student@nata3lm.test` };
const other = { id: `${P}other`, roles: ["student"] as const, email: `${P}other@nata3lm.test` };
const viewer = (u: { id: string; roles: readonly string[]; email?: string }) =>
  ({ id: u.id, roles: u.roles, email: u.email ?? `${u.id}@nata3lm.test` }) as Parameters<typeof getLessonForPlayer>[1];

let courseId = "";
let freeLessonId = "";
let paidLessonId = "";

async function upload(actor: Actor, purpose: string, name: string, mime: string, bytes: Uint8Array) {
  const { fileId, uploadUrl } = await createUpload(db, actor, { purpose, name, mime, size: bytes.length });
  // Default path: the browser PUTs to our route (/api/uploads/<id>), which calls storeUploadContent.
  expect(uploadUrl).toBe(`/api/uploads/${fileId}`);
  await storeUploadContent(db, actor, fileId, mime, bytes);
  await confirmUpload(db, actor, fileId);
  return fileId;
}

async function samplePdf() {
  const doc = await PDFDocument.create();
  doc.addPage([400, 400]);
  return doc.save();
}

async function cleanup() {
  // Users first: their enrollments cascade (enrollments block deleting courses on purpose).
  const ids = (
    await db
      .select({ id: users.id })
      .from(users)
      .where(like(users.id, `${P}%`))
  ).map((u) => u.id);
  if (ids.length) await db.delete(users).where(inArray(users.id, ids));
  await db.delete(courses).where(like(courses.slug, `${P}%`));
  await db.delete(files).where(like(files.ownerId, `${P}%`));
  await db.delete(auditLog).where(like(auditLog.actorId, `${P}%`));
}

beforeAll(async () => {
  await ensureBucket();
  await cleanup();
  for (const u of [admin, teacher, student, other]) {
    await db.insert(users).values({ id: u.id, name: u.id, email: `${u.id}@nata3lm.test`, emailVerified: true });
    await db.insert(userRoles).values(u.roles.map((role) => ({ userId: u.id, role })));
  }
  const [qudurat] = await db.select().from(tracks).where(eq(tracks.slug, "qudurat"));
  const course = await createCourse(db, teacher, {
    slug: `${P}course`,
    kind: "track_course",
    trackId: qudurat.id,
    titleAr: "كورس تجربة",
    titleEn: "Test course",
  });
  courseId = course.id;
  const unit = await addUnit(db, teacher, courseId, { titleAr: "الوحدة", titleEn: "Unit" });
  freeLessonId = (
    await addLesson(db, teacher, unit.id, { slug: "01-free", titleAr: "مجاني", titleEn: "Free", isFreePreview: true })
  ).id;
  paidLessonId = (await addLesson(db, teacher, unit.id, { slug: "02-paid", titleAr: "مدفوع", titleEn: "Paid" })).id;
});

afterAll(async () => {
  await cleanup();
  await db.$client.end();
});

const body = (text: string) => ({ version: 1, blocks: [{ type: "paragraph", content: [{ text }] }] });

describe("uploads (real S3 API)", () => {
  it("uploads through a signed URL and confirms the size", async () => {
    const id = await upload(teacher, "attachment", "notes.pdf", "application/pdf", await samplePdf());
    const [row] = await db.select().from(files).where(eq(files.id, id));
    expect(row.uploaded).toBe(true);
  });

  it("the upload route only stores the owner's file, with the declared type and exact size", async () => {
    const bytes = new TextEncoder().encode("%PDF-1.4 tiny");
    const { fileId } = await createUpload(db, teacher, {
      purpose: "attachment",
      name: "notes.pdf",
      mime: "application/pdf",
      size: bytes.length,
    });
    await expect(storeUploadContent(db, student, fileId, "application/pdf", bytes)).rejects.toMatchObject({
      name: "ForbiddenError",
    });
    await expect(storeUploadContent(db, teacher, fileId, "image/png", bytes)).rejects.toMatchObject({ code: "type" });
    await expect(storeUploadContent(db, teacher, fileId, "application/pdf", bytes.slice(0, 3))).rejects.toMatchObject({
      code: "mismatch",
    });
    await storeUploadContent(db, teacher, fileId, "application/pdf; charset=binary", bytes);
    await confirmUpload(db, teacher, fileId);
    // Once confirmed, the file can't be overwritten.
    await expect(storeUploadContent(db, teacher, fileId, "application/pdf", bytes)).rejects.toMatchObject({
      name: "ForbiddenError",
    });
  });

  it("rejects wrong types and sizes, students uploading course files, and unconfirmed uploads", async () => {
    await expect(
      createUpload(db, teacher, { purpose: "image", name: "x.pdf", mime: "application/pdf", size: 10 }),
    ).rejects.toMatchObject({ code: "type" });
    await expect(
      createUpload(db, teacher, { purpose: "receipt", name: "r.png", mime: "image/png", size: 6 * 1024 * 1024 }),
    ).rejects.toBeInstanceOf(UploadRejectedError);
    await expect(
      createUpload(db, student, { purpose: "attachment", name: "a.pdf", mime: "application/pdf", size: 10 }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    const { fileId } = await createUpload(db, student, {
      purpose: "receipt",
      name: "r.png",
      mime: "image/png",
      size: 10,
    });
    await expect(confirmUpload(db, student, fileId)).rejects.toMatchObject({ code: "missing" });
    await expect(confirmUpload(db, other, fileId)).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("lesson content and revisions", () => {
  it("the draft's teacher saves directly; bodies are validated", async () => {
    await expect(
      saveLessonContent(db, teacher, paidLessonId, { body: { version: 1, blocks: [{ type: "script" }] }, video: null }),
    ).rejects.toThrow();
    const res = await saveLessonContent(db, teacher, paidLessonId, {
      body: body("النسخة الأولى"),
      video: { provider: "youtube", videoId: "dQw4w9WgXcQ" },
    });
    expect(res).toEqual({ mode: "saved" });
    await saveLessonContent(db, teacher, freeLessonId, { body: body("درس مجاني"), video: null });
    await expect(saveLessonContent(db, student, paidLessonId, { body: body("x"), video: null })).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });

  it("an image block must point to an uploaded image the editor owns", async () => {
    const pdfId = await upload(teacher, "attachment", "a.pdf", "application/pdf", await samplePdf());
    const bad = { version: 1, blocks: [{ type: "image", fileId: pdfId, altAr: "س", altEn: "x" }] };
    await expect(saveLessonContent(db, teacher, paidLessonId, { body: bad, video: null })).rejects.toMatchObject({
      code: "invalid_reference",
    });
  });

  it("after publishing, the teacher's edits become a revision that an admin approves", async () => {
    await submitForReview(db, teacher, courseId);
    await decideReview(db, admin, courseId, "approved");
    const res = await saveLessonContent(
      db,
      teacher,
      paidLessonId,
      { body: body("النسخة التانية"), video: null },
      "صححت مثال",
    );
    expect(res.mode).toBe("revision");
    const [stillOld] = await db.select().from(lessons).where(eq(lessons.id, paidLessonId));
    expect(JSON.stringify(stillOld.body)).toContain("النسخة الأولى");
    expect((await getLessonForEditor(db, teacher, paidLessonId)).mode).toBe("revision");

    await expect(
      decideRevision(db, admin, (res as { revisionId: string }).revisionId, "rejected"),
    ).rejects.toMatchObject({ code: "wrong_status" });
    await decideRevision(db, admin, (res as { revisionId: string }).revisionId, "approved");
    const [updated] = await db.select().from(lessons).where(eq(lessons.id, paidLessonId));
    expect(JSON.stringify(updated.body)).toContain("النسخة التانية");
    expect(updated.video).toBeNull();
  });
});

describe("access and the player", () => {
  it("free previews open for signed-out visitors; paid lessons are locked with titles only", async () => {
    const free = await getLessonForPlayer(db, null, `${P}course`, "01-free");
    expect(free.status).toBe("ok");
    if (free.status === "ok") {
      expect(free.data.access).toBe("free_preview");
      expect(free.data.canInteract).toBe(false);
      expect(free.data.next).toEqual({ slug: "02-paid", locked: true });
    }
    const paid = await getLessonForPlayer(db, null, `${P}course`, "02-paid");
    expect(paid).toMatchObject({ status: "locked", signInRequired: true });
    expect(JSON.stringify(paid)).not.toContain("النسخة");
    const paidSignedIn = await getLessonForPlayer(db, viewer(student), `${P}course`, "02-paid");
    expect(paidSignedIn).toMatchObject({ status: "locked", signInRequired: false });
  });

  it("an active enrollment unlocks; an expired or locked one doesn't", async () => {
    const [enr] = await db.insert(enrollments).values({ userId: student.id, courseId, source: "manual" }).returning();
    const ok = await getLessonForPlayer(db, viewer(student), `${P}course`, "02-paid");
    expect(ok.status).toBe("ok");
    if (ok.status === "ok") {
      expect(ok.data.access).toBe("enrolled");
      expect(ok.data.outline[0].lessons.every((l) => !l.locked)).toBe(true);
    }
    await db
      .update(enrollments)
      .set({ endsAt: new Date(Date.now() - 1000) })
      .where(eq(enrollments.id, enr.id));
    expect((await getLessonForPlayer(db, viewer(student), `${P}course`, "02-paid")).status).toBe("locked");
    await db.update(enrollments).set({ endsAt: null, status: "locked" }).where(eq(enrollments.id, enr.id));
    expect((await getLessonForPlayer(db, viewer(student), `${P}course`, "02-paid")).status).toBe("locked");
    await db.update(enrollments).set({ status: "active" }).where(eq(enrollments.id, enr.id));
  });

  it("view-only attachments refuse downloads; PDFs are watermarked per viewer", async () => {
    const fileId = await upload(admin, "attachment", "sheet.pdf", "application/pdf", await samplePdf());
    const att = await addAttachment(db, admin, paidLessonId, {
      fileId,
      titleAr: "ملخص",
      titleEn: "Summary",
      downloadable: false,
    });
    await expect(getAttachmentUrl(db, viewer(student), att.id, "download")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(getAttachmentUrl(db, viewer(other), att.id, "view")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(getAttachmentUrl(db, null, att.id, "view")).rejects.toBeInstanceOf(ForbiddenError);

    const url = await getAttachmentUrl(db, viewer(student), att.id, "view");
    expect(url).toContain("X-Amz-Expires=600");
    expect(await headObject(`watermarked/${fileId}/${student.id}.pdf`)).not.toBeNull();
    const res = await fetch(url);
    expect(res.ok).toBe(true);
    const stamped = await PDFDocument.load(new Uint8Array(await res.arrayBuffer()), { updateMetadata: false });
    expect(stamped.getProducer()).toBe("Nata3lm");
    const audit = await db
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.actorId, student.id), eq(auditLog.action, "lesson.attachment.view")));
    expect(audit).toHaveLength(1);
  });

  it("unpublished courses are invisible to students but open to staff", async () => {
    await db.update(courses).set({ status: "archived" }).where(eq(courses.id, courseId));
    expect((await getLessonForPlayer(db, viewer(student), `${P}course`, "01-free")).status).toBe("not_found");
    expect((await getLessonForPlayer(db, viewer(teacher), `${P}course`, "02-paid")).status).toBe("ok");
    await db.update(courses).set({ status: "published" }).where(eq(courses.id, courseId));
    const units0 = await db.select().from(units).where(eq(units.courseId, courseId));
    expect(units0).toHaveLength(1);
  });
});
