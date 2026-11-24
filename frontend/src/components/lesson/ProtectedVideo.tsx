"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Lesson video with anti-piracy measures (owner request 2026-11-15):
 * - a moving watermark (student email + id) over the video, so a screen recording points to
 *   the account that leaked it; it jumps to a new spot every few seconds;
 * - fullscreen is applied to OUR container (the iframe's own fullscreen is disabled), so the
 *   watermark stays on top in fullscreen too;
 * - no right-click menu and no picture-in-picture on the container.
 * Bunny links are signed server-side and expire in 10 minutes; the dashboard should also restrict
 * playback to our domain and enable MediaCage DRM (docs/DEPLOY.md).
 */
export function ProtectedVideo({
  url,
  kind = "embed",
  title,
  watermark,
  opacity = 22,
  locale,
  initialPositionSec = 0,
}: {
  url: string;
  kind?: "embed" | "video";
  title: string;
  watermark: string | null;
  opacity?: number;
  locale: string;
  initialPositionSec?: number;
}) {
  const ar = locale === "ar";
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ top: 12, left: 10 });
  const [full, setFull] = useState(false);
  const [resumeOffset, setResumeOffset] = useState<number | null>(null);
  const [resumePrompt, setResumePrompt] = useState(Boolean(initialPositionSec && initialPositionSec > 10));

  const currentUrl =
    resumeOffset !== null ? `${url}${url.includes("?") ? "&" : "?"}t=${resumeOffset}#t=${resumeOffset}` : url;

  useEffect(() => {
    if (!watermark) return;
    const move = () => setPos({ top: 8 + Math.random() * 74, left: 4 + Math.random() * 62 });
    const id = setInterval(move, 6000);
    return () => clearInterval(id);
  }, [watermark]);

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === box.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const handleResume = () => {
    if (!initialPositionSec) return;
    setResumeOffset(Math.floor(initialPositionSec));
    setResumePrompt(false);
  };

  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await box.current?.requestFullscreen();
    } catch {
      /* fullscreen not allowed (e.g. iOS Safari on an element): ignore */
    }
  };

  return (
    <div
      ref={box}
      onContextMenu={(e) => e.preventDefault()}
      className={`border-line relative my-2 overflow-hidden bg-black shadow-sm select-none ${full ? "h-full w-full" : "aspect-video rounded-2xl border"}`}
    >
      {kind === "video" ? (
        <video
          src={currentUrl}
          controls
          controlsList="nodownload"
          disablePictureInPicture
          playsInline
          preload="metadata"
          className="size-full bg-black object-contain"
        />
      ) : (
        <iframe
          src={currentUrl}
          title={title}
          // No "fullscreen" / "picture-in-picture": the container handles fullscreen so the watermark stays visible.
          allow="encrypted-media; autoplay"
          referrerPolicy="strict-origin-when-cross-origin"
          loading="lazy"
          className="size-full border-none"
        />
      )}
      {resumePrompt && initialPositionSec > 0 && (
        <div
          role="status"
          className="absolute start-3 top-3 z-30 flex items-center gap-2 rounded-lg border border-white/10 bg-black/80 px-3 py-1.5 text-xs text-white shadow-lg backdrop-blur-xs"
        >
          <span>
            {ar
              ? `توقفت عند الدقيقة ${Math.floor(initialPositionSec / 60)}:${(initialPositionSec % 60 < 10 ? "0" : "") + Math.floor(initialPositionSec % 60)}`
              : `Left off at ${Math.floor(initialPositionSec / 60)}:${(initialPositionSec % 60 < 10 ? "0" : "") + Math.floor(initialPositionSec % 60)}`}
          </span>
          <button
            type="button"
            onClick={handleResume}
            className="bg-primary hover:bg-primary-hover rounded px-2 py-0.5 font-bold text-white transition-colors"
          >
            {ar ? "استئناف" : "Resume"}
          </button>
          <button
            type="button"
            onClick={() => setResumePrompt(false)}
            aria-label={ar ? "إغلاق التنبيه" : "Dismiss"}
            className="px-1 text-white/60 hover:text-white"
          >
            ✕
          </button>
        </div>
      )}
      {watermark && (
        <span
          aria-hidden="true"
          data-testid="video-watermark"
          className="pointer-events-none absolute z-10 rounded px-2 py-1 font-mono text-[11px] whitespace-nowrap text-white transition-[top,left] duration-1000 sm:text-xs"
          style={{
            top: `${pos.top}%`,
            left: `${pos.left}%`,
            opacity: opacity / 100,
            textShadow: "0 0 3px rgb(0 0 0 / 0.9)",
          }}
          dir="ltr"
        >
          {watermark}
        </span>
      )}
      <button
        type="button"
        onClick={toggleFull}
        aria-label={full ? (ar ? "اخرج من ملء الشاشة" : "Exit fullscreen") : ar ? "ملء الشاشة" : "Fullscreen"}
        className="absolute end-2 bottom-12 z-20 flex size-9 items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/75"
      >
        <svg
          className="size-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          {full ? (
            <path strokeLinecap="round" d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
          ) : (
            <path strokeLinecap="round" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
          )}
        </svg>
      </button>
    </div>
  );
}
