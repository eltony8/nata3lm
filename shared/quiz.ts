import { z } from "zod";

/**
 * Questions and grading (FR-080). Pure and shared: the server grades exams with it (RULE-023) and
 * the browser uses it for self-checks. `data` is what students see; `answer` is server-only for
 * exams (INV-9).
 */

export const questionTypes = ["single", "multiple", "truefalse", "order", "match", "fill", "essay"] as const;
export type QuestionType = (typeof questionTypes)[number];

const option = z.string().trim().min(1).max(500);

export const questionDataSchemas = {
  single: z.object({ options: z.array(option).min(2).max(8) }),
  multiple: z.object({ options: z.array(option).min(2).max(8) }),
  truefalse: z.object({}),
  /** Items shown shuffled; the answer is the correct order of indexes. */
  order: z.object({ items: z.array(option).min(2).max(10) }),
  /** Left items matched to right items. */
  match: z.object({ left: z.array(option).min(2).max(10), right: z.array(option).min(2).max(10) }),
  /** A sentence with one blank (`___`). */
  fill: z.object({ template: z.string().trim().min(3).max(1000).includes("___") }),
  /** Essay / problem-solving: student can submit text and/or an uploaded solution image. */
  essay: z.object({
    allowText: z.boolean().default(true),
    allowImage: z.boolean().default(true),
  }),
} as const;

export const answerSchemas = {
  single: z.number().int().min(0),
  multiple: z.array(z.number().int().min(0)).min(1),
  truefalse: z.boolean(),
  order: z.array(z.number().int().min(0)).min(2),
  /** answer[i] = index in `right` that matches left[i] */
  match: z.array(z.number().int().min(0)).min(2),
  /** Accepted answers (case/space-insensitive). */
  fill: z.array(z.string().trim().min(1).max(200)).min(1),
  /** Optional model answer / grading rubric for teachers. */
  essay: z.string().trim().max(4000).default(""),
} as const;

export const responseSchemas = {
  single: z.number().int().min(0),
  multiple: z.array(z.number().int().min(0)),
  truefalse: z.boolean(),
  order: z.array(z.number().int().min(0)),
  match: z.array(z.number().int().min(0)),
  fill: z.string().max(200),
  essay: z
    .object({
      text: z.string().max(10_000).optional(),
      imageFileId: z.string().uuid().optional(),
      imageName: z.string().max(255).optional(),
    })
    .refine((v) => Boolean(v.text?.trim() || v.imageFileId), "text or image"),
} as const;

export type QuestionInput = {
  type: QuestionType;
  promptEn: string;
  promptAr: string;
  data: unknown;
  answer: unknown;
  explanationAr: string;
  points?: number;
};

/** Validates a full question (author side): data, answer, and that the answer fits the data. */
export function validateQuestion(q: QuestionInput) {
  const base = z
    .object({
      type: z.enum(questionTypes),
      promptEn: z.string().trim().min(1).max(2000),
      promptAr: z.string().trim().min(1).max(2000),
      explanationAr: z.string().trim().min(1).max(4000),
      points: z.number().int().min(1).max(100).default(1),
    })
    .parse(q);
  const data = questionDataSchemas[base.type].parse(q.data) as Record<string, unknown>;
  const answer = answerSchemas[base.type].parse(q.answer);
  const fail = (m: string) => {
    throw new z.ZodError([{ code: "custom", path: ["answer"], message: m, input: q.answer }]);
  };
  switch (base.type) {
    case "single":
      if ((answer as number) >= (data.options as string[]).length) fail("answer out of range");
      break;
    case "multiple": {
      const a = answer as number[];
      if (new Set(a).size !== a.length || a.some((i) => i >= (data.options as string[]).length)) fail("bad answer set");
      break;
    }
    case "order": {
      const a = answer as number[];
      const n = (data.items as string[]).length;
      if (a.length !== n || new Set(a).size !== n || a.some((i) => i >= n)) fail("answer must be a permutation");
      break;
    }
    case "match": {
      const a = answer as number[];
      if (a.length !== (data.left as string[]).length || a.some((i) => i >= (data.right as string[]).length))
        fail("one right item per left item");
      break;
    }
  }
  return { ...base, data, answer };
}

const normalizeText = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/** True when the response is fully correct. Malformed responses are simply wrong. */
export function isCorrect(type: QuestionType, answer: unknown, response: unknown): boolean {
  const r = responseSchemas[type].safeParse(response);
  if (!r.success) return false;
  const v = r.data;
  switch (type) {
    case "single":
      return v === answer;
    case "truefalse":
      return v === answer;
    case "multiple": {
      const a = new Set(answer as number[]);
      const b = new Set(v as number[]);
      return a.size === b.size && [...a].every((x) => b.has(x));
    }
    case "order":
    case "match": {
      const a = answer as number[];
      const b = v as number[];
      return a.length === b.length && a.every((x, i) => x === b[i]);
    }
    case "fill":
      return (answer as string[]).some((acc) => normalizeText(acc) === normalizeText(v as string));
    case "essay":
      return false;
  }
}

export type GradedQuestion = { questionId: string; correct: boolean; points: number; earned: number };

/** Grades a whole attempt. Unanswered questions earn 0. */
export function gradeAttempt(
  questions: { id: string; type: QuestionType; answer: unknown; points: number }[],
  responses: Record<string, unknown>,
): { score: number; maxScore: number; results: GradedQuestion[] } {
  const results = questions.map((q) => {
    const correct = q.id in responses && isCorrect(q.type, q.answer, responses[q.id]);
    return { questionId: q.id, correct, points: q.points, earned: correct ? q.points : 0 };
  });
  return {
    score: results.reduce((s, r) => s + r.earned, 0),
    maxScore: results.reduce((s, r) => s + r.points, 0),
    results,
  };
}

/** Deterministic shuffle (per attempt seed) so a reload shows the same order. */
export function seededShuffle<T>(items: T[], seed: string): T[] {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
