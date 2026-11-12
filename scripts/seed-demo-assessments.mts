/**
 * Demo assessments on demo-data-structures (T-010): a quiz with all 6 question types, a
 * 2-minute exam and a file assignment. Idempotent: replaces the demo course's assessments.
 * Run after db:seed:demo: pnpm db:seed:demo-assessments
 */
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { assessments, courses, questions } from "../src/server/db/schema.ts";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Environment provides DATABASE_URL.
}
if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed demo data in production.");

const sql = postgres(process.env.DATABASE_URL!, { max: 1 });
const db = drizzle(sql);

const [course] = await db.select().from(courses).where(eq(courses.slug, "demo-data-structures"));
if (!course) throw new Error("Run `pnpm db:seed:demo` first.");

await db.delete(assessments).where(eq(assessments.courseId, course.id));

const base = { courseId: course.id, createdBy: course.createdBy, published: true };

const [quiz] = await db
  .insert(assessments)
  .values({
    ...base,
    kind: "quiz",
    titleAr: "كويز: المصفوفات والستاك",
    titleEn: "Quiz: arrays and stacks",
    instructionsAr: "6 أسئلة من كل الأنواع. الإجابات والشرح بيظهروا بعد التسليم.",
  })
  .returning();

type Q = Omit<typeof questions.$inferInsert, "assessmentId" | "position">;
const quizQuestions: Q[] = [
  {
    type: "single",
    promptEn: "What is the time complexity of accessing arr[i]?",
    promptAr: "الوصول لعنصر في مصفوفة بياخد وقت قد إيه؟",
    data: { options: ["O(1)", "O(log n)", "O(n)", "O(n²)"] },
    answer: 0,
    explanationAr: "المصفوفة متخزنة جنب بعض في الذاكرة، فالعنوان بيتحسب على طول: O(1).",
  },
  {
    type: "multiple",
    promptEn: "Which of these are linear data structures?",
    promptAr: "مين من دول تراكيب بيانات خطية؟",
    data: { options: ["Array", "Stack", "Tree", "Queue"] },
    answer: [0, 1, 3],
    explanationAr: "الـ Array والـ Stack والـ Queue عناصرهم ورا بعض. الـ Tree هرمي مش خطي.",
  },
  {
    type: "truefalse",
    promptEn: "A stack is LIFO (last in, first out).",
    promptAr: "الـ Stack بيطلّع آخر عنصر دخل الأول.",
    data: {},
    answer: true,
    explanationAr: "صح: آخر حاجة تحطها فوق هي أول حاجة تشيلها.",
  },
  {
    type: "order",
    promptEn: "Order these complexities from fastest to slowest.",
    promptAr: "رتّب من الأسرع للأبطأ.",
    data: { items: ["O(1)", "O(log n)", "O(n)", "O(n log n)", "O(n²)"] },
    answer: [0, 1, 2, 3, 4],
    explanationAr: "الثابت، بعده اللوغاريتمي، بعده الخطي، بعده n log n، وآخرهم التربيعي.",
  },
  {
    type: "match",
    promptEn: "Match each structure with its main operation.",
    promptAr: "وصّل كل تركيب بالعملية الأساسية بتاعته.",
    data: { left: ["Stack", "Queue", "Array"], right: ["push / pop", "enqueue / dequeue", "index access"] },
    answer: [0, 1, 2],
    explanationAr: "الستاك push/pop، الكيو enqueue/dequeue، والمصفوفة الوصول بالـ index.",
  },
  {
    type: "fill",
    promptEn: "Fill the blank.",
    promptAr: "كمّل الفراغ.",
    data: { template: "A queue is ___ (first in, first out)." },
    answer: ["FIFO"],
    explanationAr: "الكيو FIFO: أول واحد دخل هو أول واحد يطلع.",
  },
];
await db.insert(questions).values(quizQuestions.map((q, i) => ({ ...q, assessmentId: quiz.id, position: i })));

const [exam] = await db
  .insert(assessments)
  .values({
    ...base,
    kind: "exam",
    titleAr: "امتحان قصير (دقيقتين)",
    titleEn: "Short exam (2 minutes)",
    instructionsAr: "عندك دقيقتين ومحاولتين. الإجابات بتتحفظ لوحدها.",
    timeLimitSec: 120,
    maxAttempts: 2,
    showAnswers: "after_submit",
  })
  .returning();
await db.insert(questions).values([
  {
    assessmentId: exam.id,
    position: 0,
    type: "single",
    promptEn: "Which structure does a function call stack use?",
    promptAr: "استدعاء الدوال بيستخدم أنهي تركيب؟",
    data: { options: ["Queue", "Stack", "Heap", "Graph"] },
    answer: 1,
    explanationAr: "كل دالة بتتحط فوق اللي قبلها وبتخلص الأول: Stack.",
  },
  {
    assessmentId: exam.id,
    position: 1,
    type: "truefalse",
    promptEn: "Binary search works on unsorted arrays.",
    promptAr: "الـ Binary search بيشتغل على مصفوفة مش مترتبة.",
    data: {},
    answer: false,
    explanationAr: "غلط: لازم المصفوفة تكون مترتبة.",
  },
  {
    assessmentId: exam.id,
    position: 2,
    type: "fill",
    promptEn: "Fill the blank.",
    promptAr: "كمّل الفراغ.",
    data: { template: "Binary search runs in O(___) time." },
    answer: ["log n", "logn", "log(n)"],
    explanationAr: "كل خطوة بتقسم المساحة على 2: O(log n).",
  },
]);

await db.insert(assessments).values({
  ...base,
  kind: "assignment",
  titleAr: "واجب: نفّذ Stack",
  titleEn: "Assignment: implement a stack",
  instructionsAr: "اكتب Stack بـ push و pop و peek، وارفع الكود (txt أو py أو zip) أو الصقه في الخانة.",
  maxScore: 10,
  closesAt: new Date(Date.now() + 14 * 24 * 3600 * 1000),
});

console.info(`[seed] demo assessments on demo-data-structures: quiz ${quiz.id}, exam ${exam.id}, 1 assignment`);
await sql.end();
