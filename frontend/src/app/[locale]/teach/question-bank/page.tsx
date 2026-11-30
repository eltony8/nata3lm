import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@shared/i18n";
import { requireUser } from "@/server/auth/session";
import { can } from "@/server/common/permissions";
import {
  loadLinkableCoursesForBank,
  loadMyQuestionBanks,
} from "@/server/modules/assessments/controller/assessments.queries";
import { TeachShell } from "@/components/assessment/TeachShell";
import { QuestionBankListClient } from "@/components/assessment/QuestionBankListClient";

export const instant = false;

type Props = { params: Promise<{ locale: string }> };

export default async function QuestionBankPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface min-h-screen" />}>
      <Content locale={locale} />
    </Suspense>
  );
}

async function Content({ locale }: { locale: Locale }) {
  const path = `/${locale}/teach/question-bank`;
  const user = await requireUser(locale, path);
  if (!can(user, "courses.create") && !can(user, "courses.manage_any")) notFound();

  const [banks, courses] = await Promise.all([loadMyQuestionBanks(user), loadLinkableCoursesForBank(user)]);

  return (
    <TeachShell locale={locale} user={user} path={path}>
      <QuestionBankListClient
        locale={locale}
        banks={banks.map((b) => ({
          id: b.id,
          titleAr: b.titleAr,
          titleEn: b.titleEn,
          descriptionAr: b.descriptionAr,
          itemCount: b.itemCount,
          courses: b.courses,
        }))}
        courses={courses}
      />
    </TeachShell>
  );
}
