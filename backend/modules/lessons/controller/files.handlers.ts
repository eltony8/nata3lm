import "server-only";
import { db } from "@/server/db/client";
import { getCurrentUser } from "@/server/auth/session";
import { signVideoStreamUrl, storeUploadContent } from "@/server/modules/lessons/service/files.service";

/** Route-handler controller for `PUT /api/uploads/<id>` (the browser sends a registered file's bytes). */
export async function handleUploadPut(fileId: string, contentType: string | null, body: Uint8Array) {
  const user = await getCurrentUser();
  return storeUploadContent(db(), user, fileId, contentType, body);
}

/** Route-handler controller for `GET /api/videos/<id>` (redirects to a short-lived signed stream URL). */
export async function handleVideoGet(fileId: string) {
  const user = await getCurrentUser();
  return signVideoStreamUrl(db(), user, fileId);
}
