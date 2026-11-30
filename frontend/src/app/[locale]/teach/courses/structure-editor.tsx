"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Locale } from "@shared/i18n";
import type { Dictionary } from "@/i18n/dictionaries";
import {
  addLesson,
  addUnit,
  arrangeLessons,
  deleteLesson,
  deleteUnit,
  reorderUnits,
  updateLesson,
  updateUnit,
} from "@/server/modules/catalog/controller/catalog.controller";

export type EditorLesson = {
  id: string;
  unitId: string;
  position: number;
  slug: string;
  titleAr: string;
  titleEn: string;
  isFreePreview: boolean;
  estimatedMinutes: number;
};

export type EditorUnit = {
  id: string;
  courseId: string;
  position: number;
  titleAr: string;
  titleEn: string;
  lessons: EditorLesson[];
};

export function StructureEditor({
  courseId,
  units: initialUnits,
  locale,
  dict,
  readOnly,
}: {
  courseId: string;
  units: EditorUnit[];
  locale: Locale;
  dict: Dictionary;
  readOnly: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [prevInitialUnits, setPrevInitialUnits] = useState(initialUnits);
  const [units, setUnits] = useState(initialUnits);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (initialUnits !== prevInitialUnits) {
    setPrevInitialUnits(initialUnits);
    setUnits(initialUnits);
  }

  // Unit modal / form state
  const [addingUnit, setAddingUnit] = useState(false);
  const [unitTitleAr, setUnitTitleAr] = useState("");
  const [unitTitleEn, setUnitTitleEn] = useState("");

  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [editUnitTitleAr, setEditUnitTitleAr] = useState("");
  const [editUnitTitleEn, setEditUnitTitleEn] = useState("");

  // Lesson modal / form state
  const [addingLessonUnitId, setAddingLessonUnitId] = useState<string | null>(null);
  const [lessonTitleAr, setLessonTitleAr] = useState("");
  const [lessonTitleEn, setLessonTitleEn] = useState("");
  const [lessonSlug, setLessonSlug] = useState("");
  const [lessonMinutes, setLessonMinutes] = useState(10);
  const [lessonFreePreview, setLessonFreePreview] = useState(false);

  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [editLessonTitleAr, setEditLessonTitleAr] = useState("");
  const [editLessonTitleEn, setEditLessonTitleEn] = useState("");
  const [editLessonSlug, setEditLessonSlug] = useState("");
  const [editLessonMinutes, setEditLessonMinutes] = useState(10);
  const [editLessonFreePreview, setEditLessonFreePreview] = useState(false);

  const handleLessonTitleEnChange = (val: string, isEditing: boolean) => {
    if (isEditing) {
      setEditLessonTitleEn(val);
    } else {
      setLessonTitleEn(val);
      const generated = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      setLessonSlug(generated);
    }
  };

  /* ──────── Unit Actions ──────── */

  const handleAddUnit = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    setErrorMsg(null);

    const titleAr = unitTitleAr.trim();
    const titleEn = unitTitleEn.trim();

    startTransition(async () => {
      try {
        const res = await addUnit(courseId, { titleAr, titleEn });
        if (!res.ok) {
          setErrorMsg(dict.errors.invalid);
          return;
        }
        setUnits((prev) => [
          ...prev,
          {
            id: res.data.id,
            courseId,
            position: prev.length,
            titleAr,
            titleEn,
            lessons: [],
          },
        ]);
        setAddingUnit(false);
        setUnitTitleAr("");
        setUnitTitleEn("");
        router.refresh();
      } catch {
        setErrorMsg(dict.errors.server);
      }
    });
  };

  const handleUpdateUnit = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !editingUnitId) return;
    setErrorMsg(null);

    const titleAr = editUnitTitleAr.trim();
    const titleEn = editUnitTitleEn.trim();

    startTransition(async () => {
      try {
        const res = await updateUnit(editingUnitId, {
          titleAr,
          titleEn,
        });
        if (!res.ok) {
          setErrorMsg(dict.errors.invalid);
          return;
        }
        setUnits((prev) => prev.map((u) => (u.id === editingUnitId ? { ...u, titleAr, titleEn } : u)));
        setEditingUnitId(null);
        router.refresh();
      } catch {
        setErrorMsg(dict.errors.server);
      }
    });
  };

  const handleDeleteUnit = (unitId: string) => {
    if (readOnly) return;
    if (!window.confirm(dict.teach.deleteUnitConfirm)) return;
    setErrorMsg(null);

    startTransition(async () => {
      try {
        const res = await deleteUnit(unitId);
        if (!res.ok) {
          setErrorMsg(dict.errors.invalid);
          return;
        }
        setUnits((prev) => prev.filter((u) => u.id !== unitId));
        router.refresh();
      } catch {
        setErrorMsg(dict.errors.server);
      }
    });
  };

  const handleMoveUnit = (index: number, direction: "up" | "down") => {
    if (readOnly) return;
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= units.length) return;

    const newUnits = [...units];
    const temp = newUnits[index];
    newUnits[index] = newUnits[targetIndex];
    newUnits[targetIndex] = temp;
    setUnits(newUnits);

    const orderedIds = newUnits.map((u) => u.id);
    startTransition(async () => {
      try {
        const res = await reorderUnits(courseId, orderedIds);
        if (!res.ok) {
          setErrorMsg(dict.errors.invalid);
          router.refresh();
        }
      } catch {
        setErrorMsg(dict.errors.server);
        router.refresh();
      }
    });
  };

  /* ──────── Lesson Actions ──────── */

  const handleAddLesson = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !addingLessonUnitId) return;
    setErrorMsg(null);

    const unitId = addingLessonUnitId;
    const payload = {
      titleAr: lessonTitleAr.trim(),
      titleEn: lessonTitleEn.trim(),
      slug: lessonSlug.trim(),
      estimatedMinutes: Number(lessonMinutes) || 10,
      isFreePreview: Boolean(lessonFreePreview),
    };

    startTransition(async () => {
      try {
        const res = await addLesson(unitId, payload);
        if (!res.ok) {
          const errKey = res.error.startsWith("course.") ? res.error.slice(7) : res.error;
          const msg =
            (dict.errors.course as Record<string, string>)[errKey] ||
            (dict.errors as unknown as Record<string, string>)[res.error] ||
            dict.errors.invalid;
          setErrorMsg(msg);
          return;
        }
        setUnits((prev) =>
          prev.map((u) =>
            u.id === unitId
              ? {
                  ...u,
                  lessons: [
                    ...u.lessons,
                    {
                      id: res.data.id,
                      unitId,
                      position: u.lessons.length,
                      ...payload,
                    },
                  ],
                }
              : u,
          ),
        );
        setAddingLessonUnitId(null);
        setLessonTitleAr("");
        setLessonTitleEn("");
        setLessonSlug("");
        setLessonMinutes(10);
        setLessonFreePreview(false);
        router.refresh();
      } catch {
        setErrorMsg(dict.errors.server);
      }
    });
  };

  const handleUpdateLesson = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !editingLessonId) return;
    setErrorMsg(null);

    const lessonId = editingLessonId;
    const payload = {
      titleAr: editLessonTitleAr.trim(),
      titleEn: editLessonTitleEn.trim(),
      slug: editLessonSlug.trim(),
      estimatedMinutes: Number(editLessonMinutes) || 10,
      isFreePreview: Boolean(editLessonFreePreview),
    };

    startTransition(async () => {
      try {
        const res = await updateLesson(lessonId, payload);
        if (!res.ok) {
          setErrorMsg(dict.errors.invalid);
          return;
        }
        setUnits((prev) =>
          prev.map((u) => ({
            ...u,
            lessons: u.lessons.map((l) => (l.id === lessonId ? { ...l, ...payload } : l)),
          })),
        );
        setEditingLessonId(null);
        router.refresh();
      } catch {
        setErrorMsg(dict.errors.server);
      }
    });
  };

  const handleDeleteLesson = (lessonId: string) => {
    if (readOnly) return;
    if (!window.confirm(dict.teach.deleteLessonConfirm)) return;
    setErrorMsg(null);

    startTransition(async () => {
      try {
        const res = await deleteLesson(lessonId);
        if (!res.ok) {
          setErrorMsg(dict.errors.invalid);
          return;
        }
        setUnits((prev) =>
          prev.map((u) => ({
            ...u,
            lessons: u.lessons.filter((l) => l.id !== lessonId),
          })),
        );
        router.refresh();
      } catch {
        setErrorMsg(dict.errors.server);
      }
    });
  };

  const handleMoveLesson = (unitIndex: number, lessonIndex: number, direction: "up" | "down") => {
    if (readOnly) return;
    const unit = units[unitIndex];
    const targetIndex = direction === "up" ? lessonIndex - 1 : lessonIndex + 1;
    if (targetIndex < 0 || targetIndex >= unit.lessons.length) return;

    const newLessons = [...unit.lessons];
    const temp = newLessons[lessonIndex];
    newLessons[lessonIndex] = newLessons[targetIndex];
    newLessons[targetIndex] = temp;

    const newUnits = units.map((u, i) => (i === unitIndex ? { ...u, lessons: newLessons } : u));
    setUnits(newUnits);

    const layout = newUnits.map((u) => ({ unitId: u.id, lessonIds: u.lessons.map((l) => l.id) }));
    startTransition(async () => {
      try {
        const res = await arrangeLessons(courseId, layout);
        if (!res.ok) {
          setErrorMsg(dict.errors.invalid);
          router.refresh();
        }
      } catch {
        setErrorMsg(dict.errors.server);
        router.refresh();
      }
    });
  };

  const handleMoveLessonToUnit = (fromUnitId: string, toUnitId: string, lessonId: string) => {
    if (readOnly || fromUnitId === toUnitId) return;

    const lessonToMove = units.find((u) => u.id === fromUnitId)?.lessons.find((l) => l.id === lessonId);
    if (!lessonToMove) return;

    const newUnits = units.map((u) => {
      if (u.id === fromUnitId) {
        return { ...u, lessons: u.lessons.filter((l) => l.id !== lessonId) };
      }
      if (u.id === toUnitId) {
        return { ...u, lessons: [...u.lessons, { ...lessonToMove, unitId: toUnitId }] };
      }
      return u;
    });

    setUnits(newUnits);

    const layout = newUnits.map((u) => ({ unitId: u.id, lessonIds: u.lessons.map((l) => l.id) }));
    startTransition(async () => {
      try {
        const res = await arrangeLessons(courseId, layout);
        if (!res.ok) {
          setErrorMsg(dict.errors.invalid);
          router.refresh();
        }
      } catch {
        setErrorMsg(dict.errors.server);
        router.refresh();
      }
    });
  };

  return (
    <div className="flex flex-col gap-6">
      {errorMsg && (
        <div
          role="alert"
          className="rounded-[var(--radius-card)] border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-300"
        >
          {errorMsg}
        </div>
      )}

      {/* Units list */}
      <div className="flex flex-col gap-5">
        {units.length === 0 ? (
          <div className="border-line bg-surface rounded-[var(--radius-card)] border p-8 text-center text-sm">
            <p className="text-muted">{dict.teach.noUnits}</p>
          </div>
        ) : (
          units.map((unit, uIdx) => (
            <div
              key={unit.id}
              data-testid="unit-card"
              className="border-line bg-surface flex flex-col gap-4 rounded-[var(--radius-card)] border p-5"
            >
              {/* Unit Header */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                {editingUnitId === unit.id ? (
                  <form onSubmit={handleUpdateUnit} className="flex flex-1 flex-wrap items-center gap-2">
                    <input
                      type="text"
                      required
                      value={editUnitTitleAr}
                      onChange={(e) => setEditUnitTitleAr(e.target.value)}
                      placeholder={dict.teach.unitTitleAr}
                      className="border-line bg-surface text-ink min-h-[38px] flex-1 rounded-[var(--radius-control)] border px-3 text-sm"
                    />
                    <input
                      type="text"
                      required
                      value={editUnitTitleEn}
                      onChange={(e) => setEditUnitTitleEn(e.target.value)}
                      placeholder={dict.teach.unitTitleEn}
                      className="border-line bg-surface text-ink min-h-[38px] flex-1 rounded-[var(--radius-control)] border px-3 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={isPending}
                      className="bg-primary text-primary-ink min-h-[38px] rounded-[var(--radius-control)] px-4 text-xs font-bold"
                    >
                      {dict.teach.saveUnit}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingUnitId(null)}
                      className="border-line hover:bg-surface-2 text-ink min-h-[38px] rounded-[var(--radius-control)] border px-3 text-xs"
                    >
                      {dict.admin.cancel}
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center gap-3">
                    <span className="bg-primary-soft text-primary flex size-7 items-center justify-center rounded-full text-xs font-bold">
                      {uIdx + 1}
                    </span>
                    <h2 className="font-display text-ink text-base font-bold">
                      {locale === "ar" ? unit.titleAr : unit.titleEn}
                    </h2>
                    <span className="text-muted text-xs">({locale === "ar" ? unit.titleEn : unit.titleAr})</span>
                  </div>
                )}

                {/* Unit actions */}
                {!readOnly && editingUnitId !== unit.id && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={uIdx === 0 || isPending}
                      onClick={() => handleMoveUnit(uIdx, "up")}
                      aria-label={`${dict.teach.moveUp} ${unit.titleAr}`}
                      className="border-line hover:bg-surface-2 text-ink inline-flex size-9 items-center justify-center rounded-[var(--radius-control)] border text-xs font-semibold disabled:opacity-40"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={uIdx === units.length - 1 || isPending}
                      onClick={() => handleMoveUnit(uIdx, "down")}
                      aria-label={`${dict.teach.moveDown} ${unit.titleAr}`}
                      className="border-line hover:bg-surface-2 text-ink inline-flex size-9 items-center justify-center rounded-[var(--radius-control)] border text-xs font-semibold disabled:opacity-40"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingUnitId(unit.id);
                        setEditUnitTitleAr(unit.titleAr);
                        setEditUnitTitleEn(unit.titleEn);
                      }}
                      className="border-line hover:bg-surface-2 text-ink inline-flex min-h-[36px] items-center rounded-[var(--radius-control)] border px-3 text-xs font-medium"
                    >
                      {dict.admin.editRoles}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteUnit(unit.id)}
                      className="border-line text-muted inline-flex min-h-[36px] items-center rounded-[var(--radius-control)] border px-3 text-xs font-medium transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                    >
                      {dict.teach.deleteUnit}
                    </button>
                  </div>
                )}
              </div>

              {/* Lessons list inside unit */}
              <div className="flex flex-col gap-2">
                {unit.lessons.length === 0 ? (
                  <p className="text-muted py-2 text-xs">{dict.teach.noLessons}</p>
                ) : (
                  unit.lessons.map((lesson, lIdx) => (
                    <div
                      key={lesson.id}
                      className="border-line bg-surface-2 flex flex-col gap-2 rounded-[var(--radius-control)] border p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      {editingLessonId === lesson.id ? (
                        <form onSubmit={handleUpdateLesson} className="flex flex-1 flex-col gap-2">
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <input
                              type="text"
                              required
                              value={editLessonTitleAr}
                              onChange={(e) => setEditLessonTitleAr(e.target.value)}
                              placeholder={dict.teach.lessonTitleAr}
                              className="border-line bg-surface text-ink min-h-[36px] rounded-[var(--radius-control)] border px-2.5 text-xs"
                            />
                            <input
                              type="text"
                              required
                              value={editLessonTitleEn}
                              onChange={(e) => handleLessonTitleEnChange(e.target.value, true)}
                              placeholder={dict.teach.lessonTitleEn}
                              className="border-line bg-surface text-ink min-h-[36px] rounded-[var(--radius-control)] border px-2.5 text-xs"
                            />
                          </div>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                            <input
                              type="text"
                              required
                              value={editLessonSlug}
                              onChange={(e) => setEditLessonSlug(e.target.value)}
                              placeholder={dict.teach.lessonSlug}
                              dir="ltr"
                              className="border-line bg-surface text-ink min-h-[36px] rounded-[var(--radius-control)] border px-2.5 text-xs"
                            />
                            <input
                              type="number"
                              min={1}
                              max={600}
                              value={editLessonMinutes}
                              onChange={(e) => setEditLessonMinutes(Number(e.target.value))}
                              placeholder={dict.teach.estimatedMinutes}
                              className="border-line bg-surface text-ink min-h-[36px] rounded-[var(--radius-control)] border px-2.5 text-xs"
                            />
                            <label className="flex items-center gap-2 text-xs">
                              <input
                                type="checkbox"
                                checked={editLessonFreePreview}
                                onChange={(e) => setEditLessonFreePreview(e.target.checked)}
                                className="text-primary size-4 rounded"
                              />
                              <span className="text-ink font-semibold">{dict.teach.isFreePreview}</span>
                            </label>
                          </div>
                          <div className="flex gap-2 pt-1">
                            <button
                              type="submit"
                              disabled={isPending}
                              className="bg-primary text-primary-ink min-h-[34px] rounded-[var(--radius-control)] px-4 text-xs font-bold"
                            >
                              {dict.teach.saveLesson}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingLessonId(null)}
                              className="border-line hover:bg-surface text-ink min-h-[34px] rounded-[var(--radius-control)] border px-3 text-xs"
                            >
                              {dict.admin.cancel}
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="text-muted text-xs font-semibold">{lIdx + 1}.</span>
                            <span className="text-ink text-sm font-semibold">
                              {locale === "ar" ? lesson.titleAr : lesson.titleEn}
                            </span>
                            <span className="text-muted text-xs">
                              ({locale === "ar" ? lesson.titleEn : lesson.titleAr})
                            </span>
                            {lesson.isFreePreview && (
                              <span className="bg-signal-soft text-signal-ink rounded-full px-2 py-0.5 text-xs font-bold">
                                {dict.teach.isFreePreview}
                              </span>
                            )}
                            <span className="text-muted text-xs">
                              {lesson.estimatedMinutes} {dict.catalog.minute}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {!readOnly && (
                              <>
                                {/* Move to another unit dropdown */}
                                {units.length > 1 && (
                                  <select
                                    aria-label={`${dict.teach.moveToUnit} ${lesson.titleAr}`}
                                    value={unit.id}
                                    onChange={(e) => handleMoveLessonToUnit(unit.id, e.target.value, lesson.id)}
                                    className="border-line bg-surface text-ink min-h-[38px] rounded-[var(--radius-control)] border px-2 text-xs"
                                  >
                                    {units.map((u) => (
                                      <option key={u.id} value={u.id}>
                                        {dict.teach.moveToUnit}: {locale === "ar" ? u.titleAr : u.titleEn}
                                      </option>
                                    ))}
                                  </select>
                                )}
                                <button
                                  type="button"
                                  disabled={lIdx === 0 || isPending}
                                  onClick={() => handleMoveLesson(uIdx, lIdx, "up")}
                                  aria-label={`${dict.teach.moveUp} ${lesson.titleAr}`}
                                  className="border-line hover:bg-surface text-ink inline-flex size-9 items-center justify-center rounded-[var(--radius-control)] border text-xs font-semibold disabled:opacity-40"
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  disabled={lIdx === unit.lessons.length - 1 || isPending}
                                  onClick={() => handleMoveLesson(uIdx, lIdx, "down")}
                                  aria-label={`${dict.teach.moveDown} ${lesson.titleAr}`}
                                  className="border-line hover:bg-surface text-ink inline-flex size-9 items-center justify-center rounded-[var(--radius-control)] border text-xs font-semibold disabled:opacity-40"
                                >
                                  ↓
                                </button>
                              </>
                            )}
                            <Link
                              href={`/${locale}/teach/courses/${courseId}/lessons/${lesson.id}`}
                              className="bg-lime text-lime-ink inline-flex min-h-[40px] items-center gap-1.5 rounded-[var(--radius-control)] px-3.5 text-xs font-extrabold no-underline shadow-2xs transition-opacity hover:opacity-90"
                            >
                              <svg
                                className="size-3.5 shrink-0"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.2"
                              >
                                <polygon points="5 3 19 12 5 21 5 3" />
                              </svg>
                              {readOnly
                                ? locale === "ar"
                                  ? "عرض / تعديل المحتوى"
                                  : "View / Revise"
                                : locale === "ar"
                                  ? "الفيديو والمحتوى"
                                  : "Video & Content"}
                            </Link>
                            {!readOnly && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingLessonId(lesson.id);
                                    setEditLessonTitleAr(lesson.titleAr);
                                    setEditLessonTitleEn(lesson.titleEn);
                                    setEditLessonSlug(lesson.slug);
                                    setEditLessonMinutes(lesson.estimatedMinutes);
                                    setEditLessonFreePreview(lesson.isFreePreview);
                                  }}
                                  className="border-line hover:bg-surface text-ink inline-flex min-h-[32px] items-center rounded-[var(--radius-control)] border px-2.5 text-xs font-medium"
                                >
                                  {dict.admin.editRoles}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteLesson(lesson.id)}
                                  className="border-line text-muted inline-flex min-h-[32px] items-center rounded-[var(--radius-control)] border px-2.5 text-xs font-medium transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                                >
                                  {dict.teach.deleteLesson}
                                </button>
                              </>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Add lesson to this unit */}
              {!readOnly && (
                <div>
                  {addingLessonUnitId === unit.id ? (
                    <form
                      onSubmit={handleAddLesson}
                      className="border-line bg-surface-2 flex flex-col gap-3 rounded-[var(--radius-control)] border p-4"
                    >
                      <h4 className="text-ink text-xs font-bold">{dict.teach.addLesson}</h4>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          required
                          value={lessonTitleAr}
                          onChange={(e) => setLessonTitleAr(e.target.value)}
                          placeholder={`${dict.teach.lessonTitleAr} *`}
                          className="border-line bg-surface text-ink min-h-[38px] rounded-[var(--radius-control)] border px-3 text-xs"
                        />
                        <input
                          type="text"
                          required
                          value={lessonTitleEn}
                          onChange={(e) => handleLessonTitleEnChange(e.target.value, false)}
                          placeholder={`${dict.teach.lessonTitleEn} *`}
                          className="border-line bg-surface text-ink min-h-[38px] rounded-[var(--radius-control)] border px-3 text-xs"
                        />
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <input
                          type="text"
                          required
                          value={lessonSlug}
                          onChange={(e) => setLessonSlug(e.target.value)}
                          placeholder={`${dict.teach.lessonSlug} *`}
                          dir="ltr"
                          className="border-line bg-surface text-ink min-h-[38px] rounded-[var(--radius-control)] border px-3 text-xs"
                        />
                        <input
                          type="number"
                          min={1}
                          max={600}
                          value={lessonMinutes}
                          onChange={(e) => setLessonMinutes(Number(e.target.value))}
                          placeholder={dict.teach.estimatedMinutes}
                          className="border-line bg-surface text-ink min-h-[38px] rounded-[var(--radius-control)] border px-3 text-xs"
                        />
                        <label className="flex items-center gap-2 text-xs">
                          <input
                            type="checkbox"
                            checked={lessonFreePreview}
                            onChange={(e) => setLessonFreePreview(e.target.checked)}
                            className="text-primary size-4 rounded"
                          />
                          <span className="text-ink font-semibold">{dict.teach.isFreePreview}</span>
                        </label>
                      </div>
                      <div className="flex gap-2 pt-1">
                        <button
                          type="submit"
                          disabled={isPending}
                          className="bg-primary text-primary-ink min-h-[36px] rounded-[var(--radius-control)] px-4 text-xs font-bold"
                        >
                          + {dict.teach.addLesson}
                        </button>
                        <button
                          type="button"
                          onClick={() => setAddingLessonUnitId(null)}
                          className="border-line hover:bg-surface text-ink min-h-[36px] rounded-[var(--radius-control)] border px-3 text-xs"
                        >
                          {dict.admin.cancel}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAddingLessonUnitId(unit.id);
                        setLessonTitleAr("");
                        setLessonTitleEn("");
                        setLessonSlug("");
                        setLessonMinutes(10);
                        setLessonFreePreview(false);
                      }}
                      className="border-line hover:bg-surface-2 text-ink inline-flex min-h-[36px] items-center rounded-[var(--radius-control)] border border-dashed px-3 text-xs font-semibold"
                    >
                      + {dict.teach.addLesson}
                    </button>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Add Unit form / button */}
      {!readOnly && (
        <div className="pt-2">
          {addingUnit ? (
            <form
              onSubmit={handleAddUnit}
              className="border-line bg-surface flex flex-col gap-3 rounded-[var(--radius-card)] border p-5"
            >
              <h3 className="text-ink text-sm font-bold">{dict.teach.addUnit}</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={unitTitleAr}
                  onChange={(e) => setUnitTitleAr(e.target.value)}
                  placeholder={`${dict.teach.unitTitleAr} *`}
                  className="border-line bg-surface text-ink min-h-[40px] rounded-[var(--radius-control)] border px-3 text-sm"
                />
                <input
                  type="text"
                  required
                  value={unitTitleEn}
                  onChange={(e) => setUnitTitleEn(e.target.value)}
                  placeholder={`${dict.teach.unitTitleEn} *`}
                  className="border-line bg-surface text-ink min-h-[40px] rounded-[var(--radius-control)] border px-3 text-sm"
                />
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  disabled={isPending}
                  className="bg-primary text-primary-ink min-h-[38px] rounded-[var(--radius-control)] px-5 text-xs font-bold"
                >
                  + {dict.teach.addUnit}
                </button>
                <button
                  type="button"
                  onClick={() => setAddingUnit(false)}
                  className="border-line hover:bg-surface-2 text-ink min-h-[38px] rounded-[var(--radius-control)] border px-4 text-xs font-semibold"
                >
                  {dict.admin.cancel}
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAddingUnit(true);
                setUnitTitleAr("");
                setUnitTitleEn("");
              }}
              className="border-line hover:bg-surface-2 text-ink inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] border border-dashed px-5 text-sm font-bold"
            >
              + {dict.teach.addUnit}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
