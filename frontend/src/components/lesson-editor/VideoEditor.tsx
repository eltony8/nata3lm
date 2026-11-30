"use client";

import { useState } from "react";
import { parseVideoInput, publicEmbedUrl, type VideoSource } from "@shared/video";
import { startUpload, finishUpload } from "@/server/modules/lessons/controller/lessons.controller";

const MAX_VIDEO_BYTES = 500 * 1024 * 1024;
const ALLOWED_VIDEO_MIMES = new Set(["video/mp4", "video/webm", "video/quicktime", "video/x-matroska", "video/ogg"]);

function inferVideoMime(file: File): string | null {
  const raw = (file.type || "").split(";")[0].trim().toLowerCase();
  if (ALLOWED_VIDEO_MIMES.has(raw)) return raw;
  const ext = file.name.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "mp4":
    case "m4v":
      return "video/mp4";
    case "webm":
      return "video/webm";
    case "mov":
      return "video/quicktime";
    case "mkv":
      return "video/x-matroska";
    case "ogg":
    case "ogv":
      return "video/ogg";
    default:
      return null;
  }
}

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function uploadWithProgress(url: string, file: File, mime: string, onProgress: (pct: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url, true);
    xhr.setRequestHeader("Content-Type", mime);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`فشل رفع الملف (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("تعذر الاتصال بالسيرفر أثناء رفع الفيديو"));
    xhr.send(file);
  });
}

export function VideoEditor({
  value,
  onChange,
  disabled = false,
}: {
  value: VideoSource | null;
  onChange: (val: VideoSource | null) => void;
  disabled?: boolean;
}) {
  const [tab, setTab] = useState<"upload" | "link">("upload");
  const [inputVal, setInputVal] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [justUploaded, setJustUploaded] = useState(false);

  const handleApplyLink = () => {
    if (!inputVal.trim()) {
      onChange(null);
      setError(null);
      return;
    }
    const parsed = parseVideoInput(inputVal);
    if (!parsed) {
      setError("الرابط غير مدعوم. يرجى إدخال رابط يوتيوب أو Google Drive أو Bunny صحيح.");
      return;
    }
    onChange(parsed);
    setJustUploaded(false);
    setError(null);
    setInputVal("");
  };

  const validateAndSelectFile = (file: File) => {
    const mime = inferVideoMime(file);
    if (!mime) {
      setSelectedFile(null);
      setError("صيغة الملف غير مدعومة. الصيغ المدعومة: MP4, WebM, MOV, MKV, OGG.");
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setSelectedFile(null);
      setError("حجم الفيديو يتجاوز الحد الأقصى المسموح به (500 ميجابايت).");
      return;
    }
    setSelectedFile(file);
    setError(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    validateAndSelectFile(file);
  };

  const handleUploadVideo = async () => {
    if (!selectedFile) {
      setError("يرجى اختيار ملف فيديو من جهازك أولاً.");
      return;
    }

    const mime = inferVideoMime(selectedFile);
    if (!mime) {
      setError("صيغة الملف غير مدعومة. الصيغ المدعومة: MP4, WebM, MOV, MKV, OGG.");
      return;
    }
    setIsUploading(true);
    setProgress(0);
    setError(null);

    try {
      const startRes = await startUpload({
        purpose: "video",
        name: selectedFile.name,
        mime,
        size: selectedFile.size,
      });

      if (!startRes.ok) {
        if (startRes.error === "invalid") {
          throw new Error(
            "ملف الفيديو غير مدعوم أو يتجاوز الحد الأقصى (500 ميجابايت). الصيغ المدعومة: MP4, WebM, MOV.",
          );
        }
        throw new Error(`تعذر بدء الرفع: ${startRes.error}`);
      }

      const { fileId, uploadUrl } = startRes.data;

      await uploadWithProgress(uploadUrl, selectedFile, mime, setProgress);

      const finishRes = await finishUpload(fileId);
      if (!finishRes.ok) {
        throw new Error(`تعذر تأكيد رفع الفيديو: ${finishRes.error}`);
      }

      onChange({
        provider: "upload",
        fileId,
        filename: selectedFile.name,
      });
      setJustUploaded(true);
      setSelectedFile(null);
      setProgress(0);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "حدث خطأ أثناء رفع الفيديو");
    } finally {
      setIsUploading(false);
    }
  };

  const embedUrl = value ? publicEmbedUrl(value) : null;

  return (
    <div className="border-line bg-surface space-y-4 rounded-2xl border p-4 shadow-xs sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-ink text-sm font-bold">فيديو الدرس</h3>
          <p className="text-muted text-xs">ارفع الفيديو مباشرة من جهازك على السيرفر أو أضف رابطاً خارجياً</p>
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
        <div className="space-y-4">
          {/* Source Type Tabs */}
          <div className="border-line bg-surface-2 inline-flex rounded-xl border p-1 text-xs font-bold">
            <button
              type="button"
              disabled={disabled || isUploading}
              onClick={() => {
                setTab("upload");
                setError(null);
              }}
              className={`rounded-lg px-3.5 py-1.5 transition-colors ${
                tab === "upload" ? "bg-lime text-lime-ink shadow-2xs" : "text-muted hover:text-ink"
              }`}
            >
              رفع فيديو من الجهاز
            </button>
            <button
              type="button"
              disabled={disabled || isUploading}
              onClick={() => {
                setTab("link");
                setError(null);
              }}
              className={`rounded-lg px-3.5 py-1.5 transition-colors ${
                tab === "link" ? "bg-lime text-lime-ink shadow-2xs" : "text-muted hover:text-ink"
              }`}
            >
              رابط (YouTube / Drive)
            </button>
          </div>

          {tab === "upload" ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!disabled && !isUploading) setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (disabled || isUploading) return;
                const file = e.dataTransfer.files?.[0];
                if (file) validateAndSelectFile(file);
              }}
              className={`space-y-3 rounded-xl border border-dashed p-4 transition-colors ${
                isDragging ? "border-lime bg-lime/10" : "border-line bg-surface-2/50"
              }`}
            >
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 py-3 text-center">
                <div className="bg-lime/25 text-lime-ink flex size-11 items-center justify-center rounded-xl">
                  <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0l-4 4m4-4l4 4" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
                  </svg>
                </div>
                <div>
                  <p className="text-ink text-xs font-bold">
                    {selectedFile ? selectedFile.name : "اسحب ملف الفيديو هنا أو اضغط للاختيار من جهازك"}
                  </p>
                  <p className="text-muted mt-0.5 text-[11px]">
                    {selectedFile
                      ? `الحجم: ${formatBytes(selectedFile.size)}`
                      : "MP4, WebM, MOV, MKV, OGG — بحد أقصى 500 ميجابايت"}
                  </p>
                </div>
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/x-matroska,video/ogg,.mp4,.m4v,.webm,.mov,.mkv,.ogg,.ogv"
                  disabled={disabled || isUploading}
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              {isUploading && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-ink">جاري رفع الفيديو إلى السيرفر...</span>
                    <span className="text-primary font-mono">{progress}%</span>
                  </div>
                  <div className="bg-surface h-2 w-full overflow-hidden rounded-full">
                    <div className="bg-lime h-full transition-all duration-200" style={{ width: `${progress}%` }} />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                {selectedFile && !isUploading && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFile(null);
                      setError(null);
                    }}
                    className="border-line text-muted hover:text-ink min-h-[40px] rounded-xl border px-3 text-xs font-bold"
                  >
                    إلغاء الاختيار
                  </button>
                )}
                <button
                  type="button"
                  disabled={disabled || isUploading || !selectedFile}
                  onClick={handleUploadVideo}
                  className="bg-lime text-lime-ink min-h-[40px] rounded-xl px-5 text-xs font-extrabold shadow-2xs transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  {isUploading ? `جاري الرفع (${progress}%)...` : "رفع الفيديو إلى السيرفر"}
                </button>
              </div>
            </div>
          ) : (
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
                onClick={handleApplyLink}
                className="bg-primary text-primary-ink min-h-[40px] rounded-xl px-5 text-xs font-bold shadow-2xs hover:opacity-90 disabled:opacity-50"
              >
                تطبيق
              </button>
            </div>
          )}

          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
        </div>
      ) : (
        <div className="space-y-3">
          {justUploaded && (
            <div className="bg-signal-soft text-signal-ink rounded-xl px-3 py-2 text-xs font-bold">
              ✅ تم رفع الفيديو إلى السيرفر بنجاح! اضغط «حفظ المحتوى» لحفظه في الدرس.
            </div>
          )}
          <div className="text-ink flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="bg-lime text-lime-ink rounded-full px-2.5 py-0.5 text-[11px] font-extrabold">
              {value.provider === "upload" ? "SERVER UPLOAD" : value.provider.toUpperCase()}
            </span>
            <span className="text-muted font-mono text-[11px]">
              {value.provider === "youtube"
                ? value.videoId
                : value.provider === "gdrive"
                  ? value.fileId
                  : value.provider === "upload"
                    ? value.filename || value.fileId
                    : value.videoId}
            </span>
          </div>

          {value.provider === "upload" ? (
            <div className="border-line aspect-video max-w-md overflow-hidden rounded-xl border bg-black">
              <video
                src={`/api/videos/${value.fileId}`}
                controls
                controlsList="nodownload"
                playsInline
                preload="metadata"
                className="size-full bg-black object-contain"
              />
            </div>
          ) : (
            embedUrl && (
              <div className="border-line aspect-video max-w-md overflow-hidden rounded-xl border bg-black">
                <iframe
                  src={embedUrl}
                  title="معاينة الفيديو"
                  allow="encrypted-media; fullscreen; picture-in-picture"
                  className="size-full border-none"
                />
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}
