/**
 * Demo catalog for local development and E2E: a demo teacher and three published courses
 * with units and lessons (one free preview each). Idempotent: re-running replaces them.
 * Never run in production.   pnpm db:seed:demo   (after pnpm db:seed)
 */
import { randomUUID } from "node:crypto";
import { eq, like } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import {
  branches,
  courseBranches,
  courseStaff,
  courses,
  lessons,
  tracks,
  units,
  universities,
  userRoles,
  users,
} from "../src/server/db/schema.ts";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Environment provides DATABASE_URL.
}
if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed demo data in production.");

const sql = postgres(process.env.DATABASE_URL!, { max: 1 });
const db = drizzle(sql);

const [uqu] = await db.select().from(universities).where(eq(universities.slug, "umm-al-qura"));
const [qudurat] = await db.select().from(tracks).where(eq(tracks.slug, "qudurat"));
if (!uqu || !qudurat) throw new Error("Run `pnpm db:seed` first.");
const [abidiyah] = await db.select().from(branches).where(eq(branches.slug, "al-abidiyah"));

const teacherId = "demo-teacher";
await db.delete(courses).where(like(courses.slug, "demo-%"));
await db.delete(users).where(eq(users.id, teacherId));
await db
  .insert(users)
  .values({ id: teacherId, name: "Mostafa Eltony", email: "demo-teacher@nata3lm.test", emailVerified: true });
await db.insert(userRoles).values([
  { userId: teacherId, role: "student", grantedBy: "seed-demo" },
  { userId: teacherId, role: "teacher", grantedBy: "seed-demo" },
]);

type L = [slug: string, ar: string, en: string, free?: boolean];
type U = [ar: string, en: string, lessons: L[]];
const demo: {
  slug: string;
  kind: "university_subject" | "track_course";
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  code?: string;
  color: string;
  termLabel?: string;
  branch?: boolean;
  units: U[];
}[] = [
  {
    slug: "demo-data-structures",
    kind: "university_subject",
    titleAr: "تراكيب البيانات",
    titleEn: "Data Structures",
    summaryAr:
      "من المصفوفات لحد الـ Trees والـ Graphs، بنفس ترتيب محاضرات الجامعة، مع رسومات بتتحرك وLabs بتتصحح لوحدها.",
    summaryEn:
      "From arrays to trees and graphs, in your university's lecture order, with animated diagrams and self-checking labs.",
    code: "CS 214",
    color: "#4338CA",
    termLabel: "الترم الأول 1448",
    branch: true,
    units: [
      [
        "الأساسيات",
        "Basics",
        [
          ["01-arrays", "المصفوفات", "Arrays", true],
          ["02-complexity", "تحليل التعقيد", "Complexity analysis"],
        ],
      ],
      [
        "القوائم",
        "Lists",
        [
          ["03-linked-list", "الـ Linked List", "Linked lists"],
          ["04-stack-queue", "الـ Stack والـ Queue", "Stacks and queues"],
        ],
      ],
      ["الأشجار", "Trees", [["05-bst", "شجرة البحث الثنائية", "Binary search trees"]]],
    ],
  },
  {
    slug: "demo-digital-logic",
    kind: "university_subject",
    titleAr: "التصميم المنطقي",
    titleEn: "Digital Logic Design",
    summaryAr: "البوابات المنطقية والجبر البولياني والدوائر، مع محاكي دوائر تجرّب فيه بإيدك.",
    summaryEn: "Logic gates, Boolean algebra and circuits, with a circuit simulator you can try yourself.",
    code: "CS 201",
    color: "#0E7490",
    termLabel: "الترم الأول 1448",
    units: [
      [
        "البوابات",
        "Gates",
        [
          ["01-gates", "البوابات الأساسية", "Basic gates", true],
          ["02-nand-nor", "بوابات NAND وNOR", "NAND and NOR gates"],
        ],
      ],
      [
        "الجبر البولياني",
        "Boolean algebra",
        [
          ["03-laws", "قوانين الجبر", "Algebra laws"],
          ["04-kmap", "خريطة كارنو", "Karnaugh maps"],
        ],
      ],
    ],
  },
  {
    slug: "demo-qudurat-quant",
    kind: "track_course",
    titleAr: "القدرات: الكمي من الصفر",
    titleEn: "Qudurat: Quantitative from scratch",
    summaryAr: "تأسيس في الحساب والجبر والهندسة، وأسئلة على نموذج الاختبار بتتصحح فورًا.",
    summaryEn: "Foundations in arithmetic, algebra and geometry, with exam-style questions graded instantly.",
    color: "#B45309",
    units: [
      [
        "الحساب",
        "Arithmetic",
        [
          ["01-fractions", "الكسور والنسب", "Fractions and ratios", true],
          ["02-percent", "النسبة المئوية", "Percentages"],
        ],
      ],
      ["الجبر", "Algebra", [["03-equations", "المعادلات", "Equations"]]],
    ],
  },
];

for (const c of demo) {
  const courseId = randomUUID();
  await db.insert(courses).values({
    id: courseId,
    slug: c.slug,
    kind: c.kind,
    universityId: c.kind === "university_subject" ? uqu.id : null,
    trackId: c.kind === "track_course" ? qudurat.id : null,
    titleAr: c.titleAr,
    titleEn: c.titleEn,
    summaryAr: c.summaryAr,
    summaryEn: c.summaryEn,
    code: c.code ?? null,
    color: c.color,
    termLabel: c.termLabel ?? null,
    status: "published",
    publishedAt: new Date(),
    createdBy: teacherId,
  });
  if (c.branch && abidiyah) await db.insert(courseBranches).values({ courseId, branchId: abidiyah.id });
  await db.insert(courseStaff).values({ courseId, userId: teacherId, role: "teacher", revenueShareBps: 0 });
  for (const [ui, [titleAr, titleEn, ls]] of c.units.entries()) {
    const unitId = randomUUID();
    await db.insert(units).values({ id: unitId, courseId, position: ui, titleAr, titleEn });
    for (const [li, [slug, lAr, lEn, free]] of ls.entries())
      await db.insert(lessons).values({
        unitId,
        position: li,
        slug,
        titleAr: lAr,
        titleEn: lEn,
        isFreePreview: Boolean(free),
        estimatedMinutes: 12 + li * 4,
      });
  }
}

console.log(`Demo catalog ready: ${demo.map((d) => d.slug).join(", ")}`);
await sql.end();
