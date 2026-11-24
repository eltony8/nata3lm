"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { decideRevision } from "@/server/modules/lessons/controller/lessons.controller";
import { BlockRenderer } from "@/components/lesson/BlockRenderer";
import type { LessonBody } from "@shared/lesson-body";
import { publicEmbedUrl, type VideoSource } from "@shared/video";

export type PendingRevisionView = {
  id: string;
  lessonId: string;
  lessonTitleAr: string;
  lessonTitleEn: string;
  courseId: string;
  courseTitleAr: string;
  authorId: string;
  note: string | null;
  createdAt: string | Date;
  // Full details fetched from lesson editor
  proposedBody: LessonBody | null;
  proposedVideo: VideoSource | null;
  currentBody: LessonBody | null;
  currentVideo: VideoSource | null;
};

export function RevisionsManager({
  revisions: initialRevisions,
  locale,
  dict: _dict,
}: {
  revisions: PendingRevisionView[];
  locale: string;
  dict?: unknown;
}) {
  const router = useRouter();
  const [revisions, setRevisions] = useState<PendingRevisionView[]>(initialRevisions);
  const [selectedId, setSelectedId] = useState<string | null>(initialRevisions[0]?.id || null);
  const [adminNote, setAdminNote] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; error?: boolean } | null>(null);

  const selectedRev = revisions.find((r) => r.id === selectedId);

  const handleDecision = async (decision: "approved" | "rejected") => {
    if (!selectedRev) return;
    if (decision === "rejected" && !adminNote.trim()) {
      setStatusMsg({ text: "ملاحظة سبب الرفض مطلوبة عند رفض التعديل.", error: true });
      return;
    }

    setIsProcessing(true);
    setStatusMsg(null);
    try {
      const res = await decideRevision(selectedRev.id, decision, adminNote.trim() || undefined);
      if (!res.ok) {
        setStatusMsg({ text: `فشل تسجيل القرار: ${res.error}`, error: true });
        return;
      }

      setStatusMsg({
        text:
          decision === "approved"
            ? "تم قبول واعتماد التعديل بنجاح! تم تحديث محتوى الدرس."
            : "تم رفض التعديل وإرسال الملاحظة للمدرس.",
      });

      const next = revisions.filter((r) => r.id !== selectedRev.id);
      setRevisions(next);
      setSelectedId(next[0]?.id || null);
      setAdminNote("");
      router.refresh();
    } catch (err: unknown) {
      setStatusMsg({ text: err instanceof Error ? err.message : "حدث خطأ غير متوقع", error: true });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-ink text-2xl font-bold">مراجعة تعديلات الدروس المنشورة</h1>
        <p className="text-muted mt-1 text-xs">
          قائمة التعديلات المقترحة من المدرسين على المقررات المنشورة المتاحة للطلاب
        </p>
      </div>

      {statusMsg && (
        <div
          className={`rounded-xl border p-3.5 text-xs font-semibold ${
            statusMsg.error
              ? "border-rose-300 bg-rose-50 text-rose-800 dark:bg-rose-950/30 dark:text-rose-200"
              : "border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200"
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {revisions.length === 0 ? (
        <div className="border-line bg-surface rounded-2xl border p-12 text-center shadow-xs">
          <span className="mb-2 block text-4xl">🎉</span>
          <p className="text-ink text-sm font-bold">لا توجد طلبات تعديل قيد المراجعة حالياً</p>
          <p className="text-muted mt-1 text-xs">كافة المقررات المنشورة متطابقة مع أحدث التعديلات المعتمدة.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
          {/* Revisions List Column */}
          <div className="space-y-3 lg:col-span-1">
            <span className="text-muted block text-xs font-bold">الطلبات المعلقة ({revisions.length}):</span>
            <div className="space-y-2">
              {revisions.map((rev) => {
                const isSelected = rev.id === selectedId;
                return (
                  <div
                    key={rev.id}
                    onClick={() => {
                      setSelectedId(rev.id);
                      setStatusMsg(null);
                    }}
                    className={`border-line bg-surface cursor-pointer rounded-xl border p-4 shadow-xs transition-all ${
                      isSelected ? "border-primary bg-primary-soft/30 ring-primary/30 ring-1" : "hover:bg-surface-2"
                    }`}
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="text-primary truncate text-xs font-bold">{rev.courseTitleAr}</span>
                      <span className="text-muted shrink-0 text-[10px]">
                        {new Date(rev.createdAt).toLocaleDateString("ar-SA-u-ca-gregory-nu-latn")}
                      </span>
                    </div>
                    <h3 className="text-ink truncate text-sm font-bold">{rev.lessonTitleAr}</h3>
                    {rev.note && (
                      <p className="text-muted bg-surface-2 border-line mt-2 line-clamp-2 rounded-lg border p-2 text-xs">
                        &ldquo;{rev.note}&rdquo;
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Details & Live Preview Column */}
          {selectedRev && (
            <div className="border-line bg-surface space-y-6 rounded-2xl border p-5 shadow-xs sm:p-6 lg:col-span-2">
              <div className="border-line flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="text-muted block text-xs font-bold uppercase">{selectedRev.courseTitleAr}</span>
                  <h2 className="font-display text-ink text-lg font-black">{selectedRev.lessonTitleAr}</h2>
                </div>
                <div className="text-muted text-xs">
                  مقدم الطلب: <span className="text-ink font-mono font-bold">{selectedRev.authorId}</span>
                </div>
              </div>

              {/* Diff Summary */}
              <div className="bg-surface-2 border-line space-y-2 rounded-xl border p-4">
                <h4 className="font-display text-ink text-xs font-bold">ملخص التغييرات المقترحة (Diff Summary):</h4>
                <div className="grid grid-cols-1 gap-3 pt-1 text-xs sm:grid-cols-2">
                  <div>
                    <span className="text-muted block text-[11px]">عدد البلوكات:</span>
                    <span className="text-ink font-bold">
                      {selectedRev.proposedBody?.blocks.length ?? 0} بلوك مقترح{" "}
                      <span className="text-muted font-normal">
                        (الحالي: {selectedRev.currentBody?.blocks.length ?? 0})
                      </span>
                    </span>
                  </div>
                  <div>
                    <span className="text-muted block text-[11px]">مصدر الفيديو:</span>
                    <span className="text-ink font-bold">
                      {selectedRev.proposedVideo
                        ? `${selectedRev.proposedVideo.provider.toUpperCase()}`
                        : "لا يوجد فيديو مقترح"}{" "}
                      <span className="text-muted font-normal">
                        (الحالي:{" "}
                        {selectedRev.currentVideo ? selectedRev.currentVideo.provider.toUpperCase() : "لا يوجد"})
                      </span>
                    </span>
                  </div>
                </div>
                {selectedRev.note && (
                  <div className="border-line border-t pt-2">
                    <span className="text-muted block text-[11px]">ملاحظة المدرس:</span>
                    <p className="text-ink mt-0.5 text-xs font-medium">{selectedRev.note}</p>
                  </div>
                )}
              </div>

              {/* Proposed Content Live Preview */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-ink text-sm font-bold">معاينة المحتوى المقترح:</h3>
                  <span className="bg-primary-soft text-primary rounded-full px-2.5 py-0.5 text-[10px] font-bold">
                    معاينة حية
                  </span>
                </div>

                {selectedRev.proposedVideo && selectedRev.proposedVideo.provider === "upload" && (
                  <div className="border-line aspect-video max-w-lg overflow-hidden rounded-xl border bg-black">
                    <video
                      src={`/api/videos/${selectedRev.proposedVideo.fileId}`}
                      controls
                      controlsList="nodownload"
                      playsInline
                      preload="metadata"
                      className="size-full bg-black object-contain"
                    />
                  </div>
                )}
                {selectedRev.proposedVideo && publicEmbedUrl(selectedRev.proposedVideo) && (
                  <div className="border-line aspect-video max-w-lg overflow-hidden rounded-xl border bg-black">
                    <iframe
                      src={publicEmbedUrl(selectedRev.proposedVideo)!}
                      title="فيديو المقترح"
                      className="size-full border-none"
                    />
                  </div>
                )}

                <div className="border-line bg-surface-2/40 rounded-xl border p-4">
                  <BlockRenderer
                    blocks={selectedRev.proposedBody?.blocks || []}
                    images={{}}
                    canInteract={false}
                    locale={locale}
                    signInHref={`/${locale}/auth/sign-in`}
                  />
                </div>
              </div>

              {/* Decision Section */}
              <div className="border-line space-y-4 border-t pt-5">
                <div>
                  <label className="text-ink mb-1.5 block text-xs font-bold">
                    ملاحظات المشرف (مطلوبة في حالة الرفض، واختيارية عند القبول):
                  </label>
                  <textarea
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="اكتب التوجيهات أو سبب الرفض للمدرس هنا..."
                    rows={2}
                    className="border-line bg-surface-2 text-ink focus:border-primary w-full rounded-xl border p-3 text-xs focus:outline-hidden"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => handleDecision("approved")}
                    className="min-h-[42px] rounded-xl bg-emerald-600 px-6 text-xs font-bold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {isProcessing ? "جاري الاعتماد..." : "قبول واعتماد التعديل"}
                  </button>
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => handleDecision("rejected")}
                    className="min-h-[42px] rounded-xl bg-rose-600 px-6 text-xs font-bold text-white shadow-xs transition-colors hover:bg-rose-700 disabled:opacity-50"
                  >
                    {isProcessing ? "جاري الرفض..." : "رفض التعديل مع الملاحظة"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
