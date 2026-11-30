import "server-only";
import { db } from "@/server/db/client";
import type { CurrentUser } from "@/server/auth/session";
import * as svc from "@/server/modules/assessments/service/assessments.service";
import * as bankSvc from "@/server/modules/assessments/service/question-bank.service";

/** Request-time reads (session); render inside <Suspense>. */
export const loadCourseAssessments = (user: CurrentUser, courseId: string) =>
  svc.listCourseAssessments(db(), user, courseId);
export const loadAttemptResult = (user: CurrentUser, attemptId: string) => svc.getAttemptResult(db(), user, attemptId);
export const loadAssessmentEditor = (user: CurrentUser, assessmentId: string) =>
  svc.getAssessmentForEditor(db(), user, assessmentId);
export const loadGradingQueue = (user: CurrentUser) => svc.listSubmissionsToGrade(db(), user);
export const loadSubmissionFileUrl = (user: CurrentUser, submissionId: string) =>
  svc.getSubmissionFileUrl(db(), user, submissionId);
export const loadAssessmentOverview = (user: CurrentUser, assessmentId: string) =>
  svc.getAssessmentOverview(db(), user, assessmentId);
export const loadAttemptForRunner = (user: CurrentUser, attemptId: string) =>
  svc.getAttemptForRunner(db(), user, attemptId);
export const loadAssessmentsForAuthor = (user: CurrentUser, courseId: string) =>
  svc.listAssessmentsForAuthor(db(), user, courseId);
export const loadEssayResponses = (user: CurrentUser, assessmentId: string) =>
  svc.listEssayResponsesForAssessment(db(), user, assessmentId);
export const loadMyQuestionBanks = (user: CurrentUser) => bankSvc.listMyBanks(db(), user);
export const loadQuestionBankDetail = (user: CurrentUser, bankId: string) => bankSvc.getBankDetail(db(), user, bankId);
export const loadLinkableCoursesForBank = (user: CurrentUser) => bankSvc.listLinkableCourses(db(), user);
