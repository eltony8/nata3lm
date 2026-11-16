import Link from "next/link";
import type { ComponentType } from "react";
import type { CourseCardProps, SlotBase } from "@/themes/contracts";
import { loadHomeShowcase } from "@/server/modules/catalog/controller/catalog.queries";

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
  const { featured } = await loadHomeShowcase();
  const features = [
    {
      icon: "book" as IconName,
      ar: ["شرح على قد المنهج", "كل محاضرة متقسمة لدروس قصيرة بشرح بسيط، والمصطلحات بالإنجليزي زي الامتحان."],
      en: [
        "Explained to your syllabus",
        "Each lecture in short lessons, with the English terms you'll see in the exam.",
      ],
    },
    {
      icon: "flask" as IconName,
      ar: ["جرّب بإيدك", "تفاعلات ولابات حية: بوابات منطقية وخوارزميات وPython وSQL جوه المتصفح."],
      en: ["Learn by doing", "Live widgets and labs: logic gates, algorithms, Python and SQL in the browser."],
    },
    {
      icon: "clock" as IconName,
      ar: ["امتحانات زي الحقيقة", "كويزات وامتحانات بوقت ونتيجة فورية مع شرح كل سؤال."],
      en: ["Real-exam practice", "Timed quizzes and exams with instant results and an explanation for every question."],
    },
    {
      icon: "card" as IconName,
      ar: ["ادفع براحتك", "اشتراك كامل أو تقسيط على دفعات، تحويل بنكي أو أكواد تفعيل."],
      en: ["Pay your way", "Full price or installments, bank transfer or activation codes."],
    },
    {
      icon: "award" as IconName,
      ar: ["نقاط ومكافآت", "كل درس تخلّصه وكل اختبار تنجح فيه بنقاط تتحول لرصيد خصم."],
      en: ["Points and rewards", "Every lesson and passed quiz earns points you turn into discount credit."],
    },
    {
      icon: "lock" as IconName,
      ar: ["محتوى محمي", "فيديوهات محمية من التحميل والمشاركة، عشان المحتوى يفضل قيّم."],
      en: ["Protected content", "Videos protected from downloading and sharing."],
    },
    {
      icon: "chart" as IconName,
      ar: ["كمّل من مكان ما وقفت", "تقدمك في كل مادة محفوظ، وتشوف إيه اللي فاضلك قبل الامتحان."],
      en: ["Pick up where you left off", "Your progress is saved; see what's left before the exam."],
    },
    {
      icon: "chat" as IconName,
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
              <span
                className="bg-primary-soft text-primary grid size-11 place-items-center rounded-[var(--radius-control)]"
                aria-hidden="true"
              >
                <FeatureIcon name={f.icon} />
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

      <section className="bg-deep text-deep-ink relative overflow-hidden rounded-[var(--radius-card)] p-8 text-center sm:p-12">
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

type IconName = "book" | "flask" | "clock" | "card" | "award" | "lock" | "chart" | "chat";

/** Line icons for the feature list (24px grid, stroke = currentColor). */
const ICON_PATHS: Record<IconName, string[]> = {
  book: ["M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z", "M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5"],
  flask: ["M9 3h6", "M10 3v6L4.5 18.5A1.8 1.8 0 0 0 6 21h12a1.8 1.8 0 0 0 1.5-2.5L14 9V3", "M7.5 15h9"],
  clock: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 7v5l3 2"],
  card: ["M3 6h18v12H3z", "M3 10h18", "M7 15h3"],
  award: ["M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12z", "M8.5 14 7 21l5-3 5 3-1.5-7"],
  lock: ["M5 11h14v10H5z", "M8 11V7a4 4 0 0 1 8 0v4"],
  chart: ["M3 3v18h18", "M7 15l4-4 3 3 5-6"],
  chat: ["M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"],
};

function FeatureIcon({ name }: { name: IconName }) {
  return (
    <svg
      className="size-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {ICON_PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
