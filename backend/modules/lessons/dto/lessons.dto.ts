import { z } from "zod";
import { lessonBodySchema } from "@shared/lesson-body";
import { videoSourceSchema } from "@shared/video";

/** Lesson content, attachments, access and the player view. */

export const contentInput = z.object({
  body: lessonBodySchema.nullable(),
  video: videoSourceSchema.nullable(),
});
export type ContentInput = z.infer<typeof contentInput>;

export const attachmentInput = z.object({
  fileId: z.string().uuid(),
  titleAr: z.string().trim().min(1).max(200),
  titleEn: z.string().trim().min(1).max(200),
  downloadable: z.boolean().default(false),
});
export type AttachmentInput = z.infer<typeof attachmentInput>;

export type SaveContentResult = { mode: "saved" } | { mode: "revision"; revisionId: string };

export type AccessReason = "free_preview" | "enrolled" | "staff" | "admin";

export type PlaybackSource =
  | { kind: "embed"; provider: "youtube" | "gdrive" | "bunny"; url: string }
  | { kind: "video"; provider: "upload"; url: string }
  | { kind: "unavailable" };

export type PlayerAttachmentDto = {
  id: string;
  titleAr: string;
  titleEn: string;
  downloadable: boolean;
  mime: string;
  size: number;
};

export type OutlineLessonDto = {
  id: string;
  unitId: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  isFreePreview: boolean;
  estimatedMinutes: number;
  position: number;
  locked: boolean;
  current: boolean;
};

export type OutlineUnitDto = { id: string; titleAr: string; titleEn: string; lessons: OutlineLessonDto[] };
