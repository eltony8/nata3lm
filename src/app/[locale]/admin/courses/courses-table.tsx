"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import {
  removeCourseStaff,
  setCourseStaff,
  setCourseStatus,
} from "@/server/modules/catalog/controller/catalog.controller";
import { getCourseStaffList, lookupUserByEmail } from "./actions";

export type AdminCourseItem = {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  kind: string;
  status: "draft" | "in_review" | "published" | "archived";
  updatedAt: Date | string;
};

export type StaffMember = {
  courseId: string;
  userId: string;
  role: "teacher" | "assistant";
  revenueShareBps: number | null;
};

export function AdminCoursesTable({
  courses,
  canSetRevenueShare,
  locale,
  dict,
}: {
  courses: AdminCourseItem[];
  canSetRevenueShare: boolean;
  locale: Locale;
  dict: Dictionary;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Staff panel state
  const [activeStaffCourseId, setActiveStaffCourseId] = useState<string | null>(null);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);

  // Add staff inputs
  const [lookupEmail, setLookupEmail] = useState("");
  const [foundUser, setFoundUser] = useState<{ id: string; name: string; email: string } | null>(null);
  const [staffRole, setStaffRole] = useState<"teacher" | "assistant">("teacher");
  const [revenueSharePercent, setRevenueSharePercent] = useState<number>(40);
  const [staffMsg, setStaffMsg] = useState<string | null>(null);

  const handleOpenStaff = async (courseId: string) => {
    if (activeStaffCourseId === courseId) {
      setActiveStaffCourseId(null);
      return;
    }
    setActiveStaffCourseId(courseId);
    setFoundUser(null);
    setLookupEmail("");
    setStaffMsg(null);
    setLoadingStaff(true);
    try {
      const list = await getCourseStaffList(courseId);
      setStaffList(list as StaffMember[]);
    } finally {
      setLoadingStaff(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffMsg(null);
    const trimmed = lookupEmail.trim();
    if (!trimmed) return;
    const user = await lookupUserByEmail(trimmed);
    if (!user) {
      setStaffMsg(dict.admin.courses.userNotFound);
      setFoundUser(null);
    } else {
      setFoundUser(user);
    }
  };

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStaffCourseId || !foundUser) return;
    setStaffMsg(null);

    const revenueShareBps =
      canSetRevenueShare && staffRole === "teacher" ? Math.round(Number(revenueSharePercent) * 100) : 0;

    startTransition(async () => {
      try {
        const res = await setCourseStaff(activeStaffCourseId, {
          userId: foundUser.id,
          role: staffRole,
          revenueShareBps,
        });
        if (!res.ok) {
          const errKey = res.error.startsWith("course.") ? res.error.slice(7) : res.error;
          const msg =
            (dict.errors.course as Record<string, string>)[errKey] ||
            (dict.errors as unknown as Record<string, string>)[res.error] ||
            dict.errors.invalid;
          setStaffMsg(msg);
          return;
        }
        // Refresh staff list
        const updated = await getCourseStaffList(activeStaffCourseId);
        setStaffList(updated as StaffMember[]);
        setFoundUser(null);
        setLookupEmail("");
      } catch {
        setStaffMsg(dict.errors.server);
      }
    });
  };

  const handleRemoveStaff = (userId: string) => {
    if (!activeStaffCourseId) return;
    if (!window.confirm(dict.admin.courses.removeStaffConfirm)) return;
    setStaffMsg(null);

    startTransition(async () => {
      try {
        const res = await removeCourseStaff(activeStaffCourseId, userId);
        if (!res.ok) {
          setStaffMsg(dict.errors.invalid);
          return;
        }
        const updated = await getCourseStaffList(activeStaffCourseId);
        setStaffList(updated as StaffMember[]);
      } catch {
        setStaffMsg(dict.errors.server);
      }
    });
  };

  const handleStatusChange = (courseId: string, status: "archived" | "draft") => {
    const confirmMsg = status === "archived" ? dict.admin.courses.archiveConfirm : dict.admin.courses.restoreConfirm;
    if (!window.confirm(confirmMsg)) return;
    setErrorMsg(null);

    startTransition(async () => {
      try {
        const res = await setCourseStatus(courseId, status);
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
    <div className="flex flex-col gap-6">
      {errorMsg && (
        <div
          role="alert"
          className="rounded-[var(--radius-card)] border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-300"
        >
          {errorMsg}
        </div>
      )}

      {courses.length === 0 ? (
        <div className="border-line bg-surface rounded-[var(--radius-card)] border p-12 text-center text-sm">
          <p className="text-muted">{dict.teach.noCourses}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="bg-surface overflow-x-auto rounded-[var(--radius-card)] border border-[var(--color-line)]">
            <table className="w-full text-start text-sm">
              <thead className="border-line bg-surface-2 text-muted border-b text-xs tracking-wider uppercase">
                <tr>
                  <th className="px-4 py-3 text-start font-bold">{dict.admin.reviews.course}</th>
                  <th className="px-4 py-3 text-start font-bold">{dict.teach.kind}</th>
                  <th className="px-4 py-3 text-start font-bold">{dict.admin.courses.status}</th>
                  <th className="px-4 py-3 text-end font-bold">{dict.admin.table.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-line divide-y">
                {courses.map((c) => (
                  <tr key={c.id} className="hover:bg-surface-2/50 transition-colors">
                    <td className="text-ink px-4 py-4 font-bold">
                      <div>{locale === "ar" ? c.titleAr : c.titleEn}</div>
                      <div className="text-muted font-mono text-xs font-normal">{c.slug}</div>
                    </td>
                    <td className="text-muted px-4 py-4 text-xs whitespace-nowrap">
                      {c.kind === "university_subject"
                        ? dict.teach.kindUniversity
                        : c.kind === "track_course"
                          ? dict.teach.kindTrack
                          : dict.teach.kindGeneral}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          c.status === "draft"
                            ? "bg-surface-2 text-muted"
                            : c.status === "in_review"
                              ? "bg-signal-soft text-signal-ink"
                              : c.status === "published"
                                ? "bg-primary-soft text-primary"
                                : "bg-surface-2 text-muted"
                        }`}
                      >
                        {dict.teach[
                          c.status === "draft"
                            ? "statusDraft"
                            : c.status === "in_review"
                              ? "statusInReview"
                              : c.status === "published"
                                ? "statusPublished"
                                : "statusArchived"
                        ] || c.status}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-end whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          href={`/${locale}/teach/courses/${c.id}`}
                          className="border-line hover:bg-surface-2 text-ink inline-flex min-h-[34px] items-center rounded-[var(--radius-control)] border px-3 text-xs font-semibold no-underline"
                        >
                          {dict.admin.courses.editCourse}
                        </Link>

                        <button
                          type="button"
                          onClick={() => handleOpenStaff(c.id)}
                          className={`inline-flex min-h-[34px] items-center rounded-[var(--radius-control)] border px-3 text-xs font-semibold transition-colors ${
                            activeStaffCourseId === c.id
                              ? "border-primary bg-primary-soft text-primary"
                              : "border-line hover:bg-surface-2 text-ink"
                          }`}
                        >
                          {dict.admin.courses.viewStaff}
                        </button>

                        {c.status === "published" && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(c.id, "archived")}
                            className="border-line hover:bg-surface-2 text-muted inline-flex min-h-[34px] items-center rounded-[var(--radius-control)] border px-3 text-xs font-medium"
                          >
                            {dict.admin.courses.archive}
                          </button>
                        )}

                        {c.status === "archived" && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(c.id, "draft")}
                            className="border-line hover:bg-surface-2 text-primary inline-flex min-h-[34px] items-center rounded-[var(--radius-control)] border px-3 text-xs font-medium"
                          >
                            {dict.admin.courses.restore}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Active Course Staff Panel */}
          {activeStaffCourseId && (
            <div className="border-line bg-surface rounded-[var(--radius-card)] border p-5 shadow-sm sm:p-6">
              <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-4">
                <div>
                  <h3 className="font-display text-ink text-lg font-bold">{dict.admin.courses.staffTitle}</h3>
                  <p className="text-muted text-xs">{dict.admin.courses.staffDesc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveStaffCourseId(null)}
                  className="border-line hover:bg-surface-2 text-ink inline-flex min-h-[34px] items-center rounded-[var(--radius-control)] border px-3 text-xs font-semibold"
                >
                  {dict.admin.courses.close}
                </button>
              </div>

              {staffMsg && (
                <div className="mt-4 rounded-[var(--radius-card)] border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-300">
                  {staffMsg}
                </div>
              )}

              {/* Staff List */}
              <div className="mt-4">
                {loadingStaff ? (
                  <p className="text-muted py-4 text-xs">Loading staff...</p>
                ) : staffList.length === 0 ? (
                  <p className="text-muted py-4 text-xs">{dict.admin.courses.noStaff}</p>
                ) : (
                  <div className="divide-line divide-y border-b border-[var(--color-line)]">
                    {staffList.map((member) => (
                      <div
                        key={member.userId}
                        data-testid="staff-member"
                        className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-ink font-mono text-xs font-semibold">{member.userId}</span>
                          <span className="bg-surface-2 text-muted rounded-full px-2.5 py-0.5 text-xs font-bold">
                            {member.role === "teacher"
                              ? dict.admin.courses.roleTeacher
                              : dict.admin.courses.roleAssistant}
                          </span>
                          {member.revenueShareBps !== null && (
                            <span className="text-primary text-xs font-bold">{member.revenueShareBps / 100}%</span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveStaff(member.userId)}
                          className="text-xs font-semibold text-red-600 hover:text-red-700"
                        >
                          {dict.admin.courses.removeStaff}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Add Staff Section */}
              <div className="mt-5 border-t border-[var(--color-line)] pt-4">
                <h4 className="text-ink text-sm font-bold">{dict.admin.courses.addStaff}</h4>

                {/* Lookup user by email */}
                {!foundUser ? (
                  <form onSubmit={handleLookup} className="mt-3 flex flex-wrap items-center gap-2">
                    <input
                      type="email"
                      required
                      value={lookupEmail}
                      onChange={(e) => setLookupEmail(e.target.value)}
                      placeholder={dict.admin.courses.lookupEmail}
                      className="border-line bg-surface text-ink focus:border-primary min-h-[40px] min-w-[200px] flex-1 rounded-[var(--radius-control)] border px-3 text-xs"
                    />
                    <button
                      type="submit"
                      className="bg-primary text-primary-ink min-h-[40px] rounded-[var(--radius-control)] px-4 text-xs font-bold"
                    >
                      {dict.admin.courses.lookupButton}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleAddStaff} className="mt-3 flex flex-col gap-3">
                    <div className="border-line bg-surface-2 flex items-center justify-between rounded-[var(--radius-control)] border p-3 text-xs">
                      <div>
                        <span className="text-ink font-bold">{foundUser.name}</span>
                        <span className="text-muted ms-2 font-mono">({foundUser.email})</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFoundUser(null)}
                        className="text-muted hover:text-ink text-xs font-semibold"
                      >
                        {dict.admin.cancel}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="staff-role" className="text-ink text-xs font-bold">
                          {dict.admin.courses.role}
                        </label>
                        <select
                          id="staff-role"
                          value={staffRole}
                          onChange={(e) => setStaffRole(e.target.value as typeof staffRole)}
                          className="border-line bg-surface text-ink min-h-[40px] rounded-[var(--radius-control)] border px-2.5 text-xs"
                        >
                          <option value="teacher">{dict.admin.courses.roleTeacher}</option>
                          <option value="assistant">{dict.admin.courses.roleAssistant}</option>
                        </select>
                      </div>

                      {/* Revenue share %: ONLY visible when canSetRevenueShare is true and role is teacher */}
                      {canSetRevenueShare && staffRole === "teacher" && (
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="staff-share" className="text-ink text-xs font-bold">
                            {dict.admin.courses.revenueShare}
                          </label>
                          <input
                            id="staff-share"
                            type="number"
                            min={0}
                            max={100}
                            value={revenueSharePercent}
                            onChange={(e) => setRevenueSharePercent(Number(e.target.value))}
                            placeholder="e.g. 40"
                            className="border-line bg-surface text-ink min-h-[40px] rounded-[var(--radius-control)] border px-3 text-xs"
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        type="submit"
                        disabled={isPending}
                        className="bg-primary text-primary-ink min-h-[40px] rounded-[var(--radius-control)] px-5 text-xs font-bold"
                      >
                        {isPending ? dict.teach.saving : dict.admin.courses.saveStaff}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
