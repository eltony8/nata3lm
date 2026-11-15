"use client";

import { useState } from "react";
import { parseVideoInput, publicEmbedUrl, type VideoSource } from "@shared/video";

export function VideoEditor({
  value,
  onChange,
  disabled = false,
}: {
  value: VideoSource | null;
  onChange: (val: VideoSource | null) => void;
  disabled?: boolean;
}) {
  const [inputVal, setInputVal] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleApply = () => {
    if (!inputVal.trim()) {
      onChange(null);
      setError(null);
      return;
    }
    const parsed = parseVideoInput(inputVal);
    if (!parsed) {
      setError("الرابط غير مدعوم. يرجى إدخال رابط يوتيوب أو Google Drive صحيح.");
      return;
    }
    onChange(parsed);
    setError(null);
    setInputVal("");
  };

  const embedUrl = value ? publicEmbedUrl(value) : null;

  return (
    <div className="border-line bg-surface space-y-4 rounded-2xl border p-4 shadow-xs sm:p-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-display text-ink text-sm font-bold">فيديو الدرس</h3>
          <p className="text-muted text-xs">رابط من YouTube أو Google Drive</p>
        </div>
        {value && !disabled && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="rounded-lg px-2.5 py-1 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
          >
            إزالة الفيديو
          </button>
        )}
      </div>

      {!value ? (
        <div className="space-y-2">
          <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              disabled={disabled}
              value={inputVal}
              onChange={(e) => {
                setInputVal(e.target.value);
                if (error) setError(null);
              }}
              placeholder="ضع رابط الفيديو هنا (مثال: https://www.youtube.com/watch?v=...)"
              dir="ltr"
              className="border-line bg-surface-2 text-ink placeholder:text-muted focus:border-primary min-h-[40px] flex-1 rounded-xl border px-3 text-xs focus:outline-hidden"
            />
            <button
              type="button"
              disabled={disabled || !inputVal.trim()}
              onClick={handleApply}
              className="bg-primary text-primary-ink min-h-[40px] rounded-xl px-5 text-xs font-bold shadow-2xs hover:opacity-90 disabled:opacity-50"
            >
              تطبيق
            </button>
          </div>
          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="text-ink flex items-center gap-2 text-xs font-semibold">
            <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-[11px] font-bold text-purple-900 dark:bg-purple-950/60 dark:text-purple-300">
              {value.provider.toUpperCase()}
            </span>
            <span className="text-muted font-mono text-[11px]">
              {value.provider === "youtube"
                ? value.videoId
                : value.provider === "gdrive"
                  ? value.fileId
                  : value.videoId}
            </span>
          </div>

          {embedUrl && (
            <div className="border-line aspect-video max-w-md overflow-hidden rounded-xl border bg-black">
              <iframe
                src={embedUrl}
                title="معاينة الفيديو"
                allow="encrypted-media; fullscreen; picture-in-picture"
                className="size-full border-none"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
