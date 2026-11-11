import "server-only";
import { db } from "@/server/db/client";
import type { CurrentUser } from "@/server/auth/session";
import * as svc from "@/server/services/assessments";

/** Request-time reads (session); render inside <Suspense>. */
export const loadCourseAssessments = (user: CurrentUser, courseId: string) =>
  svc.listCourseAssessments(db(), user, courseId);
export const loadAttemptResult = (user: CurrentUser, attemptId: string) => svc.getAttemptResult(db(), user, attemptId);
export const loadAssessmentEditor = (user: CurrentUser, assessmentId: string) =>
  svc.getAssessmentForEditor(db(), user, assessmentId);
export const loadGradingQueue = (user: CurrentUser) => svc.listSubmissionsToGrade(db(), user);
export const loadSubmissionFileUrl = (user: CurrentUser, submissionId: string) =>
  svc.getSubmissionFileUrl(db(), user, submissionId);
