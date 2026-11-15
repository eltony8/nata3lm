import "server-only";
import { createHash } from "node:crypto";

/**
 * Bunny Stream token-authenticated embed URLs (ADR-009). The token is
 * SHA256_HEX(tokenSecurityKey + videoId + expires) as documented by Bunny for embed token auth.
 * Verify against Bunny's dashboard docs when the library is created (OQ-2).
 */
export const BUNNY_URL_TTL_SECONDS = 600;

export function bunnyEnabled() {
  return Boolean(process.env.BUNNY_LIBRARY_ID && process.env.BUNNY_TOKEN_KEY);
}

export function bunnyToken(tokenKey: string, videoId: string, expires: number) {
  return createHash("sha256").update(`${tokenKey}${videoId}${expires}`).digest("hex");
}

export function signedBunnyEmbedUrl(videoId: string, now = Date.now()): string | null {
  const libraryId = process.env.BUNNY_LIBRARY_ID;
  const key = process.env.BUNNY_TOKEN_KEY;
  if (!libraryId || !key) return null;
  const expires = Math.floor(now / 1000) + BUNNY_URL_TTL_SECONDS;
  const token = bunnyToken(key, videoId, expires);
  return `https://iframe.mediadelivery.net/embed/${encodeURIComponent(libraryId)}/${encodeURIComponent(videoId)}?token=${token}&expires=${expires}`;
}
