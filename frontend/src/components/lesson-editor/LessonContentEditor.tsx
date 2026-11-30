"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { lessonBodySchema, type Block, type LessonBody } from "@shared/lesson-body";
import { publicEmbedUrl, type VideoSource } from "@shared/video";
import { saveLessonContent } from "@/server/modules/lessons/controller/lessons.controller";
import { BlockRenderer } from "@/components/lesson/BlockRenderer";
import { VideoEditor } from "./VideoEditor";
import { AttachmentsEditor, type AttachmentItem } from "./AttachmentsEditor";
import { BlockForm } from "./BlockForm";

export type LessonRevisionItem = {
  id: string;
  lessonId: string;
  authorId: string;
  status: string;
  note: string | null;
  adminNote: string | null;
  createdAt: Date | string;
};

export function LessonContentEditor({
  course,
  lesson,
  attachments,
  revisions,
  mode,
  locale,
}: {
  course: { id: string; slug: string; status: string; titleAr: string };
  lesson: { id: string; slug: string; titleAr: string; titleEn: string; body: unknown; video: unknown };
  attachments: AttachmentItem[];
  revisions: LessonRevisionItem[];
  mode: "direct" | "revision" | "read_only";
  locale: string;
}) {
  const router = useRouter();

  const initialBody = lesson.body as LessonBody | null;
  const initialVideo = lesson.video as VideoSource | null;

  const [blocks, setBlocks] = useState<Block[]>(initialBody?.blocks || []);
  const [video, setVideo] = useState<VideoSource | null>(initialVideo);
  const [activeIdx, setActiveIdx] = useState<number | null>(blocks.length > 0 ? 0 : null);
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [revisionNote, setRevisionNote] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<"editor" | "preview">("editor");

  // Unsaved changes guard
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const markDirty = () => {
    setIsDirty(true);
    setSaveSuccessMsg(null);
  };

  /* ──────── Block Adders ──────── */
  const addBlock = (newBlock: Block) => {
    const next = [...blocks, newBlock];
    setBlocks(next);
    setActiveIdx(next.length - 1);
    markDirty();
  };

  const updateBlock = (idx: number, updated: Block) => {
    const next = [...blocks];
    next[idx] = updated;
    setBlocks(next);
    markDirty();
  };

  const removeBlock = (idx: number) => {
    const next = blocks.filter((_, i) => i !== idx);
    setBlocks(next);
    if (activeIdx === idx) {
      setActiveIdx(next.length > 0 ? Math.max(0, idx - 1) : null);
    } else if (activeIdx !== null && activeIdx > idx) {
      setActiveIdx(activeIdx - 1);
    }
    markDirty();
  };

  const moveBlock = (idx: number, dir: "up" | "down") => {
    const targetIdx = dir === "up" ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= blocks.length) return;
    const next = [...blocks];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    setBlocks(next);
    setActiveIdx(targetIdx);
    markDirty();
  };

  /* ──────── Save Action ──────── */
  const handleSave = async () => {
    setValidationError(null);
    setSaveSuccessMsg(null);

    const bodyPayload = {
      version: 1 as const,
      blocks,
    };

    // Client-side validation using lessonBodySchema
    const parseResult = lessonBodySchema.safeParse(bodyPayload);
    if (!parseResult.success) {
      const issue = parseResult.error.issues[0];
      const message = issue
        ? `خطأ في التحقق (${issue.path.join(".")}): ${issue.message}`
        : "بيانات محتوى الدرس غير مطابقة للمواصفات المطلوبة.";
      setValidationError(message);
      return;
    }

    if (mode === "revision" && !revisionNote.trim()) {
      setValidationError("يرجى كتابة ملاحظة توضح التعديلات للمشرف.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await saveLessonContent(
        lesson.id,
        { body: bodyPayload, video },
        mode === "revision" ? revisionNote.trim() : undefined,
      );

      if (!res.ok) {
        setValidationError(`فشل الحفظ: ${res.error}`);
        return;
      }

      setIsDirty(false);
      if (res.data.mode === "revision") {
        setSaveSuccessMsg(`تم إرسال التعديل بنجاح للمراجعة والاعتماد (رقم المراجعة: ${res.data.revisionId})`);
        setRevisionNote("");
      } else {
        setSaveSuccessMsg("تم حفظ محتوى الدرس بنجاح!");
      }
      router.refresh();
    } catch (err: unknown) {
      setValidationError(err instanceof Error ? err.message : "حدث خطأ غير متوقع أثناء الحفظ");
    } finally {
      setIsSaving(false);
    }
  };

  const courseHref = `/${locale}/teach/courses/${course.id}?tab=structure`;

  return (
    <div className="space-y-6">
      {/* Top Header Bar */}
      <div className="border-line bg-surface flex flex-col gap-4 rounded-2xl border p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex flex-col gap-1">
          <div className="text-muted flex items-center gap-2 text-xs">
            <Link href={courseHref} className="hover:text-ink font-semibold no-underline">
              ← العودة لهيكل المقرر ({course.titleAr})
            </Link>
          </div>
          <h1 className="font-display text-ink text-xl font-black sm:text-2xl">
            محرر الدرس: {locale === "ar" ? lesson.titleAr : lesson.titleEn}
          </h1>
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                mode === "direct"
                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : mode === "revision"
                    ? "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                    : "bg-surface-2 text-muted"
              }`}
            >
              {mode === "direct" ? "تحرير مباشر" : mode === "revision" ? "يتطلب مراجعة واعتماد" : "للقراءة فقط"}
            </span>
            {isDirty && <span className="font-bold text-amber-600">● توجد تعديلات غير محفوظة</span>}
          </div>
        </div>

        {/* Save / Submit controls */}
        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
          {mode === "revision" && (
            <input
              type="text"
              value={revisionNote}
              onChange={(e) => setRevisionNote(e.target.value)}
              placeholder="ملاحظات المراجعة للمشرف..."
              className="border-line bg-surface-2 text-ink h-10 w-full rounded-xl border px-3 text-xs sm:w-64"
            />
          )}

          <button
            type="button"
            disabled={mode === "read_only" || isSaving}
            onClick={handleSave}
            className="bg-primary text-primary-ink min-h-[42px] rounded-xl px-6 text-xs font-black shadow-xs transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            {isSaving ? "جاري الحفظ..." : mode === "revision" ? "ابعت التعديل للمراجعة" : "حفظ المحتوى"}
          </button>
        </div>
      </div>

      {/* Alert Messages */}
      {validationError && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800 dark:bg-rose-950/30 dark:text-rose-200">
          ⚠️ {validationError}
        </div>
      )}
      {saveSuccessMsg && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200">
          ✅ {saveSuccessMsg}
        </div>
      )}

      {/* Revisions History Banner */}
      {revisions.length > 0 && (
        <div className="border-line bg-surface rounded-2xl border p-4 shadow-xs">
          <h3 className="font-display text-ink mb-2 text-xs font-bold">سجل المراجعات ({revisions.length})</h3>
          <div className="space-y-2">
            {revisions.map((rev) => (
              <div
                key={rev.id}
                className="border-line bg-surface-2 flex items-center justify-between gap-3 rounded-xl border p-2.5 text-xs"
              >
                <div>
                  <span
                    className={`me-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      rev.status === "approved"
                        ? "bg-emerald-100 text-emerald-800"
                        : rev.status === "rejected"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {rev.status === "approved" ? "معتمد" : rev.status === "rejected" ? "مرفوض" : "قيد المراجعة"}
                  </span>
                  <span className="text-muted text-[11px]">
                    {new Date(rev.createdAt).toLocaleDateString("ar-SA-u-ca-gregory-nu-latn")}
                  </span>
                  {rev.note && <p className="text-ink mt-1 text-[11px]">ملاحظة الكاتب: {rev.note}</p>}
                  {rev.adminNote && (
                    <p className="mt-0.5 text-[11px] font-semibold text-rose-700">ملاحظة المشرف: {rev.adminNote}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Video & Attachments Section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <VideoEditor
          value={video}
          onChange={(v) => {
            setVideo(v);
            markDirty();
          }}
          disabled={mode === "read_only"}
        />
        <AttachmentsEditor lessonId={lesson.id} initialAttachments={attachments} disabled={mode === "read_only"} />
      </div>

      {/* Mobile Tab Switcher */}
      <div className="border-line bg-surface-2 flex rounded-xl border p-1 xl:hidden">
        <button
          type="button"
          onClick={() => setMobileTab("editor")}
          className={`min-h-[38px] flex-1 rounded-lg text-xs font-bold transition-all ${
            mobileTab === "editor" ? "bg-surface text-ink shadow-xs" : "text-muted hover:text-ink"
          }`}
        >
          ✏️ محرر البلوكات ({blocks.length})
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("preview")}
          className={`min-h-[38px] flex-1 rounded-lg text-xs font-bold transition-all ${
            mobileTab === "preview" ? "bg-surface text-ink shadow-xs" : "text-muted hover:text-ink"
          }`}
        >
          👁️ معاينة المحتوى
        </button>
      </div>

      {/* Main Split Area (Editor on left / Preview on right) */}
      <div className="flex flex-col items-start gap-6 xl:flex-row">
        {/* Editor Column */}
        <div className={`w-full space-y-4 xl:w-1/2 ${mobileTab === "preview" ? "hidden xl:block" : "block"}`}>
          <div className="border-line bg-surface space-y-4 rounded-2xl border p-4 shadow-xs sm:p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-ink text-sm font-bold">بلوكات الدرس ({blocks.length})</h2>
              <span className="text-muted text-xs">رتب وعدل العناصر بسهولة</span>
            </div>

            {/* Blocks List */}
            {blocks.length === 0 ? (
              <div className="border-line bg-surface-2 text-muted rounded-xl border border-dashed p-6 text-center text-xs">
                لا توجد بلوكات حالياً. أضف أول عنصر من الأزرار بالأسفل 👇
              </div>
            ) : (
              <div className="space-y-3">
                {blocks.map((block, idx) => {
                  const isActive = idx === activeIdx;
                  return (
                    <div
                      key={idx}
                      className={`rounded-xl border transition-all ${
                        isActive
                          ? "border-primary bg-surface ring-primary/20 shadow-xs ring-1"
                          : "border-line bg-surface-2"
                      }`}
                    >
                      {/* Block Header */}
                      <div
                        className="flex cursor-pointer items-center justify-between p-3 select-none"
                        onClick={() => setActiveIdx(isActive ? null : idx)}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="bg-primary-soft text-primary flex size-6 items-center justify-center rounded-md text-xs font-bold">
                            {idx + 1}
                          </span>
                          <span className="bg-surface text-ink border-line rounded border px-2 py-0.5 text-[11px] font-bold">
                            {block.type.toUpperCase()}
                          </span>
                        </div>

                        {/* Order & Delete Actions */}
                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            disabled={idx === 0 || mode === "read_only"}
                            onClick={() => moveBlock(idx, "up")}
                            className="border-line hover:bg-surface text-ink size-7 rounded border text-xs font-bold disabled:opacity-30"
                            title="تحريك لأعلى"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            disabled={idx === blocks.length - 1 || mode === "read_only"}
                            onClick={() => moveBlock(idx, "down")}
                            className="border-line hover:bg-surface text-ink size-7 rounded border text-xs font-bold disabled:opacity-30"
                            title="تحريك لأسفل"
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            disabled={mode === "read_only"}
                            onClick={() => removeBlock(idx)}
                            className="size-7 rounded border border-rose-200 text-xs font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-30"
                            title="حذف البلوك"
                          >
                            ✕
                          </button>
                        </div>
                      </div>

                      {/* Block Body Editor (if expanded) */}
                      {isActive && (
                        <div className="border-line bg-surface border-t p-4">
                          <BlockForm
                            block={block}
                            disabled={mode === "read_only"}
                            onChange={(updated) => updateBlock(idx, updated)}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Add Block Bar */}
            {mode !== "read_only" && (
              <div className="border-line space-y-2 border-t pt-4">
                <span className="text-muted block text-xs font-bold">+ إضافة بلوك جديد:</span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => addBlock({ type: "heading", level: 2, content: [{ text: "عنوان جديد" }] })}
                    className="border-line bg-surface hover:border-primary text-ink rounded-lg border px-3 py-1.5 text-xs font-bold"
                  >
                    H2 عنوان
                  </button>
                  <button
                    type="button"
                    onClick={() => addBlock({ type: "paragraph", content: [{ text: "" }] })}
                    className="border-line bg-surface hover:border-primary text-ink rounded-lg border px-3 py-1.5 text-xs font-bold"
                  >
                    ¶ فقرة
                  </button>
                  <button
                    type="button"
                    onClick={() => addBlock({ type: "code", language: "python", code: "" })}
                    className="border-line bg-surface hover:border-primary text-ink rounded-lg border px-3 py-1.5 font-mono text-xs font-bold"
                  >
                    &lt;/&gt; كود
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addBlock({
                        type: "check",
                        question: {
                          type: "single",
                          promptEn: "Question prompt?",
                          promptAr: "نص السؤال؟",
                          options: ["Option A", "Option B"],
                          answer: [0],
                          explanationAr: "توضيح الإجابة الصحيحة",
                        },
                      })
                    }
                    className="border-line bg-surface hover:border-primary text-ink rounded-lg border px-3 py-1.5 text-xs font-bold"
                  >
                    ⚡ سؤال تحقق
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addBlock({ type: "math", tex: "x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}", display: true })
                    }
                    className="border-line bg-surface hover:border-primary text-ink rounded-lg border px-3 py-1.5 text-xs font-bold"
                  >
                    ∑ معادلة
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addBlock({ type: "callout", variant: "tip", title: "نصيحة", content: [{ text: "" }] })
                    }
                    className="border-line bg-surface hover:border-primary text-ink rounded-lg border px-3 py-1.5 text-xs font-bold"
                  >
                    💡 تنبيه
                  </button>
                  <button
                    type="button"
                    onClick={() => addBlock({ type: "list", ordered: false, items: [[{ text: "عنصر أول" }]] })}
                    className="border-line bg-surface hover:border-primary text-ink rounded-lg border px-3 py-1.5 text-xs font-bold"
                  >
                    • قائمة
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addBlock({
                        type: "tabs",
                        tabs: [
                          { label: "Tab 1", blocks: [{ type: "paragraph", content: [{ text: "محتوى التبويب 1" }] }] },
                          { label: "Tab 2", blocks: [{ type: "paragraph", content: [{ text: "محتوى التبويب 2" }] }] },
                        ],
                      })
                    }
                    className="border-line bg-surface hover:border-primary text-ink rounded-lg border px-3 py-1.5 text-xs font-bold"
                  >
                    📑 تبويبات
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addBlock({
                        type: "steps",
                        steps: [
                          {
                            title: "الخطوة الأولى",
                            blocks: [{ type: "paragraph", content: [{ text: "شرح الخطوة" }] }],
                          },
                          {
                            title: "الخطوة الثانية",
                            blocks: [{ type: "paragraph", content: [{ text: "شرح الخطوة" }] }],
                          },
                        ],
                      })
                    }
                    className="border-line bg-surface hover:border-primary text-ink rounded-lg border px-3 py-1.5 text-xs font-bold"
                  >
                    🐾 خطوات
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addBlock({ type: "html", html: "<div class='p-4 bg-purple-50 rounded-lg'>HTML محتوى</div>" })
                    }
                    className="border-line bg-surface hover:border-primary text-ink rounded-lg border px-3 py-1.5 font-mono text-xs font-bold"
                  >
                    &lt;iframe&gt;
                  </button>
                  <button
                    type="button"
                    onClick={() => addBlock({ type: "viz", name: "data-structures", props: { type: "array" } })}
                    className="border-line bg-surface hover:border-primary text-ink rounded-lg border px-3 py-1.5 text-xs font-bold"
                  >
                    🔮 تفاعل
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Live Preview Column */}
        <div className={`w-full xl:w-1/2 ${mobileTab === "editor" ? "hidden xl:block" : "block"}`}>
          <div className="border-line bg-surface sticky top-20 space-y-6 rounded-2xl border p-5 shadow-xs sm:p-6">
            <div className="border-line flex items-center justify-between border-b pb-3">
              <span className="font-display text-ink text-sm font-bold">معاينة الطالب المباشرة (Live Preview)</span>
              <span className="bg-primary-soft text-primary rounded-full px-2.5 py-0.5 text-[10px] font-bold">
                مشغل الدرس
              </span>
            </div>

            {/* Video preview */}
            {video && video.provider === "upload" && (
              <div className="border-line aspect-video overflow-hidden rounded-xl border bg-black">
                <video
                  src={`/api/videos/${video.fileId}`}
                  controls
                  controlsList="nodownload"
                  playsInline
                  preload="metadata"
                  className="size-full bg-black object-contain"
                />
              </div>
            )}
            {video && publicEmbedUrl(video) && (
              <div className="border-line aspect-video overflow-hidden rounded-xl border bg-black">
                <iframe src={publicEmbedUrl(video)!} title="فيديو الدرس" className="size-full border-none" />
              </div>
            )}

            {/* Body Renderer */}
            <article className="prose dark:prose-invert max-w-none">
              <BlockRenderer
                blocks={blocks}
                images={{}}
                canInteract={true}
                locale={locale}
                signInHref={`/${locale}/auth/sign-in`}
              />
            </article>
          </div>
        </div>
      </div>

      {isDirty && mode !== "read_only" && (
        <div className="border-line bg-surface/95 sticky bottom-4 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 shadow-lg backdrop-blur-md">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300">
            <span className="inline-block size-2.5 rounded-full bg-amber-500" />
            <span>لديك تعديلات غير محفوظة في هذا الدرس</span>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className="bg-lime text-lime-ink min-h-[44px] rounded-xl px-6 text-xs font-extrabold shadow-xs transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            {isSaving ? "جاري الحفظ..." : mode === "revision" ? "إرسال التعديل للمراجعة" : "حفظ التعديلات الآن"}
          </button>
        </div>
      )}
    </div>
  );
}
