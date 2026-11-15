"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { saveBranch, saveTrack, saveUniversity } from "@/server/modules/catalog/controller/catalog.controller";

export type AdminBranch = {
  id: string;
  universityId: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  active: boolean;
};

export type AdminUniversity = {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  active: boolean;
  branches: AdminBranch[];
};

export type AdminTrack = {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  active: boolean;
};

export function CatalogManager({
  universities,
  tracks,
  locale,
  dict,
}: {
  universities: AdminUniversity[];
  tracks: AdminTrack[];
  locale: Locale;
  dict: Dictionary;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // University form
  const [addingUniversity, setAddingUniversity] = useState(false);
  const [editingUniversity, setEditingUniversity] = useState<AdminUniversity | null>(null);
  const [uniNameAr, setUniNameAr] = useState("");
  const [uniNameEn, setUniNameEn] = useState("");
  const [uniSlug, setUniSlug] = useState("");
  const [uniActive, setUniActive] = useState(true);

  // Branch form
  const [addingBranchUniId, setAddingBranchUniId] = useState<string | null>(null);
  const [editingBranch, setEditingBranch] = useState<AdminBranch | null>(null);
  const [branchNameAr, setBranchNameAr] = useState("");
  const [branchNameEn, setBranchNameEn] = useState("");
  const [branchSlug, setBranchSlug] = useState("");
  const [branchActive, setBranchActive] = useState(true);

  // Track form
  const [addingTrack, setAddingTrack] = useState(false);
  const [editingTrack, setEditingTrack] = useState<AdminTrack | null>(null);
  const [trackNameAr, setTrackNameAr] = useState("");
  const [trackNameEn, setTrackNameEn] = useState("");
  const [trackSlug, setTrackSlug] = useState("");
  const [trackActive, setTrackActive] = useState(true);

  /* ──────── University Handlers ──────── */

  const handleSaveUniversity = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const payload = {
      nameAr: uniNameAr.trim(),
      nameEn: uniNameEn.trim(),
      slug: uniSlug.trim(),
      active: uniActive,
    };

    startTransition(async () => {
      try {
        const res = await saveUniversity(payload, editingUniversity?.id);
        if (!res.ok) {
          setErrorMsg(dict.errors.invalid);
          return;
        }
        setAddingUniversity(false);
        setEditingUniversity(null);
        setUniNameAr("");
        setUniNameEn("");
        setUniSlug("");
        router.refresh();
      } catch {
        setErrorMsg(dict.errors.server);
      }
    });
  };

  /* ──────── Branch Handlers ──────── */

  const handleSaveBranch = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const universityId = editingBranch ? editingBranch.universityId : addingBranchUniId;
    if (!universityId) return;

    const payload = {
      universityId,
      nameAr: branchNameAr.trim(),
      nameEn: branchNameEn.trim(),
      slug: branchSlug.trim(),
      active: branchActive,
    };

    startTransition(async () => {
      try {
        const res = await saveBranch(payload, editingBranch?.id);
        if (!res.ok) {
          setErrorMsg(dict.errors.invalid);
          return;
        }
        setAddingBranchUniId(null);
        setEditingBranch(null);
        setBranchNameAr("");
        setBranchNameEn("");
        setBranchSlug("");
        router.refresh();
      } catch {
        setErrorMsg(dict.errors.server);
      }
    });
  };

  const handleToggleBranchActive = (branch: AdminBranch) => {
    setErrorMsg(null);
    startTransition(async () => {
      try {
        const res = await saveBranch(
          {
            universityId: branch.universityId,
            nameAr: branch.nameAr,
            nameEn: branch.nameEn,
            slug: branch.slug,
            active: !branch.active,
          },
          branch.id,
        );
        if (!res.ok) {
          setErrorMsg(dict.errors.invalid);
          return;
        }
        router.refresh();
      } catch {
        setErrorMsg(dict.errors.server);
      }
    });
  };

  /* ──────── Track Handlers ──────── */

  const handleSaveTrack = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const payload = {
      nameAr: trackNameAr.trim(),
      nameEn: trackNameEn.trim(),
      slug: trackSlug.trim(),
      active: trackActive,
    };

    startTransition(async () => {
      try {
        const res = await saveTrack(payload, editingTrack?.id);
        if (!res.ok) {
          setErrorMsg(dict.errors.invalid);
          return;
        }
        setAddingTrack(false);
        setEditingTrack(null);
        setTrackNameAr("");
        setTrackNameEn("");
        setTrackSlug("");
        router.refresh();
      } catch {
        setErrorMsg(dict.errors.server);
      }
    });
  };

  const handleToggleTrackActive = (track: AdminTrack) => {
    setErrorMsg(null);
    startTransition(async () => {
      try {
        const res = await saveTrack(
          {
            nameAr: track.nameAr,
            nameEn: track.nameEn,
            slug: track.slug,
            active: !track.active,
          },
          track.id,
        );
        if (!res.ok) {
          setErrorMsg(dict.errors.invalid);
          return;
        }
        router.refresh();
      } catch {
        setErrorMsg(dict.errors.server);
      }
    });
  };

  return (
    <div className="flex flex-col gap-8">
      {errorMsg && (
        <div
          role="alert"
          className="rounded-[var(--radius-card)] border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-300"
        >
          {errorMsg}
        </div>
      )}

      {/* ──────── Universities & Branches Section ──────── */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-ink text-xl font-bold">{dict.admin.catalog.universities}</h2>
          <button
            type="button"
            onClick={() => {
              setAddingUniversity(true);
              setEditingUniversity(null);
              setUniNameAr("");
              setUniNameEn("");
              setUniSlug("");
              setUniActive(true);
            }}
            className="bg-primary text-primary-ink min-h-[40px] rounded-[var(--radius-control)] px-4 text-xs font-bold"
          >
            + {dict.admin.catalog.addUniversity}
          </button>
        </div>

        {/* Add / Edit University Form */}
        {(addingUniversity || editingUniversity) && (
          <form
            onSubmit={handleSaveUniversity}
            className="border-line bg-surface rounded-[var(--radius-card)] border p-5 shadow-sm"
          >
            <h3 className="text-ink text-sm font-bold">
              {editingUniversity ? dict.admin.catalog.editUniversity : dict.admin.catalog.addUniversity}
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                value={uniNameAr}
                onChange={(e) => setUniNameAr(e.target.value)}
                placeholder={dict.admin.catalog.nameAr}
                className="border-line bg-surface text-ink min-h-[40px] rounded-[var(--radius-control)] border px-3 text-xs"
              />
              <input
                type="text"
                required
                value={uniNameEn}
                onChange={(e) => setUniNameEn(e.target.value)}
                placeholder={dict.admin.catalog.nameEn}
                className="border-line bg-surface text-ink min-h-[40px] rounded-[var(--radius-control)] border px-3 text-xs"
              />
              <input
                type="text"
                required
                value={uniSlug}
                onChange={(e) => setUniSlug(e.target.value)}
                placeholder={dict.admin.catalog.slug}
                dir="ltr"
                className="border-line bg-surface text-ink min-h-[40px] rounded-[var(--radius-control)] border px-3 text-xs"
              />
            </div>
            <div className="mt-3 flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={uniActive}
                  onChange={(e) => setUniActive(e.target.checked)}
                  className="text-primary size-4 rounded"
                />
                <span className="text-ink font-semibold">{dict.admin.catalog.active}</span>
              </label>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={isPending}
                  className="bg-primary text-primary-ink min-h-[38px] rounded-[var(--radius-control)] px-4 text-xs font-bold"
                >
                  {isPending ? dict.admin.catalog.saving : dict.admin.catalog.save}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddingUniversity(false);
                    setEditingUniversity(null);
                  }}
                  className="border-line hover:bg-surface-2 text-ink min-h-[38px] rounded-[var(--radius-control)] border px-3 text-xs"
                >
                  {dict.admin.cancel}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* University List */}
        <div className="flex flex-col gap-4">
          {universities.map((uni) => (
            <div
              key={uni.id}
              data-testid="university-card"
              className="border-line bg-surface flex flex-col gap-4 rounded-[var(--radius-card)] border p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <h3 className="font-display text-ink text-base font-bold">
                    {locale === "ar" ? uni.nameAr : uni.nameEn}
                  </h3>
                  <span className="text-muted font-mono text-xs">({uni.slug})</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      uni.active ? "bg-green-100 text-green-800" : "bg-surface-2 text-muted"
                    }`}
                  >
                    {uni.active ? dict.admin.catalog.active : dict.admin.catalog.inactive}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingUniversity(uni);
                      setAddingUniversity(false);
                      setUniNameAr(uni.nameAr);
                      setUniNameEn(uni.nameEn);
                      setUniSlug(uni.slug);
                      setUniActive(uni.active);
                    }}
                    className="border-line hover:bg-surface-2 text-ink inline-flex min-h-[34px] items-center rounded-[var(--radius-control)] border px-3 text-xs font-medium"
                  >
                    {dict.admin.catalog.editUniversity}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingBranchUniId(uni.id);
                      setEditingBranch(null);
                      setBranchNameAr("");
                      setBranchNameEn("");
                      setBranchSlug("");
                      setBranchActive(true);
                    }}
                    className="bg-primary text-primary-ink inline-flex min-h-[34px] items-center rounded-[var(--radius-control)] px-3 text-xs font-bold"
                  >
                    + {dict.admin.catalog.addBranch}
                  </button>
                </div>
              </div>

              {/* Add / Edit Branch Form */}
              {(addingBranchUniId === uni.id || (editingBranch && editingBranch.universityId === uni.id)) && (
                <form
                  onSubmit={handleSaveBranch}
                  className="border-line bg-surface-2 rounded-[var(--radius-control)] border p-4"
                >
                  <h4 className="text-ink text-xs font-bold">
                    {editingBranch ? dict.admin.catalog.editBranch : dict.admin.catalog.addBranch}
                  </h4>
                  <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <input
                      type="text"
                      required
                      value={branchNameAr}
                      onChange={(e) => setBranchNameAr(e.target.value)}
                      placeholder={dict.admin.catalog.nameAr}
                      className="border-line bg-surface text-ink min-h-[38px] rounded-[var(--radius-control)] border px-3 text-xs"
                    />
                    <input
                      type="text"
                      required
                      value={branchNameEn}
                      onChange={(e) => setBranchNameEn(e.target.value)}
                      placeholder={dict.admin.catalog.nameEn}
                      className="border-line bg-surface text-ink min-h-[38px] rounded-[var(--radius-control)] border px-3 text-xs"
                    />
                    <input
                      type="text"
                      required
                      value={branchSlug}
                      onChange={(e) => setBranchSlug(e.target.value)}
                      placeholder={dict.admin.catalog.slug}
                      dir="ltr"
                      className="border-line bg-surface text-ink min-h-[38px] rounded-[var(--radius-control)] border px-3 text-xs"
                    />
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={branchActive}
                        onChange={(e) => setBranchActive(e.target.checked)}
                        className="text-primary size-4 rounded"
                      />
                      <span className="text-ink font-semibold">{dict.admin.catalog.active}</span>
                    </label>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={isPending}
                        className="bg-primary text-primary-ink min-h-[36px] rounded-[var(--radius-control)] px-4 text-xs font-bold"
                      >
                        {dict.admin.catalog.save}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingBranchUniId(null);
                          setEditingBranch(null);
                        }}
                        className="border-line hover:bg-surface text-ink min-h-[36px] rounded-[var(--radius-control)] border px-3 text-xs"
                      >
                        {dict.admin.cancel}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* Branches List */}
              <div className="flex flex-col gap-2">
                <span className="text-muted text-xs font-bold tracking-wider uppercase">
                  {dict.admin.catalog.branches} ({uni.branches.length})
                </span>
                {uni.branches.length === 0 ? (
                  <p className="text-muted py-2 text-xs">{dict.admin.catalog.noBranches}</p>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                    {uni.branches.map((b) => (
                      <div
                        key={b.id}
                        className="border-line bg-surface-2 flex items-center justify-between rounded-[var(--radius-control)] border p-2.5 text-xs"
                      >
                        <div className="flex flex-col">
                          <span className="text-ink font-bold">{locale === "ar" ? b.nameAr : b.nameEn}</span>
                          <span className="text-muted font-mono text-[10px]">{b.slug}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBranch(b);
                              setAddingBranchUniId(null);
                              setBranchNameAr(b.nameAr);
                              setBranchNameEn(b.nameEn);
                              setBranchSlug(b.slug);
                              setBranchActive(b.active);
                            }}
                            className="border-line hover:bg-surface text-ink rounded border px-2 py-1 text-[11px] font-medium"
                          >
                            {dict.admin.catalog.editBranch}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleBranchActive(b)}
                            className={`rounded border px-2 py-1 text-[11px] font-bold ${
                              b.active
                                ? "border-amber-200 text-amber-700 hover:bg-amber-50"
                                : "border-green-200 text-green-700 hover:bg-green-50"
                            }`}
                          >
                            {b.active ? dict.admin.catalog.deactivate : dict.admin.catalog.activate}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ──────── Tracks Section ──────── */}
      <div className="flex flex-col gap-4 border-t border-[var(--color-line)] pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-ink text-xl font-bold">{dict.admin.catalog.tracks}</h2>
          <button
            type="button"
            onClick={() => {
              setAddingTrack(true);
              setEditingTrack(null);
              setTrackNameAr("");
              setTrackNameEn("");
              setTrackSlug("");
              setTrackActive(true);
            }}
            className="bg-primary text-primary-ink min-h-[40px] rounded-[var(--radius-control)] px-4 text-xs font-bold"
          >
            + {dict.admin.catalog.addTrack}
          </button>
        </div>

        {/* Add / Edit Track Form */}
        {(addingTrack || editingTrack) && (
          <form
            onSubmit={handleSaveTrack}
            className="border-line bg-surface rounded-[var(--radius-card)] border p-5 shadow-sm"
          >
            <h3 className="text-ink text-sm font-bold">
              {editingTrack ? dict.admin.catalog.editTrack : dict.admin.catalog.addTrack}
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                value={trackNameAr}
                onChange={(e) => setTrackNameAr(e.target.value)}
                placeholder={dict.admin.catalog.nameAr}
                className="border-line bg-surface text-ink min-h-[40px] rounded-[var(--radius-control)] border px-3 text-xs"
              />
              <input
                type="text"
                required
                value={trackNameEn}
                onChange={(e) => setTrackNameEn(e.target.value)}
                placeholder={dict.admin.catalog.nameEn}
                className="border-line bg-surface text-ink min-h-[40px] rounded-[var(--radius-control)] border px-3 text-xs"
              />
              <input
                type="text"
                required
                value={trackSlug}
                onChange={(e) => setTrackSlug(e.target.value)}
                placeholder={dict.admin.catalog.slug}
                dir="ltr"
                className="border-line bg-surface text-ink min-h-[40px] rounded-[var(--radius-control)] border px-3 text-xs"
              />
            </div>
            <div className="mt-3 flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={trackActive}
                  onChange={(e) => setTrackActive(e.target.checked)}
                  className="text-primary size-4 rounded"
                />
                <span className="text-ink font-semibold">{dict.admin.catalog.active}</span>
              </label>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={isPending}
                  className="bg-primary text-primary-ink min-h-[38px] rounded-[var(--radius-control)] px-4 text-xs font-bold"
                >
                  {dict.admin.catalog.save}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddingTrack(false);
                    setEditingTrack(null);
                  }}
                  className="border-line hover:bg-surface-2 text-ink min-h-[38px] rounded-[var(--radius-control)] border px-3 text-xs"
                >
                  {dict.admin.cancel}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Tracks List */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {tracks.map((t) => (
            <div
              key={t.id}
              className="border-line bg-surface flex items-center justify-between rounded-[var(--radius-card)] border p-4 text-sm"
            >
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="text-ink font-bold">{locale === "ar" ? t.nameAr : t.nameEn}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      t.active ? "bg-green-100 text-green-800" : "bg-surface-2 text-muted"
                    }`}
                  >
                    {t.active ? dict.admin.catalog.active : dict.admin.catalog.inactive}
                  </span>
                </div>
                <span className="text-muted font-mono text-xs">{t.slug}</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingTrack(t);
                    setAddingTrack(false);
                    setTrackNameAr(t.nameAr);
                    setTrackNameEn(t.nameEn);
                    setTrackSlug(t.slug);
                    setTrackActive(t.active);
                  }}
                  className="border-line hover:bg-surface-2 text-ink rounded-[var(--radius-control)] border px-3 py-1.5 text-xs font-medium"
                >
                  {dict.admin.catalog.editTrack}
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleTrackActive(t)}
                  className={`rounded-[var(--radius-control)] border px-3 py-1.5 text-xs font-bold ${
                    t.active
                      ? "border-amber-200 text-amber-700 hover:bg-amber-50"
                      : "border-green-200 text-green-700 hover:bg-green-50"
                  }`}
                >
                  {t.active ? dict.admin.catalog.deactivate : dict.admin.catalog.activate}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
