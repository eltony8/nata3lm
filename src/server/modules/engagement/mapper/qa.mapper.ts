import type { QaQuestionDto } from "@/server/modules/engagement/dto/qa.dto";
import type { AnswerWithAuthor, QuestionWithAuthor } from "@/server/modules/engagement/repository/qa.repository";

/** Question + answer rows → the thread a viewer sees (`mine` is relative to the viewer). */
export const qaMapper = {
  toQuestions(qs: QuestionWithAuthor[], answers: AnswerWithAuthor[], viewerId: string): QaQuestionDto[] {
    return qs.map(({ q, authorName }) => ({
      id: q.id,
      body: q.body,
      authorName,
      mine: q.authorId === viewerId,
      hidden: Boolean(q.hiddenAt),
      answered: Boolean(q.answeredAt),
      createdAt: q.createdAt,
      answers: answers
        .filter((r) => r.a.questionId === q.id)
        .map(({ a, authorName: name }) => ({
          id: a.id,
          body: a.body,
          authorName: name,
          byStaff: a.byStaff,
          mine: a.authorId === viewerId,
          hidden: Boolean(a.hiddenAt),
          createdAt: a.createdAt,
        })),
    }));
  },
};
