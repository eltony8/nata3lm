"use server";

import { db } from "@/server/db/client";
import { getCurrentUser, type CurrentUser } from "@/server/auth/session";
import * as svc from "@/server/modules/assessments/service/assessments.service";
import * as bankSvc from "@/server/modules/assessments/service/question-bank.service";
import { toActionError, type ActionResult } from "@/server/common/action-result";

/** Assessment actions: authoring (teachers/admins), attempts and assignments (students), grading (staff). */
async function run<T>(fn: (actor: CurrentUser) => Promise<T>): Promise<ActionResult<T>> {
  const actor = await getCurrentUser();
  if (!actor) return { ok: false, error: "unauthenticated" };
  try {
    return { ok: true, data: await fn(actor) };
  } catch (error) {
    return toActionError(error);
  }
}

/* Authoring */
export const saveAssessmentAction = async (input: unknown, id?: string) =>
  run((a) => svc.saveAssessment(db(), a, input, id).then((r) => ({ id: r.id })));
export const saveQuestionAction = async (assessmentId: string, input: unknown, questionId?: string) =>
  run((a) => svc.saveQuestion(db(), a, String(assessmentId), input, questionId));
export const deleteQuestionAction = async (questionId: string) =>
  run((a) => svc.deleteQuestion(db(), a, String(questionId)));

/* Students */
export const startAttemptAction = async (assessmentId: string) =>
  run((a) => svc.startAttempt(db(), a, String(assessmentId)));
export const saveResponsesAction = async (attemptId: string, responses: unknown) =>
  run((a) => svc.saveResponses(db(), a, String(attemptId), responses));
export const submitAttemptAction = async (attemptId: string, responses?: unknown) =>
  run((a) => svc.submitAttempt(db(), a, String(attemptId), responses));
export const submitAssignmentAction = async (assessmentId: string, input: unknown) =>
  run((a) => svc.submitAssignment(db(), a, String(assessmentId), input));

/* Grading */
export const gradeSubmissionAction = async (submissionId: string, input: unknown) =>
  run((a) => svc.gradeSubmission(db(), a, String(submissionId), input));
/** Signed (10 min) link to a submission's file, for its student or the course's graders. */
export const submissionFileUrlAction = async (submissionId: string) =>
  run((a) => svc.getSubmissionFileUrl(db(), a, String(submissionId)));
export const gradeEssayResponseAction = async (attemptId: string, questionId: string, input: unknown) =>
  run((a) => svc.gradeEssayResponse(db(), a, String(attemptId), String(questionId), input));
export const attemptEssayFileUrlAction = async (attemptId: string, fileId: string) =>
  run((a) => svc.getAttemptEssayFileUrl(db(), a, String(attemptId), String(fileId)));

/* Question Banks */
export const saveQuestionBankAction = async (input: unknown, bankId?: string) =>
  run((a) => bankSvc.saveBank(db(), a, input, bankId).then((r) => ({ id: r.id })));
export const deleteQuestionBankAction = async (bankId: string) =>
  run((a) => bankSvc.deleteBank(db(), a, String(bankId)));
export const saveBankItemAction = async (bankId: string, input: unknown, itemId?: string) =>
  run((a) => bankSvc.saveBankItem(db(), a, String(bankId), input, itemId));
export const deleteBankItemAction = async (itemId: string) =>
  run((a) => bankSvc.deleteBankItem(db(), a, String(itemId)));
export const importBankItemsAction = async (bankId: string, items: unknown[]) =>
  run((a) => bankSvc.importBankItems(db(), a, String(bankId), items));
export const importQuestionsToAssessmentAction = async (assessmentId: string, items: unknown[]) =>
  run((a) => bankSvc.importQuestionsToAssessment(db(), a, String(assessmentId), items));
export const addBankItemsToAssessmentAction = async (assessmentId: string, itemIds: string[]) =>
  run((a) => bankSvc.addBankItemsToAssessment(db(), a, String(assessmentId), { itemIds }));
export const listMyQuestionBanksAction = async () => run((a) => bankSvc.listMyBanks(db(), a));
