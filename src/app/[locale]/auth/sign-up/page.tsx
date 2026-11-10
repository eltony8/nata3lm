import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { googleEnabled } from "@/server/auth/auth";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { SignUpForm } from "./sign-up-form";

export async function generateMetadata({ params }: PageProps<"/[locale]/auth/sign-up">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return {
    title: dict.auth.signUp.title,
    description: dict.auth.signUp.subtitle,
  };
}

export default async function SignUpPage({ params }: PageProps<"/[locale]/auth/sign-up">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const [dict, theme] = await Promise.all([getDictionary(locale), getActiveTheme()]);
  const { AuthLayout } = await loadSlots(theme.id);
  const base = { locale, dict, options: theme.options };

  return (
    <AuthLayout {...base} title={dict.auth.signUp.title} subtitle={dict.auth.signUp.subtitle}>
      <SignUpForm locale={locale} dict={dict} googleEnabled={googleEnabled} />
    </AuthLayout>
  );
}
