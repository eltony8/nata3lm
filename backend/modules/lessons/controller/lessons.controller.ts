"use server";

import { updateTag } from "next/cache";
import { db } from "@/server/db/client";
import { getCurrentUser, type CurrentUser } from "@/server/auth/session";
import { CATALOG_TAG } from "@/server/modules/catalog/controller/catalog.queries";
import { confirmUpload, createUpload } from "@/server/modules/lessons/service/files.service";
import * as lessons from "@/server/modules/lessons/service/lessons.service";
import { toActionError, type ActionResult } from "@/server/common/action-result";

/** Lesson content and file actions. Rules and permissions live in the services. */
async function run<T>(fn: (actor: CurrentUser) => Promise<T>, refreshCatalog = false): Promise<ActionResult<T>> {
  const actor = await getCurrentUser();
  if (!actor) return { ok: false, error: "unauthenticated" };
  try {
    const data = await fn(actor);
    if (refreshCatalog) updateTag(CATALOG_TAG);
    return { ok: true, data };
  } catch (error) {
    return toActionError(error);
  }
}

/* Uploads: 1) startUpload → PUT the file to `uploadUrl` from the browser → 2) finishUpload. */
export const startUpload = async (input: { purpose: string; name: string; mime: string; size: number }) =>
  run((a) => createUpload(db(), a, input));
export const finishUpload = async (fileId: string) => run((a) => confirmUpload(db(), a, String(fileId)));

/* Content */
export const saveLessonContent = async (lessonId: string, input: unknown, note?: string) =>
  run((a) => lessons.saveLessonContent(db(), a, String(lessonId), input, note));
export const decideRevision = async (revisionId: string, decision: "approved" | "rejected", note?: string) =>
  run((a) => lessons.decideRevision(db(), a, String(revisionId), decision, note), true);

/* Attachments */
export const addAttachment = async (lessonId: string, input: unknown) =>
  run((a) => lessons.addAttachment(db(), a, String(lessonId), input).then((r) => ({ id: r.id })));
export const removeAttachment = async (attachmentId: string) =>
  run((a) => lessons.removeAttachment(db(), a, String(attachmentId)));

/** Short-lived (10 min) URL to view or download an attachment; PDFs come watermarked with the viewer's email. */
export const getAttachmentUrl = async (attachmentId: string, mode: "view" | "download") =>
  run((a) => lessons.getAttachmentUrl(db(), a, String(attachmentId), mode === "download" ? "download" : "view"));
