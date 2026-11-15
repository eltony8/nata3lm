import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { CurrentUser } from "@/server/auth/session";
import { loadTeacherDashboard } from "@/server/modules/reports/controller/admin.queries";
import { num, sar, Stat, StatGrid } from "./ui";

/**
 * Teacher dashboard numbers (T-014): my students, questions waiting, submissions to grade, my
 * earnings, and a report link per course. Shown at the top of `/teach`.
 */
export async function TeacherSummary({ locale, user }: { locale: Locale; user: CurrentUser }) {
  const ar = locale === "ar";
  const d = await loadTeacherDashboard(user);
  if (!d.courses.length && d.earnings === 0) return null;
  const sum = (k: "students" | "unansweredQuestions" | "ungradedSubmissions") =>
    d.courses.reduce((s, c) => s + c[k], 0);
  return (
    <section aria-label={ar ? "ملخص" : "Summary"} className="flex flex-col gap-3">
      <StatGrid>
        <Stat label={ar ? "طلابي" : "My students"} value={num(sum("students"), locale)} />
        <Stat
          label={ar ? "أسئلة مستنية رد" : "Questions waiting"}
          value={num(sum("unansweredQuestions"), locale)}
          tone={sum("unansweredQuestions") ? "alert" : "default"}
        />
        <Stat
          label={ar ? "واجبات مستنية تصحيح" : "To grade"}
          value={num(sum("ungradedSubmissions"), locale)}
          href={`/${locale}/teach/grading`}
          tone={sum("ungradedSubmissions") ? "alert" : "default"}
        />
        <Stat label={ar ? "أرباحي المستحقة" : "My earnings owed"} value={sar(d.earnings, locale)} />
      </StatGrid>
      {d.courses.some((c) => c.status === "published") && (
        <ul className="flex flex-wrap gap-2 text-sm">
          {d.courses
            .filter((c) => c.status === "published")
            .map((c) => (
              <li key={c.id}>
                <Link
                  href={`/${locale}/teach/courses/${c.id}/reports`}
                  className="border-line text-ink hover:border-primary inline-flex min-h-[38px] items-center rounded-full border px-3 text-xs font-bold no-underline"
                >
                  📊 {ar ? c.titleAr : c.titleEn} · {num(c.students, locale)}
                </Link>
              </li>
            ))}
        </ul>
      )}
    </section>
  );
}
