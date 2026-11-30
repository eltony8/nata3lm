import Link from "next/link";
import type { ComponentType } from "react";
import type { CourseCardProps, SlotBase } from "@/themes/contracts";
import { AmbientVideo } from "@/components/site/AmbientVideo";
import { loadHomeShowcase } from "@/server/modules/catalog/controller/catalog.queries";
import { loadPaymobAvailable } from "@/server/modules/commerce/controller/commerce.queries";
import { loadHomeSettings } from "@/server/modules/settings/controller/site.queries";

/**
 * Home page sections under the theme's hero (owner request 2026-11-18: a professional landing page
 * for the Saudi market). Order: featured subjects, why us, how it works, payment and trust,
 * FAQ, final call. Platform statistics stay in the admin and teacher dashboards (owner decision).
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
  const t = (a: string, e: string) => (ar ? a : e);
  const [{ featured }, h] = await Promise.all([loadHomeShowcase(), loadHomeSettings()]);
  // Card payment is only advertised once the gateway is actually configured.
  const cardOn = loadPaymobAvailable();
  const nf = new Intl.NumberFormat(ar ? "ar-SA-u-nu-latn" : "en-US");

  const features: { icon: IconName; title: string; text: string; wide?: boolean }[] = [
    {
      icon: "book",
      title: t("شرح على قدر المنهج", "Explained to your syllabus"),
      text: t(
        "كل محاضرة مقسّمة إلى دروس قصيرة وبسيطة، والمصطلحات بالإنجليزية كما ستراها في الاختبار.",
        "Each lecture is split into short, simple lessons, with the English terms you will see in the exam.",
      ),
      wide: true,
    },
    {
      icon: "flask",
      title: t("جرّب بنفسك", "Learn by doing"),
      text: t(
        "بوابات منطقية، خوارزميات، Python وSQL تعمل داخل المتصفح بدون تثبيت أي شيء.",
        "Logic gates, algorithms, Python and SQL run in your browser with nothing to install.",
      ),
    },
    {
      icon: "clock",
      title: t("اختبارات تشبه الحقيقي", "Real-exam practice"),
      text: t(
        "اختبارات بوقت محدد ونتيجة فورية مع شرح كل سؤال، لتعرف نقاط ضعفك قبل الموعد.",
        "Timed quizzes with instant results and an explanation for every question.",
      ),
    },
    {
      icon: "award",
      title: t("نقاط ومكافآت", "Points and rewards"),
      text: t(
        "كل درس تُنهيه واختبار تنجح فيه يمنحك نقاطًا تتحول إلى رصيد خصم.",
        "Every finished lesson and passed quiz earns points you turn into discount credit.",
      ),
    },
    {
      icon: "wallet",
      title: t("محفظتك الخاصة", "Your own wallet"),
      text: t(
        "اشحن رصيدك مرة واحدة واشترك به في أي مادة، أو اشترِ باقة مواد بسعر أوفر.",
        "Top up once and subscribe to any subject, or buy a multi-subject package for less.",
      ),
    },
    {
      icon: "lock",
      title: t("محتوى محمي", "Protected content"),
      text: t(
        "الفيديوهات محمية من التحميل والمشاركة، حفاظًا على جهد المدرسين وقيمة اشتراكك.",
        "Videos are protected from downloading and sharing, which keeps the content worth paying for.",
      ),
    },
    {
      icon: "chat",
      title: t("اسأل وسيجيبك المدرس", "Ask and the teacher answers"),
      text: t(
        "اكتب سؤالك تحت أي درس، أو راسلنا على واتساب إن احتجت مساعدة.",
        "Ask under any lesson, or message us on WhatsApp if you need help.",
      ),
    },
  ];

  const steps = [
    {
      title: t("اختر جامعتك ومادتك", "Pick your university and subject"),
      text: t("أو مسار القدرات والتحصيلي.", "Or the Qudurat / Tahsili track."),
      href: links.universities,
      cta: t("تصفّح الجامعات", "Browse universities"),
    },
    {
      title: t("جرّب درسًا مجانيًا", "Try a free lesson"),
      text: t("شاهد أسلوب الشرح بنفسك قبل أن تشترك.", "See the teaching style before you subscribe."),
      href: links.freeLesson,
      cta: t("جرّب الآن", "Try it now"),
    },
    {
      title: t("اشترك وابدأ", "Subscribe and start"),
      text: t(
        "كاملًا أو بالتقسيط، وتُفتح لك المادة فور تأكيد الدفع.",
        "Full or in installments; the subject opens as soon as payment is confirmed.",
      ),
      href: links.signUp,
      cta: t("أنشئ حسابك", "Create your account"),
    },
  ];

  const pay = [
    ...(cardOn ? [t("بطاقة مدى / فيزا", "mada / Visa card")] : []),
    t("تحويل بنكي", "Bank transfer"),
    t("رصيد المحفظة", "Wallet balance"),
    t("تقسيط على 3 دفعات", "3 installments"),
    t("أكواد التفعيل", "Activation codes"),
    t("نقاط الولاء", "Loyalty points"),
  ];

  const faqs = [
    {
      q: t("هل أستطيع تجربة الشرح قبل الدفع؟", "Can I try the teaching before paying?"),
      a: t(
        "نعم. المواد التي فيها دروس مجانية تقدر تجربها بدون اشتراك.",
        "Yes. Subjects with free lessons can be tried without a subscription.",
      ),
    },
    {
      q: t("كيف أدفع؟ وهل يوجد تقسيط؟", "How do I pay? Are there installments?"),
      a: t(
        `${cardOn ? "بالبطاقة أو " : "ب"}التحويل البنكي أو رصيد المحفظة أو كود تفعيل. وبعض المواد تتيح التقسيط على ثلاث دفعات.`,
        `${cardOn ? "By card, bank" : "By bank"} transfer, wallet balance or an activation code. Some subjects allow three installments.`,
      ),
    },
    {
      q: t("ماذا لو لم تناسبني المادة؟", "What if the subject is not right for me?"),
      a: t(
        "يمكنك طلب الاسترداد وفق سياسة الاسترداد المعلنة، ويراجعه فريقنا.",
        "You can request a refund under the published refund policy, and our team reviews it.",
      ),
    },
    {
      q: t("هل أستطيع الدخول من أكثر من جهاز؟", "Can I sign in from more than one device?"),
      a: t(
        "حتى جهازين لكل حساب لحماية المحتوى، ويمكنك إدارة أجهزتك من صفحة الأجهزة.",
        "Up to two devices per account to protect the content; manage them from the devices page.",
      ),
    },
  ];

  const topics = ["Data Structures", "القدرات", "Digital Logic", "التحصيلي", "Python", "SQL", "Algorithms"];

  return (
    <div className="flex flex-col">
      <div className="bg-deep mt-10 overflow-hidden py-3 text-white" dir="ltr" aria-hidden="true">
        <div className="waha-marquee flex w-max gap-10 font-bold whitespace-nowrap">
          {[...topics, ...topics, ...topics, ...topics].map((topic, i) => (
            <span key={i} className="flex items-center gap-10">
              {topic}
              <span className="bg-signal size-2 rounded-full" />
            </span>
          ))}
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-20 px-4 py-14 sm:px-6 lg:px-8">
        {h.showFeatured && featured.length > 0 && (
          <section aria-labelledby="featured-title" className="reveal flex flex-col gap-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="featured-title" className="font-display text-ink text-2xl font-black sm:text-3xl">
                  {(ar ? h.featuredTitleAr : h.featuredTitleEn) || (
                    <>
                      {ar ? "المواد " : "Available "}
                      <span className="scribble">{t("المتاحة", "subjects")}</span>
                    </>
                  )}
                </h2>
                <p className="text-muted mt-1 text-sm">
                  {t("ابدأ بدرس مجاني في أي مادة.", "Start with a free lesson in any subject.")}
                </p>
              </div>
              <Link href={`/${locale}/courses`} className="text-primary text-sm font-bold">
                {t("كل المواد ←", "All subjects →")}
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((c) => (
                <CourseCard key={c.id} {...base} course={c} href={`/${locale}/courses/${c.slug}`} />
              ))}
            </div>
          </section>
        )}

        {h.showWhyUs && (
          <section aria-labelledby="why-title" className="reveal flex flex-col gap-8">
            <div className="text-center">
              <h2 id="why-title" className="font-display text-ink text-2xl font-black sm:text-4xl">
                {t("كل ما تحتاجه ", "Everything you need ")}
                <span className="scribble">{t("لتنجح", "to pass")}</span>
                {t(" في مادتك", " your subject")}
              </h2>
              <p className="text-muted mx-auto mt-3 max-w-2xl text-sm sm:text-base">
                {t(
                  "شرح واضح، تدريب عملي، وأدوات تتابع تقدمك خطوة بخطوة.",
                  "Clear teaching, hands-on practice and tools that track your progress step by step.",
                )}
              </p>
            </div>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {features.map((f, i) => (
                <li
                  key={f.title}
                  className={`lift group border-line hover:border-primary/40 flex flex-col gap-3 rounded-[var(--radius-card)] border p-6 ${f.wide ? "lg:col-span-2" : ""} ${i === 0 ? "bg-primary-soft" : "bg-surface"}`}
                >
                  <span
                    className="waha-icon bg-primary text-primary-ink grid size-12 place-items-center rounded-[var(--radius-control)]"
                    aria-hidden="true"
                  >
                    <FeatureIcon name={f.icon} />
                  </span>
                  <h3 className="text-ink text-lg font-black">{f.title}</h3>
                  <p className="text-muted leading-relaxed">{f.text}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section
          aria-labelledby="watch-title"
          className="reveal bg-deep relative isolate overflow-hidden rounded-[var(--radius-card)] px-6 py-16 text-white sm:px-12 sm:py-24"
        >
          <AmbientVideo
            src="/media/typing-code.mp4"
            poster="/media/typing-code.webp"
            className="absolute inset-0 -z-20 size-full object-cover"
          />
          <div
            className="from-deep via-deep/60 to-deep/10 absolute inset-0 -z-10 bg-gradient-to-r rtl:bg-gradient-to-l"
            aria-hidden="true"
          />
          <div className="max-w-xl">
            <h2 id="watch-title" className="font-display text-2xl font-black sm:text-4xl">
              {t("لا تحفظ الكود، اكتبه بنفسك", "Don't memorize code, write it yourself")}
            </h2>
            <p className="mt-3 leading-relaxed text-white/85">
              {t(
                "معامل تفاعلية داخل المتصفح تجرّب فيها كل فكرة فور شرحها، بدون تثبيت أي برنامج.",
                "Interactive labs in your browser let you try each idea right after it is explained, with nothing to install.",
              )}
            </p>
            <Link
              href={links.freeLesson}
              className="shine bg-signal text-deep mt-6 inline-flex min-h-12 items-center rounded-[var(--radius-control)] px-6 font-black no-underline"
            >
              {t("جرّب درسًا مجانيًا", "Try a free lesson")}
            </Link>
          </div>
        </section>

        {h.showSteps && (
          <section aria-labelledby="how-title" className="reveal flex flex-col gap-8">
            <h2 id="how-title" className="font-display text-ink text-center text-2xl font-black sm:text-4xl">
              {t("تبدأ في ", "Start in ")}
              <span className="scribble">{t("ثلاث خطوات", "three steps")}</span>
            </h2>
            <ol className="grid gap-4 md:grid-cols-3">
              {steps.map((s, i) => (
                <li
                  key={s.title}
                  className="lift border-primary/50 flex flex-col items-center rounded-[var(--radius-card)] border p-5 text-center"
                >
                  <span className="bg-surface-2 grid h-32 w-full place-items-center rounded-[var(--radius-control)]">
                    <span className="bg-primary text-primary-ink grid size-14 place-items-center rounded-full text-2xl font-black">
                      {nf.format(i + 1)}
                    </span>
                  </span>
                  <h3 className="text-ink mt-4 text-lg font-black">{s.title}</h3>
                  <p className="text-muted mt-1 mb-4 max-w-xs text-sm">{s.text}</p>
                  <Link
                    href={s.href}
                    className="shine bg-primary text-primary-ink mt-auto inline-flex min-h-11 items-center rounded-[var(--radius-control)] px-5 text-sm font-bold no-underline"
                  >
                    {s.cta}
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        )}

        {h.showPayment && (
          <section
            aria-labelledby="pay-title"
            className="reveal border-line bg-surface-2 grid items-center gap-6 rounded-[var(--radius-card)] border p-6 sm:p-10 lg:grid-cols-[1fr_1.2fr]"
          >
            <div>
              <h2 id="pay-title" className="font-display text-ink text-2xl font-black sm:text-3xl">
                {t("ادفع بالطريقة التي تناسبك", "Pay the way that suits you")}
              </h2>
              <p className="text-muted mt-3 leading-relaxed">
                {t(
                  "أسعار واضحة بالريال السعودي، وسياسة استرداد معلنة، وبدون اشتراكات خفية.",
                  "Clear prices in Saudi riyals, a published refund policy and no hidden subscriptions.",
                )}
              </p>
              <Link href={`/${locale}/refund-policy`} className="text-primary mt-3 inline-block text-sm font-bold">
                {t("اقرأ سياسة الاسترداد ←", "Read the refund policy →")}
              </Link>
            </div>
            <ul className="flex flex-wrap gap-3">
              {pay.map((p) => (
                <li
                  key={p}
                  className="lift border-line bg-surface text-ink rounded-full border px-5 py-3 text-sm font-bold shadow-sm"
                >
                  {p}
                </li>
              ))}
            </ul>
          </section>
        )}

        {h.showFaq && (
          <section aria-labelledby="faq-title" className="reveal mx-auto flex w-full max-w-3xl flex-col gap-6">
            <h2 id="faq-title" className="font-display text-ink text-center text-2xl font-black sm:text-4xl">
              {t("أسئلة ", "Frequently asked ")}
              <span className="scribble">{t("شائعة", "questions")}</span>
            </h2>
            <div className="flex flex-col gap-3">
              {faqs.map((f) => (
                <details
                  key={f.q}
                  className="border-line bg-surface group rounded-[var(--radius-card)] border px-5 py-1"
                >
                  <summary className="text-ink flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 font-bold">
                    {f.q}
                    <span className="text-primary text-xl transition-transform group-open:rotate-45" aria-hidden="true">
                      +
                    </span>
                  </summary>
                  <p className="text-muted pb-4 leading-relaxed">{f.a}</p>
                </details>
              ))}
            </div>
            <p className="text-center text-sm">
              <Link href={`/${locale}/faq`} className="text-primary font-bold">
                {t("كل الأسئلة الشائعة ←", "All questions →")}
              </Link>
            </p>
          </section>
        )}

        {h.showFinalCta && (
          <section className="bg-deep text-deep-ink relative isolate overflow-hidden rounded-[var(--radius-card)] p-8 text-center sm:p-14">
            <div
              aria-hidden="true"
              className="absolute inset-0 -z-10"
              style={{
                backgroundImage:
                  "radial-gradient(50% 80% at 100% 0%, color-mix(in srgb, var(--color-primary) 55%, transparent), transparent 70%), radial-gradient(40% 70% at 0% 100%, color-mix(in srgb, var(--color-signal) 22%, transparent), transparent 70%)",
              }}
            />
            <h2 className="font-display text-2xl font-black sm:text-4xl">
              {(ar ? h.ctaTitleAr : h.ctaTitleEn) || t("ابدأ اليوم بدرس مجاني", "Start today with a free lesson")}
            </h2>
            <p className="mx-auto mt-3 max-w-xl opacity-90">
              {(ar ? h.ctaSubtitleAr : h.ctaSubtitleEn) ||
                t(
                  "أنشئ حسابك في دقيقة وشاهد بنفسك كيف يصبح الفهم أسهل.",
                  "Create your account in a minute and see how much easier understanding gets.",
                )}
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link
                href={links.signUp}
                className="shine bg-signal text-deep inline-flex min-h-[52px] items-center rounded-full px-8 text-base font-black no-underline"
              >
                {t("أنشئ حسابًا مجانيًا", "Create a free account")}
              </Link>
              <Link
                href={links.freeLesson}
                className="inline-flex min-h-[52px] items-center rounded-full border border-white/50 px-8 text-base font-bold text-white no-underline"
              >
                {t("جرّب درسًا مجانيًا", "Try a free lesson")}
              </Link>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

type IconName = "book" | "flask" | "clock" | "award" | "lock" | "chat" | "wallet";

/** Line icons for the feature list (24px grid, stroke = currentColor). */
const ICON_PATHS: Record<IconName, string[]> = {
  book: ["M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z", "M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5"],
  flask: ["M9 3h6", "M10 3v6L4.5 18.5A1.8 1.8 0 0 0 6 21h12a1.8 1.8 0 0 0 1.5-2.5L14 9V3", "M7.5 15h9"],
  clock: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 7v5l3 2"],
  award: ["M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12z", "M8.5 14 7 21l5-3 5 3-1.5-7"],
  lock: ["M5 11h14v10H5z", "M8 11V7a4 4 0 0 1 8 0v4"],
  chat: ["M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"],
  wallet: ["M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4z", "M4 7V6a2 2 0 0 1 2-2h10", "M16 13.5h.01"],
};

function FeatureIcon({ name }: { name: IconName }) {
  return (
    <svg
      className="size-6"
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
