import { connection } from "next/server";
import { handleVideoGet } from "@/server/modules/lessons/controller/files.handlers";

/** Streams a confirmed uploaded lesson video via a short-lived signed storage URL. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("bad id", { status: 400 });
  try {
    const url = await handleVideoGet(id);
    if (!url) return new Response("not found", { status: 404 });
    return Response.redirect(url, 302);
  } catch (error) {
    if ((error as Error)?.name === "ForbiddenError") return new Response("forbidden", { status: 403 });
    console.error("[video-stream] failed", error);
    return new Response("stream failed", { status: 500 });
  }
}
