import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { loadOnboarding } from "@/server/modules/users/controller/account.queries";
import { OnboardingForm } from "./onboarding-form";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/onboarding">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return {
    title: dict.app.onboarding.title,
    description: dict.app.onboarding.subtitle,
  };
}

export default async function OnboardingPage({ params }: PageProps<"/[locale]/app/onboarding">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const user = await requireUser(locale, `/${locale}/app/onboarding`);
  const [dict, { profile, reference }] = await Promise.all([getDictionary(locale), loadOnboarding(user)]);

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div>
        <h1 className="font-display text-ink text-2xl font-bold sm:text-3xl">{dict.app.onboarding.title}</h1>
        <p className="text-muted mt-2 text-sm leading-[1.7]">{dict.app.onboarding.subtitle}</p>
      </div>

      <div className="border-line bg-surface rounded-[var(--radius-card)] border p-6 shadow-sm sm:p-8">
        <OnboardingForm locale={locale} dict={dict} reference={reference} profile={profile} />
      </div>
    </div>
  );
}
