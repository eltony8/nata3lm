import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@shared/i18n";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { loadLessonEditor } from "@/server/modules/lessons/controller/lessons.queries";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { getAppNav } from "@/app/[locale]/nav-helper";
import { LessonContentEditor, type LessonRevisionItem } from "@/components/lesson-editor/LessonContentEditor";
import type { AttachmentItem } from "@/components/lesson-editor/AttachmentsEditor";

export const instant = false;

type PageProps = {
  params: Promise<{ locale: string; id: string; lessonId: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return { title: `${dict.brand} - محرر محتوى الدرس` };
}

export default async function LessonEditorPage({ params }: PageProps) {
  const { locale, id: courseId, lessonId } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <Suspense fallback={<div className="text-muted p-8 text-center text-xs">جاري تحميل محرر الدرس...</div>}>
      <LessonEditorContent locale={locale as Locale} courseId={courseId} lessonId={lessonId} />
    </Suspense>
  );
}

async function LessonEditorContent({
  locale,
  courseId,
  lessonId,
}: {
  locale: Locale;
  courseId: string;
  lessonId: string;
}) {
  const user = await requireUser(locale, `/${locale}/teach/courses/${courseId}/lessons/${lessonId}`);

  let editorData;
  try {
    editorData = await loadLessonEditor(user, lessonId);
  } catch {
    notFound();
  }

  const [dict, theme] = await Promise.all([getDictionary(locale), getActiveTheme()]);

  const { AppShell } = await loadSlots(theme.id);
  const { nav, isAdmin, capabilities } = getAppNav(user, locale, dict, `/${locale}/teach`);
  const base = { locale, dict, options: theme.options, capabilities };

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={isAdmin}>
      <LessonContentEditor
        course={editorData.course}
        lesson={editorData.lesson}
        attachments={editorData.attachments as unknown as AttachmentItem[]}
        // The admin's decision note is `decisionNote` in the DB; map it explicitly (no cast) so it shows.
        revisions={editorData.revisions.map((r): LessonRevisionItem => ({
          id: r.id,
          lessonId: r.lessonId,
          authorId: r.authorId,
          status: r.status,
          note: r.note,
          adminNote: r.decisionNote,
          createdAt: r.createdAt,
        }))}
        mode={editorData.mode}
        locale={locale}
      />
    </AppShell>
  );
}
