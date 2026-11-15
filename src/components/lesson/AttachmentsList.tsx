"use client";

import { useState } from "react";
import { getAttachmentUrl } from "@/server/modules/lessons/controller/lessons.controller";

export type AttachmentItem = {
  id: string;
  titleAr: string;
  titleEn: string;
  downloadable: boolean;
  mime: string;
  size: number;
};

export function AttachmentsList({ attachments, locale }: { attachments: AttachmentItem[]; locale: string }) {
  const [loadingId, setLoadingId] = useState<string | null>(null);

  if (attachments.length === 0) return null;

  const handleAction = async (attachmentId: string, mode: "view" | "download") => {
    setLoadingId(`${attachmentId}-${mode}`);
    try {
      const res = await getAttachmentUrl(attachmentId, mode);
      if (res.ok && res.data) {
        window.open(res.data, "_blank", "noopener,noreferrer");
      } else {
        alert(locale === "ar" ? "تعذر فتح الملف" : "Failed to open attachment");
      }
    } catch (err) {
      console.error("Failed to get attachment URL", err);
    } finally {
      setLoadingId(null);
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="border-line bg-surface-2/60 my-6 rounded-2xl border p-5 shadow-xs">
      <h3 className="font-display text-ink mb-3 flex items-center gap-2 text-sm font-bold">
        <span>📎</span>
        <span>{locale === "ar" ? "الملفات والمرفقات" : "Lesson Attachments"}</span>
      </h3>

      <div className="space-y-2">
        {attachments.map((att) => {
          const title = locale === "ar" ? att.titleAr : att.titleEn;
          const isViewLoading = loadingId === `${att.id}-view`;
          const isDownLoading = loadingId === `${att.id}-download`;

          return (
            <div
              key={att.id}
              className="border-line bg-surface flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 text-xs"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="text-base">📄</span>
                <div className="truncate">
                  <span className="text-ink block truncate font-bold">{title}</span>
                  <span className="text-muted block text-[11px]">{formatSize(att.size)}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleAction(att.id, "view")}
                  disabled={Boolean(loadingId)}
                  className="border-line hover:border-primary text-ink hover:text-primary rounded-[var(--radius-control)] border px-3 py-1.5 font-bold transition-colors disabled:opacity-50"
                >
                  {isViewLoading ? "..." : locale === "ar" ? "عرض" : "View"}
                </button>

                {att.downloadable && (
                  <button
                    type="button"
                    onClick={() => handleAction(att.id, "download")}
                    disabled={Boolean(loadingId)}
                    className="bg-primary text-primary-ink rounded-[var(--radius-control)] px-3 py-1.5 font-bold transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    {isDownLoading ? "..." : locale === "ar" ? "تحميل" : "Download"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
