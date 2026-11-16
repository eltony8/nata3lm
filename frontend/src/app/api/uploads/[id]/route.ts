import { connection } from "next/server";
import { handleUploadPut } from "@/server/modules/lessons/controller/files.handlers";

/** Largest file any upload purpose allows (attachments: 50 MB); each file's own limit is checked too. */
const MAX_BYTES = 50 * 1024 * 1024;

/**
 * Receives a file registered with startUpload and stores it in the bucket (no browser-to-bucket
 * request, so no bucket CORS needed). The client then calls finishUpload as before.
 */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("bad id", { status: 400 });
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BYTES) return new Response("too large", { status: 413 });
  const body = new Uint8Array(await request.arrayBuffer());
  if (body.byteLength > MAX_BYTES) return new Response("too large", { status: 413 });
  try {
    await handleUploadPut(id, request.headers.get("content-type"), body);
    return new Response(null, { status: 204 });
  } catch (error) {
    const name = (error as Error)?.name;
    if (name === "UploadRejectedError") return new Response((error as Error).message, { status: 422 });
    if (name === "ForbiddenError") return new Response("forbidden", { status: 403 });
    console.error("[upload] failed", error);
    return new Response("upload failed", { status: 500 });
  }
}
