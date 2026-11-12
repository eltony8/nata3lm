/**
 * Fills demo-data-structures lessons with rich bodies covering every block type,
 * video playback, check questions, and attachments.
 * Run after db:seed:demo: pnpm db:seed:demo-lessons
 */
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { courses, lessons, units } from "../src/server/db/schema.ts";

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

const courseUnits = await db.select().from(units).where(eq(units.courseId, course.id));

const unitIds = courseUnits.map((u) => u.id);
const courseLessons = await db.select().from(lessons);

const arraysLesson = courseLessons.find((l) => l.slug === "01-arrays" && unitIds.includes(l.unitId));
const complexityLesson = courseLessons.find((l) => l.slug === "02-complexity" && unitIds.includes(l.unitId));

if (!arraysLesson) throw new Error("Lesson 01-arrays not found.");

const freeLessonBody = {
  version: 1,
  blocks: [
    {
      type: "paragraph",
      content: [
        { text: "أهلاً بك في أول درس من مقرر " },
        { text: "تراكيب البيانات", bold: true },
        { text: "! المصفوفات أو الـ " },
        { text: "Arrays", ltr: true, code: true },
        { text: " هي أبسط وأهم بنية بيانات، وبتستخدم في كل لغات البرمجة زي " },
        { text: "Python", ltr: true },
        { text: " و" },
        { text: "C++", ltr: true },
        { text: ". تقدر كمان تزور " },
        { text: "صفحة الكتالوج", href: "/ar/universities" },
        { text: " لأي استفسار." },
      ],
    },
    {
      type: "heading",
      level: 2,
      content: [{ text: "ما هي المصفوفة؟ (What is an Array?)" }],
    },
    {
      type: "list",
      ordered: false,
      items: [
        [
          { text: "عناصرها مخزنة في أماكن متتالية في الذاكرة (" },
          { text: "Contiguous Memory", ltr: true },
          { text: ")." },
        ],
        [{ text: "الوصول لأي عنصر سريع جدًا عن طريق الـ " }, { text: "Index", ltr: true, bold: true }, { text: "." }],
        [{ text: "حجمها محدد وثابت في المصفوفات الثابتة (" }, { text: "Static Arrays", ltr: true }, { text: ")." }],
      ],
    },
    {
      type: "callout",
      variant: "tip",
      title: "نصيحة هامة للاختبار",
      content: [
        { text: "افتكر دائمًا إن ترقيم المصفوفة بيبدأ من الصفر " },
        { text: "Zero-based indexing", ltr: true, code: true },
        { text: "، يعني العنصر الأول index بتاعه هو 0." },
      ],
    },
    {
      type: "code",
      language: "python",
      code: `# تعريف مصفوفة والوصول للعناصر في بايثون
numbers = [10, 20, 30, 40, 50]

# الوصول للعنصر الأول
print(numbers[0]) # 10

# تعديل عنصر
numbers[2] = 99
print(numbers) # [10, 20, 99, 40, 50]`,
    },
    {
      type: "heading",
      level: 3,
      content: [{ text: "التعقيد الزمني (Time Complexity)" }],
    },
    {
      type: "paragraph",
      content: [{ text: "معادلة الوصول المباشر لأي عنصر في الذاكرة تتم بزمن ثابت:" }],
    },
    {
      type: "math",
      tex: "T(n) = O(1)",
      display: true,
    },
    {
      type: "paragraph",
      content: [{ text: "بينما البحث عن عنصر داخل مصفوفة غير مرتبة يتطلب المرور على كل العناصر:" }],
    },
    {
      type: "math",
      tex: "O(n)",
      display: false,
    },
    {
      type: "check",
      question: {
        type: "single",
        promptEn: "What is the time complexity to access an element in an array by its index?",
        promptAr: "ما هو التعقيد الزمني للوصول إلى عنصر في مصفوفة باستخدام الـ index؟",
        options: ["O(1)", "O(n)", "O(log n)", "O(n^2)"],
        answer: [0],
        explanationAr: "الوصول بالـ index في المصفوفة يأخذ زمن ثابت O(1) لأن الذاكرة متصلة ومباشرة.",
      },
    },
    {
      type: "tabs",
      tabs: [
        {
          label: "Python",
          blocks: [
            {
              type: "code",
              language: "python",
              code: "arr = [1, 2, 3]\nprint(len(arr))",
            },
          ],
        },
        {
          label: "C++",
          blocks: [
            {
              type: "code",
              language: "cpp",
              code: "int arr[3] = {1, 2, 3};\ncout << sizeof(arr)/sizeof(arr[0]);",
            },
          ],
        },
      ],
    },
    {
      type: "viz",
      name: "data-structures",
      props: { type: "array" },
    },
    {
      type: "html",
      html: "<div style='padding: 16px; background: #fdf4ff; border-radius: 8px; color: #581c87; font-family: sans-serif; text-align: center;'><b>تنبيه تفاعلي:</b> هذا المحتوى مدمج عبر Sandboxed HTML block بنجاح!</div>",
    },
  ],
};

const freeLessonVideo = {
  provider: "youtube",
  videoId: "kPRA0W1kECg",
};

// Update 01-arrays
await db
  .update(lessons)
  .set({
    body: freeLessonBody,
    video: freeLessonVideo,
    isFreePreview: true,
  })
  .where(eq(lessons.id, arraysLesson.id));

// Update 02-complexity with paid body (which should not be visible when locked)
if (complexityLesson) {
  await db
    .update(lessons)
    .set({
      body: {
        version: 1,
        blocks: [
          {
            type: "paragraph",
            content: [{ text: "هذا محتوى مدفوع ومحمي خاص بتحليل التعقيد الحسابي." }],
          },
        ],
      },
      video: {
        provider: "youtube",
        videoId: "dQw4w9WgXcQ",
      },
      isFreePreview: false,
    })
    .where(eq(lessons.id, complexityLesson.id));
}

console.log("Seeded demo lesson content for demo-data-structures successfully!");
await sql.end();
