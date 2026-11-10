import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { googleEnabled } from "@/server/auth/auth";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { SignInForm } from "./sign-in-form";

export async function generateMetadata({ params }: PageProps<"/[locale]/auth/sign-in">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return {
    title: dict.auth.signIn.title,
    description: dict.auth.signIn.subtitle,
  };
}

async function SignInContent({
  locale,
  searchParams,
}: {
  locale: Locale;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const rawNext = typeof sp?.next === "string" ? sp.next : undefined;
  const safeNext = rawNext && rawNext.startsWith(`/${locale}/`) ? rawNext : `/${locale}/app`;
  const resetSuccess = sp?.reset === "success";

  const [dict, theme] = await Promise.all([getDictionary(locale), getActiveTheme()]);
  const { AuthLayout } = await loadSlots(theme.id);
  const base = { locale, dict, options: theme.options };

  return (
    <AuthLayout {...base} title={dict.auth.signIn.title} subtitle={dict.auth.signIn.subtitle}>
      <SignInForm
        locale={locale}
        dict={dict}
        googleEnabled={googleEnabled}
        next={safeNext}
        successNotice={resetSuccess ? dict.auth.resetPassword.successNotice : undefined}
      />
    </AuthLayout>
  );
}

export default async function SignInPage({ params, searchParams }: PageProps<"/[locale]/auth/sign-in">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <Suspense fallback={<div className="bg-surface min-h-screen" />}>
      <SignInContent locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}
