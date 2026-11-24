import { z } from "zod";

/**
 * Where a lesson's video lives (FR-040, ADR-009). Stored as JSON on the lesson.
 * Only ids are stored (never full URLs), so a saved value can't point the player anywhere else.
 */
export const videoSourceSchema = z.discriminatedUnion("provider", [
  z.object({ provider: z.literal("youtube"), videoId: z.string().regex(/^[A-Za-z0-9_-]{11}$/) }),
  z.object({ provider: z.literal("gdrive"), fileId: z.string().regex(/^[A-Za-z0-9_-]{20,80}$/) }),
  z.object({ provider: z.literal("bunny"), videoId: z.string().uuid() }),
  z.object({
    provider: z.literal("upload"),
    fileId: z.string().uuid(),
    filename: z.string().max(200).optional(),
  }),
]);
export type VideoSource = z.infer<typeof videoSourceSchema>;

/** Accepts what an editor pastes (a share link or an id) and returns a clean VideoSource, or null. */
export function parseVideoInput(input: string): VideoSource | null {
  const value = input.trim();
  const yt =
    value.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/) ??
    value.match(/^([A-Za-z0-9_-]{11})$/);
  if (yt) return { provider: "youtube", videoId: yt[1] };
  const drive = value.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([A-Za-z0-9_-]{20,80})/);
  if (drive) return { provider: "gdrive", fileId: drive[1] };
  const bunny = value.match(/^(?:bunny:)?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);
  if (bunny) return { provider: "bunny", videoId: bunny[1].toLowerCase() };
  return null;
}

/** Embed URL for public providers. Bunny needs a signed URL from the server (see server/integrations/bunny.ts). */
export function publicEmbedUrl(source: VideoSource): string | null {
  switch (source.provider) {
    case "youtube":
      return `https://www.youtube-nocookie.com/embed/${source.videoId}?rel=0&modestbranding=1`;
    case "gdrive":
      return `https://drive.google.com/file/d/${source.fileId}/preview`;
    case "bunny":
    case "upload":
      return null;
  }
}
