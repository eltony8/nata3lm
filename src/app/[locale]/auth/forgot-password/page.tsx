import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { ForgotPasswordForm } from "./forgot-password-form";

export async function generateMetadata({ params }: PageProps<"/[locale]/auth/forgot-password">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return {
    title: dict.auth.forgotPassword.title,
    description: dict.auth.forgotPassword.subtitle,
  };
}

export default async function ForgotPasswordPage({ params }: PageProps<"/[locale]/auth/forgot-password">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const [dict, theme] = await Promise.all([getDictionary(locale), getActiveTheme()]);
  const { AuthLayout } = await loadSlots(theme.id);
  const base = { locale, dict, options: theme.options };

  return (
    <AuthLayout {...base} title={dict.auth.forgotPassword.title} subtitle={dict.auth.forgotPassword.subtitle}>
      <ForgotPasswordForm locale={locale} dict={dict} />
    </AuthLayout>
  );
}
