import type { AssessmentInput } from "@/server/modules/assessments/dto/assessments.dto";
import type { AttemptRow, QuestionRow } from "@/server/modules/assessments/repository/assessments.repository";

type Graded = { results: { questionId: string; correct: boolean }[] };

/** Assessment input → columns; attempt + questions → the student's result page. */
export const assessmentsMapper = {
  toValues(data: AssessmentInput) {
    return {
      ...data,
      lessonId: data.lessonId ?? null,
      timeLimitSec: data.timeLimitSec ?? null,
      maxAttempts: data.maxAttempts ?? null,
      opensAt: data.opensAt ?? null,
      closesAt: data.closesAt ?? null,
      maxScore: data.maxScore ?? null,
    };
  },

  /** Answers and explanations only when `reveal` (the assessment's show-answers policy). */
  toResultQuestions(t: AttemptRow, qs: QuestionRow[], g: Graded, reveal: boolean) {
    const byId = new Map(qs.map((q) => [q.id, q]));
    return t.questionOrder.map((id) => {
      const q = byId.get(id)!;
      const r = g.results.find((x) => x.questionId === id)!;
      return {
        id,
        type: q.type,
        promptEn: q.promptEn,
        promptAr: q.promptAr,
        data: q.data,
        response: t.responses[id] ?? null,
        correct: r.correct,
        explanationAr: reveal ? q.explanationAr : null,
        answer: reveal ? q.answer : null,
      };
    });
  },
};
