import "server-only";
import { db } from "@/server/db/client";
import { getCurrentUser } from "@/server/auth/session";
import { storeUploadContent } from "@/server/modules/lessons/service/files.service";

/** Route-handler controller for `PUT /api/uploads/<id>` (the browser sends a registered file's bytes). */
export async function handleUploadPut(fileId: string, contentType: string | null, body: Uint8Array) {
  const user = await getCurrentUser();
  return storeUploadContent(db(), user, fileId, contentType, body);
}
