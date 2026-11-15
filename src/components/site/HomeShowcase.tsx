import Link from "next/link";
import type { ComponentType } from "react";
import type { CourseCardProps, SlotBase } from "@/themes/contracts";
import { loadHomeShowcase } from "@/server/loaders/catalog";
import { HomeCharts } from "./HomeCharts";

/**
 * Home page sections under the theme's hero (owner request 2026-11-15: a stronger landing page
 * for the Saudi market). Real numbers only; featured subjects use the theme's CourseCard slot.
 */
export async function HomeShowcase({
  base,
  CourseCard,
  links,
}: {
  base: SlotBase;
  CourseCard: ComponentType<CourseCardProps>;
  links: { universities: string; freeLesson: string; signUp: string };
}) {
  const { locale } = base;
  const ar = locale === "ar";
  const { featured, stats, charts } = await loadHomeShowcase();
  const n = new Intl.NumberFormat(ar ? "ar-SA-u-nu-latn" : "en-US");

  const statItems = [
    { v: stats.students, ar: "طالب وطالبة", en: "students" },
    { v: stats.courses, ar: "مادة ومسار", en: "subjects" },
    { v: stats.lessons, ar: "درس مشروح", en: "lessons" },
    { v: stats.universities, ar: "جامعة", en: "universities" },
  ].filter((s) => s.v > 0);

  const features = [
    {
      icon: "🎯",
      ar: ["شرح على قد المنهج", "كل محاضرة متقسمة لدروس قصيرة بشرح بسيط، والمصطلحات بالإنجليزي زي الامتحان."],
      en: [
        "Explained to your syllabus",
        "Each lecture in short lessons, with the English terms you'll see in the exam.",
      ],
    },
    {
      icon: "🧪",
      ar: ["جرّب بإيدك", "تفاعلات ولابات حية: بوابات منطقية وخوارزميات وPython وSQL جوه المتصفح."],
      en: ["Learn by doing", "Live widgets and labs: logic gates, algorithms, Python and SQL in the browser."],
    },
    {
      icon: "⏱️",
      ar: ["امتحانات زي الحقيقة", "كويزات وامتحانات بوقت ونتيجة فورية مع شرح كل سؤال."],
      en: ["Real-exam practice", "Timed quizzes and exams with instant results and an explanation for every question."],
    },
    {
      icon: "💳",
      ar: ["ادفع براحتك", "اشتراك كامل أو تقسيط على دفعات، تحويل بنكي أو أكواد تفعيل."],
      en: ["Pay your way", "Full price or installments, bank transfer or activation codes."],
    },
    {
      icon: "🏆",
      ar: ["نقاط ومكافآت", "كل درس تخلّصه وكل اختبار تنجح فيه بنقاط تتحول لرصيد خصم."],
      en: ["Points and rewards", "Every lesson and passed quiz earns points you turn into discount credit."],
    },
    {
      icon: "🔒",
      ar: ["محتوى محمي", "فيديوهات محمية من التحميل والمشاركة، عشان المحتوى يفضل قيّم."],
      en: ["Protected content", "Videos protected from downloading and sharing."],
    },
    {
      icon: "📈",
      ar: ["كمّل من مكان ما وقفت", "تقدمك في كل مادة محفوظ، وتشوف إيه اللي فاضلك قبل الامتحان."],
      en: ["Pick up where you left off", "Your progress is saved; see what's left before the exam."],
    },
    {
      icon: "💬",
      ar: ["دعم سريع", "اسأل تحت كل درس والمدرس يرد، أو كلّمنا على واتساب."],
      en: ["Quick support", "Ask under any lesson and the teacher answers, or message us on WhatsApp."],
    },
  ];

  const steps = [
    {
      ar: ["اختار جامعتك ومادتك", "أو مسار القدرات والتحصيلي."],
      en: ["Pick your university and subject", "Or the Qudurat / Tahsili track."],
    },
    {
      ar: ["جرّب درس مجاني", "شوف الشرح بنفسك قبل ما تشترك."],
      en: ["Try a free lesson", "See the teaching before you pay."],
    },
    {
      ar: ["اشترك وابدأ", "كامل أو بالتقسيط، والمادة تفتح لك على طول."],
      en: ["Subscribe and start", "Full or in installments; access opens right away."],
    },
  ];

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-14 px-4 py-10 sm:px-6 lg:px-8">
      {statItems.length >= 2 && (
        <section
          aria-label={ar ? "أرقام المنصة" : "Platform in numbers"}
          className="grid grid-cols-2 gap-3 sm:grid-cols-4"
        >
          {statItems.map((s) => (
            <div key={s.en} className="border-line bg-surface rounded-[var(--radius-card)] border p-5 text-center">
              <p className="text-primary text-3xl font-black tabular-nums">{n.format(s.v)}+</p>
              <p className="text-muted mt-1 text-sm font-bold">{ar ? s.ar : s.en}</p>
            </div>
          ))}
        </section>
      )}

      {featured.length > 0 && (
        <section aria-labelledby="featured-title" className="flex flex-col gap-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="featured-title" className="font-display text-ink text-2xl font-black sm:text-3xl">
                {ar ? "المواد" : "Subjects"}
              </h2>
              <p className="text-muted mt-1 text-sm">
                {ar ? "ابدأ بدرس مجاني في أي مادة." : "Start with a free lesson in any subject."}
              </p>
            </div>
            <Link href={`/${locale}/courses`} className="text-primary text-sm font-bold">
              {ar ? "كل المواد ←" : "All subjects →"}
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((c) => (
              <CourseCard key={c.id} {...base} course={c} href={`/${locale}/courses/${c.slug}`} />
            ))}
          </div>
        </section>
      )}

      {charts && <HomeCharts locale={locale} charts={charts} />}

      <section aria-labelledby="why-title" className="flex flex-col gap-5">
        <div className="text-center">
          <h2 id="why-title" className="font-display text-ink text-2xl font-black sm:text-3xl">
            {ar ? "ليه نتعلم؟" : "Why Nata3lm?"}
          </h2>
          <p className="text-muted mx-auto mt-2 max-w-2xl text-sm sm:text-base">
            {ar
              ? "كل اللي محتاجه عشان تفهم المادة وتنجح فيها، في مكان واحد."
              : "Everything you need to understand your subject and pass it, in one place."}
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <li
              key={f.en[0]}
              className="border-line bg-surface flex flex-col gap-2 rounded-[var(--radius-card)] border p-5"
            >
              <span className="bg-primary-soft grid size-11 place-items-center rounded-full text-xl" aria-hidden="true">
                {f.icon}
              </span>
              <h3 className="text-ink font-black">{ar ? f.ar[0] : f.en[0]}</h3>
              <p className="text-muted text-sm leading-relaxed">{ar ? f.ar[1] : f.en[1]}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="how-title" className="flex flex-col gap-5">
        <h2 id="how-title" className="font-display text-ink text-center text-2xl font-black sm:text-3xl">
          {ar ? "تبدأ إزاي؟" : "How to start"}
        </h2>
        <ol className="grid gap-3 sm:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.en[0]} className="border-line bg-surface relative rounded-[var(--radius-card)] border p-5">
              <span className="bg-primary text-primary-ink grid size-9 place-items-center rounded-full font-black">
                {i + 1}
              </span>
              <h3 className="text-ink mt-3 font-black">{ar ? s.ar[0] : s.en[0]}</h3>
              <p className="text-muted mt-1 text-sm">{ar ? s.ar[1] : s.en[1]}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="from-primary relative overflow-hidden rounded-[var(--radius-card)] bg-gradient-to-br to-fuchsia-700 p-8 text-center text-white sm:p-12">
        <h2 className="font-display text-2xl font-black sm:text-3xl">
          {ar ? "جاهز تذاكر صح؟" : "Ready to study the right way?"}
        </h2>
        <p className="mx-auto mt-2 max-w-xl opacity-90">
          {ar
            ? "اعمل حسابك في دقيقة وابدأ بدرس مجاني النهارده."
            : "Create your account in a minute and start with a free lesson today."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href={links.signUp}
            className="text-primary inline-flex min-h-[48px] items-center rounded-full bg-white px-6 text-sm font-black no-underline"
          >
            {ar ? "اعمل حساب مجاني" : "Create a free account"}
          </Link>
          <Link
            href={links.freeLesson}
            className="inline-flex min-h-[48px] items-center rounded-full border border-white/60 px-6 text-sm font-bold text-white no-underline"
          >
            {ar ? "جرّب درس مجاني" : "Try a free lesson"}
          </Link>
        </div>
      </section>
    </div>
  );
}
