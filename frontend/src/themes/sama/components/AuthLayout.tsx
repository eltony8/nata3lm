import Link from "next/link";
import type { AuthLayoutProps } from "../../contracts";
import { Logo } from "./Logo";

/** Sign in / sign up: a navy side panel with what the student gets, and the form on white. */
export function AuthLayout({ children, title, subtitle, locale, dict }: AuthLayoutProps) {
  const ar = locale === "ar";
  const points = ar
    ? ["شرح كل محاضرة في دروس قصيرة", "كويزات وامتحانات زي الحقيقة", "تقدمك محفوظ ونقاط على كل درس"]
    : [
        "Every lecture in short lessons",
        "Quizzes and exams like the real ones",
        "Progress saved, points for every lesson",
      ];
  return (
    <div className="bg-bg grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <aside className="bg-deep text-deep-ink hidden flex-col justify-between p-10 lg:flex">
        <Link href={`/${locale}`} className="no-underline" aria-label={dict.brand}>
          <Logo size={38} inverted />
        </Link>
        <div>
          <p className="font-display text-3xl leading-snug font-black">
            {dict.hero.title} {dict.hero.titleAccent}
          </p>
          <ul className="mt-6 grid gap-3 text-white/85">
            {points.map((p) => (
              <li key={p} className="flex items-center gap-3">
                <span
                  className="bg-signal text-ink grid size-6 place-items-center rounded-full text-xs font-black"
                  aria-hidden="true"
                >
                  ✓
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-white/60">© {dict.brand}</p>
      </aside>

      <div className="flex flex-col items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 text-center">
            <Link href={`/${locale}`} className="inline-flex no-underline lg:hidden" aria-label={dict.brand}>
              <Logo size={40} />
            </Link>
            <h1 className="font-display text-ink mt-4 text-2xl font-black">{title}</h1>
            {subtitle && <p className="text-muted mt-1.5 text-sm">{subtitle}</p>}
          </div>
          <div className="border-line bg-surface rounded-[var(--radius-card)] border p-6 shadow-sm sm:p-8">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
