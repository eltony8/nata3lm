"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@shared/i18n";
import type { Dictionary } from "@/i18n/dictionaries";
import { createCourse, updateCourse } from "@/server/modules/catalog/controller/catalog.controller";
import type { ReferenceData } from "@/server/modules/users/service/profiles.service";

const PRESET_COLORS = ["#1769C4", "#0E7490", "#B45309", "#047857", "#B91C1C", "#6D28D9"];

export type CourseFormData = {
  id?: string;
  kind: "university_subject" | "track_course" | "general";
  universityId?: string | null;
  branchIds?: string[];
  trackId?: string | null;
  titleAr: string;
  titleEn: string;
  slug: string;
  code?: string | null;
  summaryAr?: string;
  summaryEn?: string;
  color: string;
  termLabel?: string | null;
  termEndsAt?: string | null;
  groupLink?: string | null;
};

export function CourseForm({
  locale,
  dict,
  reference,
  initialData,
  readOnly = false,
  readOnlyReason,
}: {
  locale: Locale;
  dict: Dictionary;
  reference: ReferenceData;
  initialData?: CourseFormData;
  readOnly?: boolean;
  readOnlyReason?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(Boolean(initialData?.slug));

  const [kind, setKind] = useState<"university_subject" | "track_course" | "general">(
    initialData?.kind ?? "university_subject",
  );
  const [universityId, setUniversityId] = useState(initialData?.universityId ?? reference.universities[0]?.id ?? "");
  const [branchIds, setBranchIds] = useState<string[]>(initialData?.branchIds ?? []);
  const [trackId, setTrackId] = useState(initialData?.trackId ?? reference.tracks[0]?.id ?? "");
  const [titleAr, setTitleAr] = useState(initialData?.titleAr ?? "");
  const [titleEn, setTitleEn] = useState(initialData?.titleEn ?? "");
  const [slug, setSlug] = useState(initialData?.slug ?? "");
  const [code, setCode] = useState(initialData?.code ?? "");
  const [summaryAr, setSummaryAr] = useState(initialData?.summaryAr ?? "");
  const [summaryEn, setSummaryEn] = useState(initialData?.summaryEn ?? "");
  const [color, setColor] = useState(initialData?.color ?? "#1769C4");
  const [termLabel, setTermLabel] = useState(initialData?.termLabel ?? "");
  const [termEndsAt, setTermEndsAt] = useState(
    initialData?.termEndsAt ? new Date(initialData.termEndsAt).toISOString().split("T")[0] : "",
  );
  const [groupLink, setGroupLink] = useState(initialData?.groupLink ?? "");

  const idPrefix = useId();

  const handleTitleEnChange = (val: string) => {
    setTitleEn(val);
    if (!slugManuallyEdited && !initialData?.id) {
      const generated = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      setSlug(generated);
    }
  };

  const selectedUniversity = reference.universities.find((u) => u.id === universityId);

  const toggleBranch = (bId: string) => {
    if (readOnly) return;
    setBranchIds((prev) => (prev.includes(bId) ? prev.filter((id) => id !== bId) : [...prev, bId]));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const payload = {
      kind,
      universityId: kind === "university_subject" ? universityId || null : null,
      branchIds: kind === "university_subject" ? branchIds : [],
      trackId: kind === "track_course" ? trackId || null : null,
      titleAr: titleAr.trim(),
      titleEn: titleEn.trim(),
      slug: slug.trim(),
      code: code.trim() || null,
      summaryAr: summaryAr.trim(),
      summaryEn: summaryEn.trim(),
      color: color.toUpperCase(),
      termLabel: termLabel.trim() || null,
      termEndsAt: termEndsAt ? new Date(termEndsAt) : null,
      groupLink: groupLink.trim() || null,
    };

    startTransition(async () => {
      try {
        if (initialData?.id) {
          const res = await updateCourse(initialData.id, payload);
          if (!res.ok) {
            const errKey = res.error.startsWith("course.") ? res.error.slice(7) : res.error;
            const msg =
              (dict.errors.course as Record<string, string>)[errKey] ||
              (dict.errors as unknown as Record<string, string>)[res.error] ||
              dict.errors.invalid;
            setErrorMsg(msg);
            return;
          }
          setSuccessMsg(dict.teach.saved);
          router.refresh();
        } else {
          const res = await createCourse(payload);
          if (!res.ok) {
            const errKey = res.error.startsWith("course.") ? res.error.slice(7) : res.error;
            const msg =
              (dict.errors.course as Record<string, string>)[errKey] ||
              (dict.errors as unknown as Record<string, string>)[res.error] ||
              dict.errors.invalid;
            setErrorMsg(msg);
            return;
          }
          router.push(`/${locale}/teach/courses/${res.data.id}?tab=structure`);
        }
      } catch {
        setErrorMsg(dict.errors.server);
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      {readOnly && readOnlyReason && (
        <div className="border-line bg-surface-2 text-muted rounded-[var(--radius-card)] border p-4 text-sm font-medium">
          {readOnlyReason}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-[var(--radius-card)] border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-300"
        >
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="rounded-[var(--radius-card)] border border-green-200 bg-green-50 p-4 text-sm font-semibold text-green-800 dark:border-green-900/40 dark:bg-green-950/20 dark:text-green-300"
        >
          {successMsg}
        </div>
      )}

      {/* Kind selector */}
      <div className="flex flex-col gap-2">
        <label htmlFor={`${idPrefix}-kind`} className="text-ink text-sm font-bold">
          {dict.teach.kind}
        </label>
        <select
          id={`${idPrefix}-kind`}
          disabled={readOnly || Boolean(initialData?.id)}
          value={kind}
          onChange={(e) => setKind(e.target.value as typeof kind)}
          className="border-line bg-surface text-ink focus:border-primary min-h-[44px] rounded-[var(--radius-control)] border px-3 text-sm"
        >
          <option value="university_subject">{dict.teach.kindUniversity}</option>
          <option value="track_course">{dict.teach.kindTrack}</option>
          <option value="general">{dict.teach.kindGeneral}</option>
        </select>
      </div>

      {/* University & Branches */}
      {kind === "university_subject" && (
        <div className="border-line bg-surface flex flex-col gap-4 rounded-[var(--radius-card)] border p-4 sm:p-5">
          <div className="flex flex-col gap-2">
            <label htmlFor={`${idPrefix}-uni`} className="text-ink text-sm font-bold">
              {dict.teach.university}
            </label>
            <select
              id={`${idPrefix}-uni`}
              disabled={readOnly}
              value={universityId}
              onChange={(e) => {
                setUniversityId(e.target.value);
                setBranchIds([]);
              }}
              className="border-line bg-surface text-ink focus:border-primary min-h-[44px] rounded-[var(--radius-control)] border px-3 text-sm"
            >
              {reference.universities.map((u) => (
                <option key={u.id} value={u.id}>
                  {locale === "ar" ? u.nameAr : u.nameEn}
                </option>
              ))}
            </select>
          </div>

          {selectedUniversity && selectedUniversity.branches.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-ink text-sm font-bold">{dict.teach.branches}</span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                {selectedUniversity.branches.map((b) => (
                  <label
                    key={b.id}
                    className="border-line hover:bg-surface-2 flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-[var(--radius-control)] border px-3 py-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      disabled={readOnly}
                      checked={branchIds.includes(b.id)}
                      onChange={() => toggleBranch(b.id)}
                      className="text-primary size-4 rounded"
                    />
                    <span className="text-ink">{locale === "ar" ? b.nameAr : b.nameEn}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Track */}
      {kind === "track_course" && (
        <div className="border-line bg-surface flex flex-col gap-2 rounded-[var(--radius-card)] border p-4 sm:p-5">
          <label htmlFor={`${idPrefix}-track`} className="text-ink text-sm font-bold">
            {dict.teach.track}
          </label>
          <select
            id={`${idPrefix}-track`}
            disabled={readOnly}
            value={trackId}
            onChange={(e) => setTrackId(e.target.value)}
            className="border-line bg-surface text-ink focus:border-primary min-h-[44px] rounded-[var(--radius-control)] border px-3 text-sm"
          >
            {reference.tracks.map((t) => (
              <option key={t.id} value={t.id}>
                {locale === "ar" ? t.nameAr : t.nameEn}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Titles */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-title-ar`} className="text-ink text-sm font-bold">
            {dict.teach.titleAr} *
          </label>
          <input
            id={`${idPrefix}-title-ar`}
            type="text"
            required
            disabled={readOnly}
            value={titleAr}
            onChange={(e) => setTitleAr(e.target.value)}
            placeholder="مثال: تراكيب البيانات"
            className="border-line bg-surface text-ink focus:border-primary min-h-[44px] rounded-[var(--radius-control)] border px-3 text-sm"
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-title-en`} className="text-ink text-sm font-bold">
            {dict.teach.titleEn} *
          </label>
          <input
            id={`${idPrefix}-title-en`}
            type="text"
            required
            disabled={readOnly}
            value={titleEn}
            onChange={(e) => handleTitleEnChange(e.target.value)}
            placeholder="e.g. Data Structures"
            className="border-line bg-surface text-ink focus:border-primary min-h-[44px] rounded-[var(--radius-control)] border px-3 text-sm"
          />
        </div>
      </div>

      {/* Slug & Code */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-slug`} className="text-ink text-sm font-bold">
            {dict.teach.slug} *
          </label>
          <input
            id={`${idPrefix}-slug`}
            type="text"
            required
            disabled={readOnly}
            value={slug}
            onChange={(e) => {
              setSlugManuallyEdited(true);
              setSlug(e.target.value);
            }}
            placeholder="e.g. data-structures"
            dir="ltr"
            className="border-line bg-surface text-ink focus:border-primary min-h-[44px] rounded-[var(--radius-control)] border px-3 text-sm"
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-code`} className="text-ink text-sm font-bold">
            {dict.teach.code}
          </label>
          <input
            id={`${idPrefix}-code`}
            type="text"
            disabled={readOnly}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="e.g. CS 214"
            dir="ltr"
            className="border-line bg-surface text-ink focus:border-primary min-h-[44px] rounded-[var(--radius-control)] border px-3 text-sm"
          />
        </div>
      </div>

      {/* Color swatches */}
      <div className="flex flex-col gap-2">
        <label className="text-ink text-sm font-bold">{dict.teach.color}</label>
        <div className="flex flex-wrap items-center gap-3">
          {PRESET_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              disabled={readOnly}
              onClick={() => setColor(c)}
              className={`size-10 rounded-full border-2 transition-transform ${
                color.toLowerCase() === c.toLowerCase() ? "scale-110 border-[var(--color-ink)]" : "border-transparent"
              }`}
              style={{ backgroundColor: c }}
              aria-label={`Color ${c}`}
            />
          ))}
          <div className="flex items-center gap-2">
            <input
              type="color"
              disabled={readOnly}
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="size-10 cursor-pointer rounded-[var(--radius-control)] border p-1"
            />
            <span className="text-muted font-mono text-xs uppercase">{color}</span>
          </div>
        </div>
      </div>

      {/* Summaries */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-sum-ar`} className="text-ink text-sm font-bold">
            {dict.teach.summaryAr}
          </label>
          <textarea
            id={`${idPrefix}-sum-ar`}
            rows={3}
            disabled={readOnly}
            value={summaryAr}
            onChange={(e) => setSummaryAr(e.target.value)}
            className="border-line bg-surface text-ink focus:border-primary rounded-[var(--radius-control)] border p-3 text-sm"
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-sum-en`} className="text-ink text-sm font-bold">
            {dict.teach.summaryEn}
          </label>
          <textarea
            id={`${idPrefix}-sum-en`}
            rows={3}
            disabled={readOnly}
            value={summaryEn}
            onChange={(e) => setSummaryEn(e.target.value)}
            className="border-line bg-surface text-ink focus:border-primary rounded-[var(--radius-control)] border p-3 text-sm"
          />
        </div>
      </div>

      {/* Term & Group link */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-term-label`} className="text-ink text-sm font-bold">
            {dict.teach.termLabel}
          </label>
          <input
            id={`${idPrefix}-term-label`}
            type="text"
            disabled={readOnly}
            value={termLabel}
            onChange={(e) => setTermLabel(e.target.value)}
            placeholder="مثال: الفصل الأول 1446"
            className="border-line bg-surface text-ink focus:border-primary min-h-[44px] rounded-[var(--radius-control)] border px-3 text-sm"
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-term-ends`} className="text-ink text-sm font-bold">
            {dict.teach.termEndsAt}
          </label>
          <input
            id={`${idPrefix}-term-ends`}
            type="date"
            disabled={readOnly}
            value={termEndsAt}
            onChange={(e) => setTermEndsAt(e.target.value)}
            className="border-line bg-surface text-ink focus:border-primary min-h-[44px] rounded-[var(--radius-control)] border px-3 text-sm"
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-group-link`} className="text-ink text-sm font-bold">
            {dict.teach.groupLink}
          </label>
          <input
            id={`${idPrefix}-group-link`}
            type="url"
            disabled={readOnly}
            value={groupLink}
            onChange={(e) => setGroupLink(e.target.value)}
            placeholder="https://chat.whatsapp.com/... or https://t.me/..."
            dir="ltr"
            className="border-line bg-surface text-ink focus:border-primary min-h-[44px] rounded-[var(--radius-control)] border px-3 text-sm"
          />
        </div>
      </div>

      {/* Submit button */}
      {!readOnly && (
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={isPending}
            className="bg-primary text-primary-ink min-h-[44px] rounded-[var(--radius-control)] px-6 text-sm font-bold transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {isPending ? dict.teach.saving : initialData?.id ? dict.teach.saveButton : dict.teach.createButton}
          </button>
        </div>
      )}
    </form>
  );
}
