"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { Dictionary } from "@/i18n/dictionaries";
import { saveMyProfile } from "@/server/modules/users/controller/account.controller";
import type { ProfileInput, ReferenceData } from "@/server/modules/users/service/profiles.service";

type ExistingProfile = {
  stage: "university" | "high_school";
  universityId: string | null;
  branchId: string | null;
  major: string | null;
  level: number | null;
  trackId: string | null;
  grade: number | null;
} | null;

export function OnboardingForm({
  locale,
  dict,
  reference,
  profile,
}: {
  locale: string;
  dict: Dictionary;
  reference: ReferenceData;
  profile: ExistingProfile;
}) {
  const router = useRouter();
  const [stage, setStage] = useState<"university" | "high_school">(profile?.stage ?? "university");

  const initialUniId = profile?.universityId ?? reference.universities[0]?.id ?? "";
  const [universityId, setUniversityId] = useState(initialUniId);

  const branches = useMemo(() => {
    const uni = reference.universities.find((u) => u.id === universityId);
    return uni ? uni.branches : [];
  }, [reference.universities, universityId]);

  const initialBranchId = profile?.branchId ?? branches[0]?.id ?? "";
  const [branchId, setBranchId] = useState(initialBranchId);

  const [major, setMajor] = useState(profile?.major ?? "");
  const [level, setLevel] = useState(profile?.level ?? 1);

  const initialTrackId = profile?.trackId ?? reference.tracks[0]?.id ?? "";
  const [trackId, setTrackId] = useState(initialTrackId);
  const [grade, setGrade] = useState(profile?.grade ?? 10);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function handleUniversityChange(newUniId: string) {
    setUniversityId(newUniId);
    const uni = reference.universities.find((u) => u.id === newUniId);
    if (uni && uni.branches.length > 0) {
      setBranchId(uni.branches[0].id);
    } else {
      setBranchId("");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    setSaving(true);

    const payload: ProfileInput =
      stage === "university"
        ? {
            stage: "university",
            universityId,
            branchId,
            major,
            level: Number(level),
          }
        : {
            stage: "high_school",
            trackId,
            grade: Number(grade),
          };

    try {
      const res = await saveMyProfile(payload);
      if (!res.ok) {
        const errorDict = dict.errors as unknown as Record<string, string>;
        setError(errorDict[res.error] ?? errorDict.server);
        if (res.fields) {
          setFieldErrors(res.fields);
        }
      } else {
        router.push(`/${locale}/app`);
        router.refresh();
      }
    } catch {
      const errorDict = dict.errors as unknown as Record<string, string>;
      setError(errorDict.server);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      {error && (
        <div
          role="alert"
          className="border-line-strong bg-primary-soft/40 text-ink rounded-[var(--radius-control)] border p-3.5 text-sm font-medium"
        >
          {error}
        </div>
      )}

      {/* Stage Selection */}
      <div>
        <label className="text-ink mb-2 block text-sm font-bold">{dict.app.onboarding.stage}</label>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setStage("university")}
            className={`min-h-12 cursor-pointer rounded-[var(--radius-control)] border p-3 text-center text-sm font-bold transition-colors ${
              stage === "university"
                ? "border-primary bg-primary-soft text-primary shadow-xs"
                : "border-line bg-surface text-muted hover:text-ink hover:bg-surface-2"
            }`}
          >
            {dict.app.onboarding.universityStage}
          </button>
          <button
            type="button"
            onClick={() => setStage("high_school")}
            className={`min-h-12 cursor-pointer rounded-[var(--radius-control)] border p-3 text-center text-sm font-bold transition-colors ${
              stage === "high_school"
                ? "border-primary bg-primary-soft text-primary shadow-xs"
                : "border-line bg-surface text-muted hover:text-ink hover:bg-surface-2"
            }`}
          >
            {dict.app.onboarding.highSchoolStage}
          </button>
        </div>
      </div>

      {stage === "university" ? (
        <>
          <div>
            <label htmlFor="universityId" className="text-ink mb-1.5 block text-sm font-medium">
              {dict.app.onboarding.university}
            </label>
            <select
              id="universityId"
              name="universityId"
              value={universityId}
              onChange={(e) => handleUniversityChange(e.target.value)}
              className="border-line bg-surface text-ink focus:border-primary min-h-12 w-full rounded-[var(--radius-control)] border px-3.5 text-sm transition-colors focus:outline-none"
            >
              {reference.universities.map((u) => (
                <option key={u.id} value={u.id}>
                  {locale === "ar" ? u.nameAr : u.nameEn}
                </option>
              ))}
            </select>
            {fieldErrors.universityId && <p className="text-signal-ink mt-1 text-xs">{dict.errors.invalid}</p>}
          </div>

          <div>
            <label htmlFor="branchId" className="text-ink mb-1.5 block text-sm font-medium">
              {dict.app.onboarding.branch}
            </label>
            <select
              id="branchId"
              name="branchId"
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="border-line bg-surface text-ink focus:border-primary min-h-12 w-full rounded-[var(--radius-control)] border px-3.5 text-sm transition-colors focus:outline-none"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {locale === "ar" ? b.nameAr : b.nameEn}
                </option>
              ))}
            </select>
            {fieldErrors.branchId && <p className="text-signal-ink mt-1 text-xs">{dict.errors.invalid}</p>}
          </div>

          <div>
            <label htmlFor="major" className="text-ink mb-1.5 block text-sm font-medium">
              {dict.app.onboarding.major}
            </label>
            <input
              id="major"
              type="text"
              name="major"
              required
              minLength={2}
              maxLength={80}
              placeholder={dict.app.onboarding.majorPlaceholder}
              value={major}
              onChange={(e) => setMajor(e.target.value)}
              className="border-line bg-surface text-ink focus:border-primary min-h-12 w-full rounded-[var(--radius-control)] border px-3.5 text-sm transition-colors focus:outline-none"
            />
            {fieldErrors.major && <p className="text-signal-ink mt-1 text-xs">{dict.errors.invalid}</p>}
          </div>

          <div>
            <label htmlFor="level" className="text-ink mb-1.5 block text-sm font-medium">
              {dict.app.onboarding.level}
            </label>
            <select
              id="level"
              name="level"
              value={level}
              onChange={(e) => setLevel(Number(e.target.value))}
              className="border-line bg-surface text-ink focus:border-primary min-h-12 w-full rounded-[var(--radius-control)] border px-3.5 text-sm transition-colors focus:outline-none"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((lvl) => (
                <option key={lvl} value={lvl}>
                  {dict.app.onboarding.levelOption.replace("{level}", String(lvl))}
                </option>
              ))}
            </select>
          </div>
        </>
      ) : (
        <>
          <div>
            <label htmlFor="trackId" className="text-ink mb-1.5 block text-sm font-medium">
              {dict.app.onboarding.track}
            </label>
            <select
              id="trackId"
              name="trackId"
              value={trackId}
              onChange={(e) => setTrackId(e.target.value)}
              className="border-line bg-surface text-ink focus:border-primary min-h-12 w-full rounded-[var(--radius-control)] border px-3.5 text-sm transition-colors focus:outline-none"
            >
              {reference.tracks.map((t) => (
                <option key={t.id} value={t.id}>
                  {locale === "ar" ? t.nameAr : t.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="grade" className="text-ink mb-1.5 block text-sm font-medium">
              {dict.app.onboarding.grade}
            </label>
            <select
              id="grade"
              name="grade"
              value={grade}
              onChange={(e) => setGrade(Number(e.target.value))}
              className="border-line bg-surface text-ink focus:border-primary min-h-12 w-full rounded-[var(--radius-control)] border px-3.5 text-sm transition-colors focus:outline-none"
            >
              {[10, 11, 12].map((g) => (
                <option key={g} value={g}>
                  {dict.app.onboarding.gradeOption.replace("{grade}", String(g))}
                </option>
              ))}
            </select>
          </div>
        </>
      )}

      <button
        type="submit"
        disabled={saving}
        className="bg-primary text-primary-ink flex min-h-12 w-full cursor-pointer items-center justify-center rounded-[var(--radius-control)] px-4 text-sm font-bold transition-opacity hover:opacity-95 disabled:opacity-50"
      >
        {saving ? dict.app.onboarding.saving : dict.app.onboarding.submit}
      </button>
    </form>
  );
}
