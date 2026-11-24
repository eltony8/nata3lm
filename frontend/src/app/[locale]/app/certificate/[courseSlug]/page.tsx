import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@shared/i18n";
import { requireUser } from "@/server/auth/session";
import { loadPublicCourse } from "@/server/modules/catalog/controller/catalog.queries";
import { loadCourseProgress } from "@/server/modules/engagement/controller/engagement.queries";
import { CertificateView } from "@/components/certificate/CertificateView";

export const instant = false;

interface Props {
  params: Promise<{ locale: string; courseSlug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, courseSlug } = await params;
  if (!isLocale(locale)) return {};
  const data = await loadPublicCourse(courseSlug);
  const title = locale === "ar" ? data?.course.titleAr : data?.course.titleEn;
  return {
    title: locale === "ar" ? `شهادة إتمام ${title || "المقرر"}` : `Certificate: ${title || "Course"}`,
  };
}

export default async function CertificatePage({ params }: Props) {
  const { locale, courseSlug } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <div className="px-4 py-6 sm:px-6 sm:py-10">
      <Suspense fallback={<div className="bg-surface h-96 animate-pulse rounded-3xl" />}>
        <CertificateContent locale={locale} courseSlug={courseSlug} />
      </Suspense>
    </div>
  );
}

async function CertificateContent({ locale, courseSlug }: { locale: Locale; courseSlug: string }) {
  const user = await requireUser(locale, `/${locale}/app/certificate/${courseSlug}`);
  const data = await loadPublicCourse(courseSlug);
  if (!data) notFound();

  const progress = await loadCourseProgress(user, data.course.id);
  const isCompleted =
    progress.percent === 100 || (progress.totalLessons > 0 && progress.completedLessons >= progress.totalLessons);

  const courseTitle = locale === "ar" ? data.course.titleAr : data.course.titleEn;
  const certificateId = `NAT-CERT-${data.course.id.slice(0, 6).toUpperCase()}-${user.id.slice(0, 6).toUpperCase()}`;

  const today = new Date();
  const issuedDate = today.toLocaleDateString(locale === "ar" ? "ar-SA" : "en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const issuedHijri = new Intl.DateTimeFormat(locale === "ar" ? "ar-SA-u-ca-islamic" : "en-US-u-ca-islamic", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(today);

  return (
    <CertificateView
      locale={locale}
      studentName={user.name || (locale === "ar" ? "طالب منصة نتعلم" : "Nata3lm Student")}
      courseTitle={courseTitle}
      courseSlug={courseSlug}
      certificateId={certificateId}
      issuedDate={issuedDate}
      issuedHijri={issuedHijri}
      isCompleted={isCompleted}
      percent={progress.percent}
      completedLessons={progress.completedLessons}
      totalLessons={progress.totalLessons}
    />
  );
}
