import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { isLocale } from "@shared/i18n";
import { getDictionary } from "@/i18n/dictionaries";
import { loadPublicCourse } from "@/server/modules/catalog/controller/catalog.queries";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { loadLessonPlayer } from "@/server/modules/lessons/controller/lessons.queries";
import { BlockRenderer } from "@/components/lesson/BlockRenderer";
import { AttachmentsList } from "@/components/lesson/AttachmentsList";
import { LessonOutline } from "@/components/lesson/LessonOutline";
import { ProtectedVideo } from "@/components/lesson/ProtectedVideo";
import { VideoNotes } from "@/components/lesson/VideoNotes";
import { AiTutor } from "@/components/lesson/AiTutor";
import { LessonEngagement } from "@/components/engagement/LessonEngagement";
import { getCurrentUser } from "@/server/auth/session";
import { loadCourseProgress } from "@/server/modules/engagement/controller/engagement.queries";

type Props = {
  params: Promise<{ locale: string; course: string; lesson: string }>;
};

export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, course, lesson } = await params;
  if (!isLocale(locale)) return {};
  // Titles of published lessons are public (the outline shows them); locked content stays out.
  const data = await loadPublicCourse(course);
  const found = data?.units.flatMap((u) => u.lessons).find((l) => l.slug === lesson);
  if (!data || !found) return { title: (await getDictionary(locale)).brand };
  const ar = locale === "ar";
  return { title: `${ar ? found.titleAr : found.titleEn} · ${ar ? data.course.titleAr : data.course.titleEn}` };
}

export default async function LessonPage({ params }: Props) {
  const { locale, course, lesson } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <Suspense fallback={<LessonSkeleton locale={locale} />}>
      <LessonPlayerContent locale={locale} courseSlug={course} lessonSlug={lesson} />
    </Suspense>
  );
}

