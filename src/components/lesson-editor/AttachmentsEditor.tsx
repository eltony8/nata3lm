"use client";

import { useState } from "react";
import {
  startUpload,
  finishUpload,
  addAttachment,
  removeAttachment,
} from "@/server/modules/lessons/controller/lessons.controller";

export type AttachmentItem = {
  id: string;
  lessonId: string;
  fileId: string;
  titleAr: string;
  titleEn: string;
  downloadable: boolean;
  position: number;
  file?: { name: string; mime: string; size: number };
};

export function AttachmentsEditor({
  lessonId,
  initialAttachments,
  disabled = false,
}: {
  lessonId: string;
  initialAttachments: AttachmentItem[];
  disabled?: boolean;
}) {
  const [attachments, setAttachments] = useState<AttachmentItem[]>(initialAttachments);
  const [isUploading, setIsUploading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [titleAr, setTitleAr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [downloadable, setDownloadable] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      setFile(selected);
      if (!titleAr) setTitleAr(selected.name.replace(/\.[^/.]+$/, ""));
      if (!titleEn) setTitleEn(selected.name.replace(/\.[^/.]+$/, ""));
    }
  };

  const handleUpload = async () => {
    if (!file || !titleAr.trim() || !titleEn.trim()) {
      setError("يرجى اختيار ملف وإدخال العنوان بالعربية والإنجليزية.");
      return;
    }
    setIsUploading(true);
    setError(null);

    try {
      // Step 1: start upload
      const startRes = await startUpload({
        purpose: "attachment",
        name: file.name,
        mime: file.type || "application/pdf",
        size: file.size,
      });

      if (!startRes.ok) {
        throw new Error(`Upload registration failed: ${startRes.error}`);
      }

      const { fileId, uploadUrl } = startRes.data;

      // Step 2: direct PUT to storage
      const putRes = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type || "application/pdf" },
        body: file,
      });

      if (!putRes.ok) {
        throw new Error(`Direct storage upload failed with status ${putRes.status}`);
      }

      // Step 3: finish upload
      const finishRes = await finishUpload(fileId);
      if (!finishRes.ok) {
        throw new Error(`Upload confirmation failed: ${finishRes.error}`);
      }

      // Step 4: add attachment record
      const addRes = await addAttachment(lessonId, {
        fileId,
        titleAr: titleAr.trim(),
        titleEn: titleEn.trim(),
        downloadable,
      });

      if (!addRes.ok) {
        throw new Error(`Adding attachment failed: ${addRes.error}`);
      }

      setAttachments((prev) => [
        ...prev,
        {
          id: addRes.data.id,
          lessonId,
          fileId,
          titleAr: titleAr.trim(),
          titleEn: titleEn.trim(),
          downloadable,
          position: prev.length,
          file: { name: file.name, mime: file.type, size: file.size },
        },
      ]);

      // Reset form
      setFile(null);
      setTitleAr("");
      setTitleEn("");
      setDownloadable(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "حدث خطأ أثناء رفع الملف");
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemove = async (attachmentId: string) => {
    try {
      const res = await removeAttachment(attachmentId);
      if (res.ok) {
        setAttachments((prev) => prev.filter((a) => a.id !== attachmentId));
      } else {
        setError(`فشل حذف المرفق: ${res.error}`);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "فشل حذف المرفق");
    }
  };

  return (
    <div className="border-line bg-surface space-y-4 rounded-2xl border p-4 shadow-xs sm:p-5">
      <div>
        <h3 className="font-display text-ink text-sm font-bold">الملفات والمرفقات</h3>
        <p className="text-muted text-xs">ملفات PDF ومستندات وصور مرفقة بالدرس</p>
      </div>

      {/* Attachments List */}
      <div className="space-y-2">
        {attachments.length === 0 ? (
          <p className="text-muted py-2 text-xs">لا توجد ملفات مرفقة بهذا الدرس حالياً.</p>
        ) : (
          attachments.map((att) => (
            <div
              key={att.id}
              className="border-line bg-surface-2 flex items-center justify-between gap-3 rounded-xl border p-3 text-xs"
            >
              <div className="flex items-center gap-2.5 truncate">
                <span className="text-base">📎</span>
                <div className="truncate">
                  <p className="text-ink truncate font-bold">{att.titleAr}</p>
                  <p className="text-muted truncate text-[11px]">{att.titleEn}</p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {att.downloadable ? (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                    تحميل
                  </span>
                ) : (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                    معاينة فقط
                  </span>
                )}

                {!disabled && (
                  <button
                    type="button"
                    onClick={() => handleRemove(att.id)}
                    className="rounded px-2 py-1 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  >
                    حذف
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Upload Form */}
      {!disabled && (
        <div className="border-line space-y-3 border-t pt-4">
          <span className="text-ink block text-xs font-bold">+ إضافة ملف مرفق جديد</span>

          <input
            type="file"
            onChange={handleFileChange}
            className="text-muted file:border-line file:bg-surface file:text-ink hover:file:bg-surface-2 block w-full text-xs file:me-3 file:rounded-lg file:border file:px-3 file:py-1.5 file:font-bold"
          />

          {file && (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="text-muted mb-1 block text-[11px] font-bold">العنوان بالعربية</label>
                  <input
                    type="text"
                    value={titleAr}
                    onChange={(e) => setTitleAr(e.target.value)}
                    placeholder="مثال: شرائح المحاضرة الأولى"
                    className="border-line bg-surface-2 text-ink min-h-[36px] w-full rounded-lg border px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="text-muted mb-1 block text-[11px] font-bold">العنوان بالإنجليزية</label>
                  <input
                    type="text"
                    value={titleEn}
                    onChange={(e) => setTitleEn(e.target.value)}
                    placeholder="e.g. Lecture 1 Slides"
                    dir="ltr"
                    className="border-line bg-surface-2 text-ink min-h-[36px] w-full rounded-lg border px-3 text-xs"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={downloadable}
                  onChange={(e) => setDownloadable(e.target.checked)}
                  className="text-primary size-4 rounded"
                />
                <span className="text-ink font-semibold">السماح للطلاب بتحميل هذا الملف (Downloadable)</span>
              </label>

              <button
                type="button"
                disabled={isUploading || !titleAr.trim() || !titleEn.trim()}
                onClick={handleUpload}
                className="bg-primary text-primary-ink min-h-[38px] rounded-xl px-5 text-xs font-bold shadow-2xs hover:opacity-90 disabled:opacity-50"
              >
                {isUploading ? "جاري الرفع..." : "رفع وإضافة المرفق"}
              </button>
            </div>
          )}

          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
        </div>
      )}
    </div>
  );
}
