import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { loadOnboarding } from "@/server/modules/users/controller/account.queries";

export default async function StudentHomePage({ params }: PageProps<"/[locale]/app">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const user = await requireUser(locale, `/${locale}/app`);
  const [dict, { profile }] = await Promise.all([getDictionary(locale), loadOnboarding(user)]);

  const welcome = dict.app.welcome.replace("{name}", user.name);

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <div>
        <h1 className="font-display text-ink text-2xl font-extrabold sm:text-3xl">{welcome}</h1>
      </div>

      {!profile && (
        <div className="border-line bg-surface flex flex-col items-start justify-between gap-4 rounded-[var(--radius-card)] border p-6 shadow-sm sm:flex-row sm:items-center sm:p-8">
          <div className="flex flex-col gap-1.5">
            <h2 className="font-display text-ink text-lg font-bold">{dict.app.home.completeProfileTitle}</h2>
            <p className="text-muted text-sm leading-[1.7]">{dict.app.home.completeProfileDesc}</p>
          </div>
          <Link
            href={`/${locale}/app/onboarding`}
            className="bg-primary text-primary-ink inline-flex min-h-11 shrink-0 items-center rounded-[var(--radius-control)] px-5 text-sm font-bold no-underline"
          >
            {dict.app.home.completeProfileCta}
          </Link>
        </div>
      )}

      <div className="border-line bg-surface rounded-[var(--radius-card)] border p-6 shadow-sm sm:p-8">
        <h2 className="font-display text-ink mb-2 text-lg font-bold">{dict.app.home.coursesPlaceholderTitle}</h2>
        <p className="text-muted text-sm leading-[1.7]">{dict.app.home.coursesPlaceholderDesc}</p>
      </div>
    </div>
  );
}