async function LessonPlayerContent({
  locale,
  courseSlug,
  lessonSlug,
}: {
  locale: "ar" | "en";
  courseSlug: string;
  lessonSlug: string;
}) {
  const [dict, theme, res] = await Promise.all([
    getDictionary(locale),
    getActiveTheme(),
    loadLessonPlayer(courseSlug, lessonSlug),
  ]);

  if (res.status === "not_found") {
    notFound();
  }

  const { LessonLayout } = await loadSlots(theme.id);
  const base = { locale, dict, options: theme.options };
  const courseHref = `/${locale}/courses/${courseSlug}`;
  const signInHref = `/${locale}/auth/sign-in?next=/${locale}/learn/${courseSlug}/${lessonSlug}`;

  // 1. Locked Paywall View
  if (res.status === "locked") {
    const courseTitle = locale === "ar" ? res.course.titleAr : res.course.titleEn;
    const lessonTitle = locale === "ar" ? res.lesson.titleAr : res.lesson.titleEn;

    return (
      <div className="bg-surface-2 flex min-h-screen flex-col items-center justify-center p-4">
        <div className="border-line bg-surface w-full max-w-lg rounded-2xl border p-8 text-center shadow-lg">
          <div className="bg-primary-soft text-primary mx-auto mb-4 flex size-16 items-center justify-center rounded-full text-3xl">
            🔒
          </div>

          <span className="text-muted mb-1 block text-xs font-bold tracking-wider uppercase">{courseTitle}</span>
          <h1 className="font-display text-ink text-2xl font-black">{lessonTitle}</h1>
          <p className="text-primary mt-2 text-sm font-bold">
            {locale === "ar" ? "الدرس ده متاح للمشتركين فقط" : "This lesson is for subscribers only"}
          </p>

          <p className="text-muted mt-3 text-sm leading-relaxed">
            {locale === "ar"
              ? "هذا الدرس متاح فقط للمشتركين في المقرر. يمكنك الاشتراك والوصول لكافة المحاضرات والتطبيقات من صفحة المقرر."
              : "This lesson is available to enrolled students only. You can enroll and get full access from the course page."}
          </p>

          <div className="mt-8 flex flex-col gap-3">
            <Link
              href={courseHref}
              className="bg-primary text-primary-ink inline-flex min-h-[46px] items-center justify-center rounded-[var(--radius-control)] px-6 text-xs font-black no-underline shadow-xs transition-opacity hover:opacity-90"
            >
              {locale === "ar" ? "الاشتراك من صفحة المادة" : "Enroll from course page"}
            </Link>

            {res.signInRequired && (
              <Link
                href={signInHref}
                className="border-line bg-surface text-ink hover:bg-surface-2 inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] border px-6 text-xs font-bold no-underline transition-colors"
              >
                {locale === "ar" ? "سجّل دخول لحسابك" : "Sign in to your account"}
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 2. Unlocked Active Lesson Player
  const { course, lesson, body, images, playback, attachments, outline, prev, next, canInteract } = res.data;

  const courseTitle = locale === "ar" ? course.titleAr : course.titleEn;
  const lessonTitle = locale === "ar" ? lesson.titleAr : lesson.titleEn;
  // T-013: ticks on completed lessons in the outline (signed-in viewers).
  const viewer = await getCurrentUser();
  const courseProgress = viewer ? await loadCourseProgress(viewer, course.id) : null;
  const done = courseProgress ? courseProgress.lessons.filter((l) => l.completed).map((l) => l.lessonId) : [];
  const initialPositionSec = courseProgress?.lessons.find((l) => l.lessonId === lesson.id)?.positionSec ?? 0;

  return (
    <LessonLayout
      {...base}
      courseHref={courseHref}
      courseTitle={courseTitle}
      prevHref={prev ? `/${locale}/learn/${courseSlug}/${prev.slug}` : null}
      nextHref={next ? `/${locale}/learn/${courseSlug}/${next.slug}` : null}
      prevLocked={prev?.locked}
      nextLocked={next?.locked}
      outline={<LessonOutline units={outline} courseSlug={courseSlug} locale={locale} done={done} />}
    >
      <article className="space-y-6">
        {/* Video Player */}
        {playback && (
          <div>
            {playback.kind === "embed" || playback.kind === "video" ? (
              // Anti-piracy: moving watermark, container fullscreen, no PiP/right-click.
              <ProtectedVideo
                url={playback.url}
                kind={playback.kind}
                title={locale === "ar" ? "فيديو الدرس" : "Lesson video"}
                watermark={res.data.watermark}
                opacity={res.data.watermarkOpacity}
                locale={locale}
                initialPositionSec={initialPositionSec}
              />
            ) : (
              <div className="border-line bg-surface-2 text-muted my-4 rounded-xl border border-dashed p-8 text-center text-xs">
                {locale === "ar" ? "الفيديو غير متوفر حالياً" : "Video currently unavailable"}
              </div>
            )}
          </div>
        )}

        {/* Lesson Header Title & Meta */}
        <header className="border-line border-b pb-5">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {lesson.isFreePreview && (
              <span className="bg-signal-soft text-signal-ink rounded-full px-2.5 py-0.5 text-[10px] font-bold">
                {locale === "ar" ? "معاينة مجانية" : "Free Preview"}
              </span>
            )}
            {lesson.estimatedMinutes && (
              <span className="text-muted text-xs">
                ⏱ {lesson.estimatedMinutes} {locale === "ar" ? "دقيقة" : "minutes"}
              </span>
            )}
          </div>

          <h1 className="font-display text-ink text-2xl font-black sm:text-3xl">{lessonTitle}</h1>
        </header>

        {/* Attachments */}
        {attachments.length > 0 && <AttachmentsList attachments={attachments} locale={locale} />}

        {/* Lesson Body Blocks */}
        {body && body.blocks.length > 0 && (
          <div className="prose-content">
            <BlockRenderer
              blocks={body.blocks}
              images={images}
              canInteract={canInteract}
              locale={locale}
              signInHref={signInHref}
            />
          </div>
        )}
      </article>

      {/* In-lesson study notes */}
      <div className="mt-6">
        <VideoNotes lessonId={lesson.id} locale={locale} courseTitle={courseTitle} lessonTitle={lessonTitle} />
      </div>

      {/* In-lesson AI course tutor */}
      <div className="mt-6">
        <AiTutor lessonTitle={lessonTitle} courseTitle={courseTitle} />
      </div>

      {/* T-013: progress, favorite and the lesson's Q&A (reads the session). */}
      <div className="mt-8">
        <Suspense fallback={null}>
          <LessonEngagement
            locale={locale}
            lessonId={lesson.id}
            courseId={course.id}
            signInHref={signInHref}
            courseHref={courseHref}
          />
        </Suspense>
      </div>
    </LessonLayout>
  );
}

function LessonSkeleton({ locale }: { locale: string }) {
  return (
    <div className="text-muted animate-pulse p-8 text-center text-xs">
      {locale === "ar" ? "جاري تحميل محتوى الدرس..." : "Loading lesson content..."}
    </div>
  );
}
