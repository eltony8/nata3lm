import { randomUUID } from "node:crypto";
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import type { Db } from "@/server/db/client";
import { uploadInput, type FilePurpose, type UploadTicketDto } from "@/server/modules/lessons/dto/files.dto";
import { auditRepository } from "@/server/common/audit.repository";
import { filesRepository, type FileRow } from "@/server/modules/lessons/repository/files.repository";
import { ForbiddenError, can, type Actor } from "@/server/common/permissions";
import * as storage from "@/server/integrations/storage";

/* ───────── Upload policy (NFR-007) ───────── */

const MB = 1024 * 1024;
export const uploadPolicy: Record<FilePurpose, { maxBytes: number; mimes: readonly string[] }> = {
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
  video: {
    maxBytes: 500 * MB,
    mimes: ["video/mp4", "video/webm", "video/quicktime", "video/x-matroska", "video/ogg"],
  },
};

export class UploadRejectedError extends Error {
  constructor(public readonly code: "type" | "size" | "missing" | "mismatch") {
    super(`Upload rejected: ${code}`);
    this.name = "UploadRejectedError";
  }
}

/** Who may upload which purpose. Course content needs authoring rights; receipts/submissions any signed-in user. */
function assertCanUpload(actor: Actor, purpose: FilePurpose) {
  if ((purpose === "attachment" || purpose === "image" || purpose === "video") && !can(actor, "courses.create"))
    throw new ForbiddenError("courses.create");
}

/**
 * Step 1: register the file and get where to PUT it. By default that's our own route
 * (`/api/uploads/<id>`): the server checks the file and stores it, so uploads never depend on the
 * bucket's CORS settings. `UPLOAD_DIRECT=true` hands out a signed bucket URL instead (faster for big
 * files, but the bucket must allow PUT from the site's origin).
 */
export async function createUpload(db: Db, actor: Actor | null, input: unknown): Promise<UploadTicketDto> {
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
  await filesRepository.insert(db, {
    id,
    bucketKey,
    originalName: data.name,
    mime: data.mime,
    size: data.size,
    purpose: data.purpose,
    ownerId: actor.id,
  });
  const uploadUrl =
    process.env.UPLOAD_DIRECT === "true"
      ? await storage.signUpload(bucketKey, data.mime, data.size)
      : `/api/uploads/${id}`;
  return { fileId: id, uploadUrl, expiresIn: storage.SIGNED_URL_TTL_SECONDS };
}

/**
 * Step 1b (default path): the browser PUTs the bytes to our route and the server stores them.
 * Only the owner, only before it was confirmed, only the declared type and exactly the declared size.
 */
export async function storeUploadContent(
  db: Db,
  actor: Actor | null,
  fileId: string,
  contentType: string | null,
  body: Uint8Array,
) {
  if (!actor) throw new ForbiddenError("self");
  const file = await filesRepository.findById(db, fileId);
  if (!file || file.ownerId !== actor.id || file.uploaded) throw new ForbiddenError("self");
  if ((contentType ?? "").split(";")[0].trim() !== file.mime) throw new UploadRejectedError("type");
  if (body.byteLength !== file.size) throw new UploadRejectedError("mismatch");
  await storage.putObject(file.bucketKey, body, file.mime);
  return { stored: true };
}

/** Step 2: after the browser PUT, confirm the object exists with the declared size. */
export async function confirmUpload(db: Db, actor: Actor | null, fileId: string) {
  if (!actor) throw new ForbiddenError("self");
  const file = await filesRepository.findById(db, fileId);
  if (!file || file.ownerId !== actor.id) throw new ForbiddenError("self");
  const head = await storage.headObject(file.bucketKey);
  if (!head) throw new UploadRejectedError("missing");
  if (head.size !== file.size) throw new UploadRejectedError("mismatch");
  await db.transaction(async (tx) => {
    await filesRepository.markUploaded(tx, fileId);
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: "file.upload",
      entity: "files",
      entityId: fileId,
      after: { purpose: file.purpose, size: file.size, mime: file.mime },
    });
  });
  return { fileId };
}

export const getFile = (db: Db, fileId: string) => filesRepository.findById(db, fileId);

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
  file: FileRow,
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

/**
 * Returns a short-lived signed URL for streaming an uploaded lesson video.
 * Only confirmed videos (`purpose === "video"` and `uploaded === true`) are served.
 */
export async function signVideoStreamUrl(db: Db, actor: Actor | null, fileId: string): Promise<string | null> {
  if (!actor) throw new ForbiddenError("self");
  const file = await filesRepository.findById(db, fileId);
  if (!file || file.purpose !== "video" || !file.uploaded) return null;
  return storage.signDownload(file.bucketKey, { filename: file.originalName, inline: true });
}
