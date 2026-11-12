/**
 * Demo lesson "widgets-demo" on demo-data-structures (T-011): one block of every widget and every
 * lab kind, as a free preview so anyone can open it. Idempotent (replaces the lesson's body).
 * Run after db:seed:demo: pnpm db:seed:demo-widgets
 */
import { and, asc, eq, max } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { courses, lessons, units } from "../src/server/db/schema.ts";
import { lessonBodySchema } from "../src/lib/lesson-body.ts";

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
const [unit] = await db.select().from(units).where(eq(units.courseId, course.id)).orderBy(asc(units.position)).limit(1);

const h = (text: string) => ({ type: "heading", level: 2, content: [{ text }] });
const viz = (name: string, props: Record<string, unknown>) => [h(`viz: ${name}`), { type: "viz", name, props }];
const lab = (kind: string, config: Record<string, unknown>) => [h(`lab: ${kind}`), { type: "lab", kind, config }];

const body = lessonBodySchema.parse({
  version: 1,
  blocks: [
    { type: "paragraph", content: [{ text: "الدرس ده فيه كل التفاعلات واللابات اللي المنصة بتدعمها." }] },
    ...viz("logic-gate", { type: "NAND", inputs: 2 }),
    ...viz("truth-table", { expr: "A ⊕ B", title: "XOR" }),
    ...viz("logic-circuit", {
      title: "Half adder",
      spec: {
        inputs: ["A", "B"],
        gates: [
          { id: "s", type: "XOR", in: ["A", "B"] },
          { id: "c", type: "AND", in: ["A", "B"] },
        ],
        outputs: { Sum: "s", Carry: "c" },
      },
    }),
    ...viz("kmap", { vars: 3, minterms: [1, 3, 5, 7] }),
    ...viz("base-converter", { value: "13", from: 10 }),
    ...viz("sort", { algorithm: "bubble", array: [38, 12, 55, 7, 26] }),
    ...viz("data-structures", { kind: "linked-list", initial: [3, 8, 15] }),
    ...viz("hash-table", { size: 7, probing: "linear", keys: [10, 22, 31, 4] }),
    ...viz("automaton", {
      title: "DFA: ends with ab",
      input: "abab",
      spec: {
        states: ["q0", "q1", "q2"],
        start: "q0",
        accept: ["q2"],
        transitions: { q0: { a: "q1", b: "q0" }, q1: { a: "q1", b: "q2" }, q2: { a: "q1", b: "q0" } },
      },
    }),
    ...viz("parse-tree", {
      grammar: { start: "E", rules: { E: ["T + E", "T"], T: ["id", "( E )"] } },
      input: "id + ( id )",
    }),
    ...viz("packet-flow", { scenario: "http-get" }),
    ...viz("diagram", { title: "Compiler", chart: "flowchart LR\n  A[Source] --> B[Lexer]\n  B --> C[Parser]" }),
    ...viz("code-runner", { lang: "java", code: 'System.out.println("Hi");', output: "Hi" }),
    ...viz("output-predict", { lang: "python", code: "for i in range(3):\n    print(i * 2)", output: "0\n2\n4" }),
    ...viz("trace", {
      lang: "java",
      code: "int sum = 0;\nfor (int i = 1; i <= 2; i++) {\n  sum += i;\n}",
      vars: ["i", "sum"],
      trace: [
        { line: 1, values: { sum: 0 } },
        { line: 3, values: { i: 1, sum: 1 } },
        { line: 3, values: { i: 2, sum: 3 } },
      ],
    }),
    ...lab("code", {
      title: "Python",
      tasks: [
        {
          id: "py",
          title: "اطبع 1",
          prompt: "اكتب برنامج يطبع الرقم 1.",
          hints: ["استخدم print."],
          workspace: {
            kind: "code",
            lang: "python",
            starter: "print(1)",
            tests: [{ expected: "1" }],
            solution: "print(1)",
          },
        },
      ],
    }),
    ...lab("sql", {
      title: "SQL",
      tasks: [
        {
          id: "top",
          title: "الطلبة اللي فوق 80",
          prompt: "هات اسم ودرجة كل طالب درجته أكبر من 80.",
          workspace: {
            kind: "sql",
            schema: "CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT, grade INTEGER);",
            seed: "INSERT INTO students VALUES (1, 'Omar', 91), (2, 'Mona', 76), (3, 'Ali', 85);",
            solution: "SELECT name, grade FROM students WHERE grade > 80;",
            starter: "SELECT name, grade FROM students WHERE grade > 80;",
          },
        },
      ],
    }),
    ...lab("circuit", {
      title: "Circuit",
      tasks: [
        {
          id: "not",
          title: "NOT من NAND",
          prompt: "اعمل F = A' بـ NAND واحدة.",
          workspace: {
            kind: "circuit",
            inputs: ["A"],
            outputs: ["F"],
            target: { F: "A'" },
            allowedGates: ["NAND"],
            maxGates: 1,
          },
        },
      ],
    }),
    ...lab("ds", {
      title: "Stack",
      tasks: [
        {
          id: "stack",
          title: "push و pop",
          prompt: "نفّذ العمليات خطوة خطوة.",
          workspace: {
            kind: "ds",
            structure: "stack",
            ops: [{ op: "push", value: 4 }, { op: "push", value: 9 }, { op: "pop" }],
          },
        },
      ],
    }),
    ...lab("trace", {
      title: "Trace",
      tasks: [
        {
          id: "loop",
          title: "تتبع اللوب",
          prompt: "املا قيم المتغيرات بعد كل سطر.",
          workspace: {
            kind: "trace",
            lang: "java",
            code: "int x = 1;\nx = x * 2;",
            vars: ["x"],
            trace: [
              { line: 1, values: { x: 1 } },
              { line: 2, values: { x: 2 } },
            ],
          },
        },
      ],
    }),
    ...lab("mixed", {
      title: "Mixed",
      tasks: [
        {
          id: "p",
          title: "توقّع الناتج",
          prompt: "إيه اللي هيتطبع؟",
          workspace: { kind: "predict", code: "print(2 + 3)", output: "5" },
        },
        {
          id: "js",
          title: "JavaScript",
          prompt: "اطبع مجموع الأرقام من 1 لـ n.",
          workspace: {
            kind: "code",
            lang: "javascript",
            stdin: "5",
            starter: "const n = Number(input());\nconsole.log(n * (n + 1) / 2);",
            tests: [{ stdin: "5", expected: "15" }],
          },
        },
      ],
    }),
  ],
});

const [existing] = await db
  .select()
  .from(lessons)
  .where(and(eq(lessons.unitId, unit.id), eq(lessons.slug, "widgets-demo")));
if (existing) {
  await db.update(lessons).set({ body, isFreePreview: true }).where(eq(lessons.id, existing.id));
} else {
  const [{ last }] = await db
    .select({ last: max(lessons.position) })
    .from(lessons)
    .where(eq(lessons.unitId, unit.id));
  await db.insert(lessons).values({
    unitId: unit.id,
    position: (last ?? -1) + 1,
    slug: "widgets-demo",
    titleAr: "كل التفاعلات واللابات",
    titleEn: "All widgets and labs",
    isFreePreview: true,
    estimatedMinutes: 20,
    body,
  });
}
console.info("[seed] /learn/demo-data-structures/widgets-demo ready");
await sql.end();
