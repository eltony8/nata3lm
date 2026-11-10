import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import { auditLog, files, filePurposes } from "@/server/db/schema";
import { ForbiddenError, can, type Actor } from "@/server/permissions";
import * as storage from "@/server/integrations/storage";

/* ───────── Upload policy (NFR-007) ───────── */

const MB = 1024 * 1024;
export const uploadPolicy: Record<(typeof filePurposes)[number], { maxBytes: number; mimes: readonly string[] }> = {
  attachment: {
    maxBytes: 50 * MB,
    mimes: [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "application/vnd.ms-powerpoint",
      "image/png",
      "image/jpeg",
      "image/webp",
      "application/zip",
    ],
  },
  image: { maxBytes: 5 * MB, mimes: ["image/png", "image/jpeg", "image/webp", "image/svg+xml"] },
  receipt: { maxBytes: 5 * MB, mimes: ["application/pdf", "image/png", "image/jpeg", "image/webp"] },
  submission: {
    maxBytes: 20 * MB,
    mimes: ["application/pdf", "image/png", "image/jpeg", "application/zip", "text/plain", "text/x-python"],
  },
};

export class UploadRejectedError extends Error {
  constructor(public readonly code: "type" | "size" | "missing" | "mismatch") {
    super(`Upload rejected: ${code}`);
    this.name = "UploadRejectedError";
  }
}

const uploadInput = z.object({
  purpose: z.enum(filePurposes),
  name: z.string().trim().min(1).max(200),
  mime: z.string().min(3).max(120),
  size: z.coerce.number().int().positive(),
});

/** Who may upload which purpose. Course content needs authoring rights; receipts/submissions any signed-in user. */
function assertCanUpload(actor: Actor, purpose: (typeof filePurposes)[number]) {
  if ((purpose === "attachment" || purpose === "image") && !can(actor, "courses.create"))
    throw new ForbiddenError("courses.create");
}

/** Step 1: register the file and get a signed PUT URL (type and size are fixed in the signature). */
export async function createUpload(db: Db, actor: Actor | null, input: unknown) {
  if (!actor) throw new ForbiddenError("self");
  const data = uploadInput.parse(input);
  assertCanUpload(actor, data.purpose);
  const policy = uploadPolicy[data.purpose];
  if (!policy.mimes.includes(data.mime)) throw new UploadRejectedError("type");
  if (data.size > policy.maxBytes) throw new UploadRejectedError("size");
  const id = randomUUID();
  const ext = data.name.includes(".")
    ? data.name
        .split(".")
        .pop()!
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "")
        .slice(0, 8)
    : "bin";
  const bucketKey = `${data.purpose}/${id}.${ext || "bin"}`;
  await db.insert(files).values({
    id,
    bucketKey,
    originalName: data.name,
    mime: data.mime,
    size: data.size,
    purpose: data.purpose,
    ownerId: actor.id,
  });
  const uploadUrl = await storage.signUpload(bucketKey, data.mime, data.size);
  return { fileId: id, uploadUrl, expiresIn: storage.SIGNED_URL_TTL_SECONDS };
}

/** Step 2: after the browser PUT, confirm the object exists with the declared size. */
export async function confirmUpload(db: Db, actor: Actor | null, fileId: string) {
  if (!actor) throw new ForbiddenError("self");
  const [file] = await db.select().from(files).where(eq(files.id, fileId));
  if (!file || file.ownerId !== actor.id) throw new ForbiddenError("self");
  const head = await storage.headObject(file.bucketKey);
  if (!head) throw new UploadRejectedError("missing");
  if (head.size !== file.size) throw new UploadRejectedError("mismatch");
  await db.transaction(async (tx) => {
    await tx.update(files).set({ uploaded: true }).where(eq(files.id, fileId));
    await tx.insert(auditLog).values({
      actorId: actor.id,
      action: "file.upload",
      entity: "files",
      entityId: fileId,
      after: { purpose: file.purpose, size: file.size, mime: file.mime },
    });
  });
  return { fileId };
}

export async function getFile(db: Db, fileId: string) {
  const [file] = await db.select().from(files).where(eq(files.id, fileId));
  return file ?? null;
}

/* ───────── Watermark (FR-044) ───────── */

/**
 * Stamps every page of a PDF with the student's email and the date (diagonal, light, repeated).
 * Standard PDF fonts are Latin-only, so the stamp is the email + ISO date (always Latin).
 */
export async function watermarkPdf(bytes: Uint8Array, email: string, date = new Date()): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(bytes, { ignoreEncryption: false });
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const label = `${email} · ${date.toISOString().slice(0, 10)}`;
  for (const page of pdf.getPages()) {
    const { width, height } = page.getSize();
    const size = Math.max(10, Math.min(width, height) / 30);
    for (let y = height * 0.15; y < height; y += height / 3) {
      page.drawText(label, {
        x: width * 0.1,
        y,
        size,
        font,
        color: rgb(0.45, 0.45, 0.5),
        opacity: 0.18,
        rotate: degrees(30),
      });
    }
    page.drawText(label, { x: 12, y: 8, size: 7, font, color: rgb(0.4, 0.4, 0.45), opacity: 0.6 });
  }
  pdf.setProducer("Nata3lm");
  pdf.setModificationDate(date);
  // load() stamped pdf-lib as producer; setProducer above replaces it before saving.
  return pdf.save();
}

/**
 * A signed URL for a stored file, watermarked for `viewerEmail` when it's a PDF.
 * The watermarked copy is cached per (file, viewer) in the bucket.
 */
export async function signedFileUrl(
  file: typeof files.$inferSelect,
  viewer: { id: string; email: string } | null,
  opts: { download: boolean },
) {
  let key = file.bucketKey;
  if (file.mime === "application/pdf" && viewer) {
    const stamped = `watermarked/${file.id}/${viewer.id}.pdf`;
    if (!(await storage.headObject(stamped))) {
      const original = await storage.getObjectBytes(file.bucketKey);
      await storage.putObject(stamped, await watermarkPdf(original, viewer.email), "application/pdf");
    }
    key = stamped;
  }
  return storage.signDownload(key, { filename: file.originalName, inline: !opts.download });
}
