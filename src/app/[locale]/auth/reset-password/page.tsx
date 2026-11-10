import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { ResetPasswordForm } from "./reset-password-form";

export async function generateMetadata({ params }: PageProps<"/[locale]/auth/reset-password">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return {
    title: dict.auth.resetPassword.title,
    description: dict.auth.resetPassword.subtitle,
  };
}

async function ResetPasswordContent({
  locale,
  searchParams,
}: {
  locale: Locale;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const token = typeof sp?.token === "string" ? sp.token : "";

  const [dict, theme] = await Promise.all([getDictionary(locale), getActiveTheme()]);
  const { AuthLayout } = await loadSlots(theme.id);
  const base = { locale, dict, options: theme.options };

  return (
    <AuthLayout {...base} title={dict.auth.resetPassword.title} subtitle={dict.auth.resetPassword.subtitle}>
      <ResetPasswordForm token={token} locale={locale} dict={dict} />
    </AuthLayout>
  );
}

export default async function ResetPasswordPage({ params, searchParams }: PageProps<"/[locale]/auth/reset-password">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <Suspense fallback={<div className="bg-surface min-h-screen" />}>
      <ResetPasswordContent locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}
