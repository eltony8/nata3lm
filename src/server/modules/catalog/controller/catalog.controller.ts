"use server";

import { updateTag } from "next/cache";
import { db } from "@/server/db/client";
import { getCurrentUser, type CurrentUser } from "@/server/auth/session";
import { CATALOG_TAG } from "@/server/modules/catalog/controller/catalog.queries";
import { upsertBranch, upsertTrack, upsertUniversity } from "@/server/modules/catalog/service/catalog-admin.service";
import * as courses from "@/server/modules/catalog/service/courses.service";
import { toActionError, type ActionResult } from "@/server/common/action-result";

/**
 * Catalog actions for the teacher/admin dashboards. Permissions and state rules are enforced
 * in the services; every successful change refreshes the public catalog cache.
 */
async function run<T>(fn: (actor: CurrentUser) => Promise<T>): Promise<ActionResult<T>> {
  const actor = await getCurrentUser();
  if (!actor) return { ok: false, error: "unauthenticated" };
  try {
    const data = await fn(actor);
    updateTag(CATALOG_TAG);
    return { ok: true, data };
  } catch (error) {
    return toActionError(error);
  }
}

const id = (v: unknown) => String(v);

/* Universities, branches, tracks */
export const saveUniversity = async (input: unknown, universityId?: string) =>
  run((a) => upsertUniversity(db(), a, input, universityId && id(universityId)).then((r) => ({ id: r.id })));
export const saveBranch = async (input: unknown, branchId?: string) =>
  run((a) => upsertBranch(db(), a, input, branchId && id(branchId)).then((r) => ({ id: r.id })));
export const saveTrack = async (input: unknown, trackId?: string) =>
  run((a) => upsertTrack(db(), a, input, trackId && id(trackId)).then((r) => ({ id: r.id })));

/* Courses */
export const createCourse = async (input: unknown) =>
  run((a) => courses.createCourse(db(), a, input).then((c) => ({ id: c.id, slug: c.slug })));
export const updateCourse = async (courseId: string, input: unknown) =>
  run((a) => courses.updateCourse(db(), a, id(courseId), input).then((c) => ({ id: c.id, slug: c.slug })));
export const setCourseStaff = async (courseId: string, input: unknown) =>
  run((a) => courses.setCourseStaff(db(), a, id(courseId), input));
export const removeCourseStaff = async (courseId: string, userId: string) =>
  run((a) => courses.removeCourseStaff(db(), a, id(courseId), id(userId)));

/* Structure */
export const addUnit = async (courseId: string, input: unknown) =>
  run((a) => courses.addUnit(db(), a, id(courseId), input).then((u) => ({ id: u.id })));
export const updateUnit = async (unitId: string, input: unknown) =>
  run((a) => courses.updateUnit(db(), a, id(unitId), input).then(() => undefined));
export const deleteUnit = async (unitId: string) => run((a) => courses.deleteUnit(db(), a, id(unitId)));
export const reorderUnits = async (courseId: string, orderedIds: unknown) =>
  run((a) => courses.reorderUnits(db(), a, id(courseId), orderedIds));
export const addLesson = async (unitId: string, input: unknown) =>
  run((a) => courses.addLesson(db(), a, id(unitId), input).then((l) => ({ id: l.id })));
export const updateLesson = async (lessonId: string, input: unknown) =>
  run((a) => courses.updateLesson(db(), a, id(lessonId), input).then(() => undefined));
export const deleteLesson = async (lessonId: string) => run((a) => courses.deleteLesson(db(), a, id(lessonId)));
export const arrangeLessons = async (courseId: string, layout: unknown) =>
  run((a) => courses.arrangeLessons(db(), a, id(courseId), layout));

/* Review */
export const submitForReview = async (courseId: string, note?: string) =>
  run((a) => courses.submitForReview(db(), a, id(courseId), note));
export const decideReview = async (courseId: string, decision: "approved" | "changes_requested", note?: string) =>
  run((a) => courses.decideReview(db(), a, id(courseId), decision, note));
export const setCourseStatus = async (courseId: string, status: "archived" | "draft") =>
  run((a) => courses.setCourseStatus(db(), a, id(courseId), status));
