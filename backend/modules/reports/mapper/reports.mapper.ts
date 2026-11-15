import { isCorrect, type QuestionType } from "@shared/quiz";
import type { DashboardCharts, MissedQuestionDto } from "@/server/modules/reports/dto/reports.dto";
import type { reportsRepository } from "@/server/modules/reports/repository/reports.repository";

type R<F extends (...a: never[]) => unknown> = Awaited<ReturnType<F>>;
type QuestionRow = R<typeof reportsRepository.questionsOf>[number];
type ResponseRow = R<typeof reportsRepository.submittedResponses>[number];

/** Report rows → what the dashboards show. */
export const reportsMapper = {
  /** Last `months` calendar months as "YYYY-MM", oldest first (UTC). */
  lastMonths(now: Date, months: number) {
    const out: string[] = [];
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      out.push(d.toISOString().slice(0, 7));
    }
    return out;
  },

  toCharts(
    months: string[],
    rows: { byUni: { nameAr: string; nameEn: string; n: number }[]; byMonth: { month: string; n: number }[] },
  ): DashboardCharts {
    return {
      byUniversity: rows.byUni.map((r) => ({ nameAr: r.nameAr, nameEn: r.nameEn, n: Number(r.n) })),
      byMonth: months.map((m) => ({ month: m, n: Number(rows.byMonth.find((r) => r.month === m)?.n ?? 0) })),
    };
  },

  /** The 10 questions answered wrong most often (share of submitted attempts that saw them). */
  toMostMissed(qs: QuestionRow[], rows: ResponseRow[]): MissedQuestionDto[] {
    const stats = new Map<string, { seen: number; wrong: number }>();
    const byId = new Map(qs.map((q) => [q.id, q]));
    for (const r of rows) {
      for (const qid of r.order) {
        const q = byId.get(qid);
        if (!q) continue;
        const s = stats.get(qid) ?? { seen: 0, wrong: 0 };
        s.seen++;
        if (!(qid in r.responses) || !isCorrect(q.type as QuestionType, q.answer, r.responses[qid])) s.wrong++;
        stats.set(qid, s);
      }
    }
    return [...stats.entries()]
      .filter(([, s]) => s.seen >= 1)
      .map(([id, s]) => ({
        questionId: id,
        assessmentId: byId.get(id)!.assessmentId,
        promptEn: byId.get(id)!.promptEn,
        seen: s.seen,
        wrong: s.wrong,
        wrongBps: Math.round((s.wrong * 10_000) / s.seen),
      }))
      .sort((a, b) => b.wrongBps - a.wrongBps || b.seen - a.seen)
      .slice(0, 10);
  },
};
