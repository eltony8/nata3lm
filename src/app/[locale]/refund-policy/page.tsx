import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getInfoContent } from "@/content/pages";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { siteLinks } from "@/lib/site-links";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";

export async function generateMetadata({ params }: PageProps<"/[locale]/refund-policy">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const content = getInfoContent("refund", locale);
  return {
    title: content.title,
    description: content.intro,
  };
}

export default async function RefundPolicyPage({ params }: PageProps<"/[locale]/refund-policy">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [dict, theme] = await Promise.all([getDictionary(locale), getActiveTheme()]);
  const { Header, InfoPage, Footer } = await loadSlots(theme.id);
  const base = { locale, dict, options: theme.options };
  const links = siteLinks(locale, dict);
  const content = getInfoContent("refund", locale);

  return (
    <>
      <Header
        {...base}
        links={links.nav}
        alternateHref={links.alternate(locale === "ar" ? "en" : "ar", "/refund-policy")}
        signInHref={links.signIn}
      />
      <main id="main" className="flex-1">
        <InfoPage {...base} {...content} />
      </main>
      <Footer {...base} links={links.footer} year={2026} />
    </>
  );
}
