import { z } from "zod";
import { filePurposes } from "@/server/db/schema";

/** File uploads: the request to register an upload, and what the browser gets back. */

export type FilePurpose = (typeof filePurposes)[number];

export const uploadInput = z.object({
  purpose: z.enum(filePurposes),
  name: z.string().trim().min(1).max(200),
  mime: z.string().min(3).max(120),
  size: z.coerce.number().int().positive(),
});
export type UploadInput = z.infer<typeof uploadInput>;

export type UploadTicketDto = { fileId: string; uploadUrl: string; expiresIn: number };
