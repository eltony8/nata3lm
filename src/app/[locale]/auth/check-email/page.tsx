import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { CheckEmailActions } from "./check-email-actions";

export async function generateMetadata({ params }: PageProps<"/[locale]/auth/check-email">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return {
    title: dict.auth.checkEmail.title,
  };
}

async function CheckEmailContent({
  locale,
  searchParams,
}: {
  locale: Locale;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const email = typeof sp?.email === "string" ? sp.email : "";

  const [dict, theme] = await Promise.all([getDictionary(locale), getActiveTheme()]);
  const { AuthLayout } = await loadSlots(theme.id);
  const base = { locale, dict, options: theme.options };

  const description = dict.auth.checkEmail.description.replace("{email}", email || "…");

  return (
    <AuthLayout {...base} title={dict.auth.checkEmail.title} subtitle={description}>
      <CheckEmailActions email={email} locale={locale} dict={dict} />
    </AuthLayout>
  );
}

export default async function CheckEmailPage({ params, searchParams }: PageProps<"/[locale]/auth/check-email">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <Suspense fallback={<div className="bg-surface min-h-screen" />}>
      <CheckEmailContent locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}
