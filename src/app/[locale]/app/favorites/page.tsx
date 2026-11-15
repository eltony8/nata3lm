import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { loadFavorites } from "@/server/modules/engagement/controller/engagement.queries";
import { LessonLinkList } from "@/components/engagement/LessonLinkList";

export const instant = false;

type Props = { params: Promise<{ locale: string }> };

export default async function FavoritesPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface-2 h-64 animate-pulse rounded-[var(--radius-card)]" />}>
      <Content locale={locale} />
    </Suspense>
  );
}

async function Content({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  const user = await requireUser(locale, `/${locale}/app/favorites`);
  const rows = await loadFavorites(user);
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <h1 className="font-display text-ink text-2xl font-black">★ {ar ? "المفضلة" : "Favorites"}</h1>
      <LessonLinkList
        locale={locale}
        rows={rows}
        empty={
          ar
            ? "مفيش دروس في المفضلة. دوس ☆ في أي درس عشان تحفظه هنا."
            : "No favorites yet. Tap ☆ on a lesson to save it here."
        }
      />
    </div>
  );
}
