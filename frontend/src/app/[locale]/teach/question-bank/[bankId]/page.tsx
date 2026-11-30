import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@shared/i18n";
import { requireUser } from "@/server/auth/session";
import { can } from "@/server/common/permissions";
import {
  loadLinkableCoursesForBank,
  loadQuestionBankDetail,
} from "@/server/modules/assessments/controller/assessments.queries";
import { TeachShell } from "@/components/assessment/TeachShell";
import { QuestionBankDetailClient } from "@/components/assessment/QuestionBankDetailClient";
import type { EditableQuestion } from "@/components/assessment/QuestionBuilderForm";

export const instant = false;

type Props = { params: Promise<{ locale: string; bankId: string }> };

export default async function QuestionBankDetailPage({ params }: Props) {
  const { locale, bankId } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface min-h-screen" />}>
      <Content locale={locale} bankId={bankId} />
    </Suspense>
  );
}

async function Content({ locale, bankId }: { locale: Locale; bankId: string }) {
  const path = `/${locale}/teach/question-bank/${bankId}`;
  const user = await requireUser(locale, path);
  if (!can(user, "courses.create") && !can(user, "courses.manage_any")) notFound();

  let detail;
  try {
    detail = await loadQuestionBankDetail(user, bankId);
  } catch {
    notFound();
  }

  const courses = await loadLinkableCoursesForBank(user);

  return (
    <TeachShell locale={locale} user={user} path={`/${locale}/teach/question-bank`}>
      <QuestionBankDetailClient
        locale={locale}
        bank={detail.bank}
        linkedCourseIds={detail.courses.map((c) => c.courseId)}
        allCourses={courses}
        items={detail.items.map((i): EditableQuestion => ({
          id: i.id,
          type: i.type,
          promptEn: i.promptEn,
          promptAr: i.promptAr,
          data: i.data as Record<string, unknown>,
          answer: i.answer,
          explanationAr: i.explanationAr,
          points: i.points,
        }))}
      />
    </TeachShell>
  );
}
