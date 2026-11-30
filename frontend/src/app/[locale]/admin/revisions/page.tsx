import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@shared/i18n";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { can } from "@/server/common/permissions";
import { loadPendingRevisions, loadLessonEditor } from "@/server/modules/lessons/controller/lessons.queries";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { getAppNav } from "@/app/[locale]/nav-helper";
import type { LessonBody } from "@shared/lesson-body";
import type { VideoSource } from "@shared/video";
import { RevisionsManager, type PendingRevisionView } from "./revisions-manager";

export const instant = false;

type PageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return { title: `${dict.brand} - مراجعة تعديلات الدروس` };
}

export default async function AdminRevisionsPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <Suspense fallback={<div className="text-muted p-8 text-center text-xs">جاري تحميل مراجعات الدروس...</div>}>
      <AdminRevisionsContent locale={locale as Locale} />
    </Suspense>
  );
}

async function AdminRevisionsContent({ locale }: { locale: Locale }) {
  const user = await requireUser(locale, `/${locale}/admin/revisions`);
  if (!can(user, "courses.manage_any")) {
    notFound();
  }

  const [dict, theme, pendingList] = await Promise.all([
    getDictionary(locale),
    getActiveTheme(),
    loadPendingRevisions(user),
  ]);

  // Load editor data for each pending revision to obtain proposed and current bodies/videos
  const enrichedRevisions: PendingRevisionView[] = await Promise.all(
    pendingList.map(async (rev) => {
      try {
        const editorData = await loadLessonEditor(user, rev.lessonId);
        const activeRevision = editorData.revisions.find((r) => r.id === rev.id);
        return {
          id: rev.id,
          lessonId: rev.lessonId,
          lessonTitleAr: rev.lessonTitleAr,
          lessonTitleEn: rev.lessonTitleEn,
          courseId: rev.courseId,
          courseTitleAr: rev.courseTitleAr,
          authorId: rev.authorId,
          note: rev.note,
          createdAt: rev.createdAt,
          proposedBody: (activeRevision?.body as unknown as LessonBody) || null,
          proposedVideo: (activeRevision?.video as unknown as VideoSource) || null,
          currentBody: (editorData.lesson.body as unknown as LessonBody) || null,
          currentVideo: (editorData.lesson.video as unknown as VideoSource) || null,
        };
      } catch {
        return {
          id: rev.id,
          lessonId: rev.lessonId,
          lessonTitleAr: rev.lessonTitleAr,
          lessonTitleEn: rev.lessonTitleEn,
          courseId: rev.courseId,
          courseTitleAr: rev.courseTitleAr,
          authorId: rev.authorId,
          note: rev.note,
          createdAt: rev.createdAt,
          proposedBody: null,
          proposedVideo: null,
          currentBody: null,
          currentVideo: null,
        };
      }
    }),
  );

  const { AppShell } = await loadSlots(theme.id);
  const { nav, isAdmin, capabilities } = getAppNav(user, locale, dict, `/${locale}/admin/revisions`);
  const base = { locale, dict, options: theme.options, capabilities };

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={isAdmin}>
      <RevisionsManager revisions={enrichedRevisions} locale={locale} />
    </AppShell>
  );
}
