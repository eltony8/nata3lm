import type { Metadata, Viewport } from "next";
import { Alexandria, Tajawal } from "next/font/google";
import { notFound } from "next/navigation";
import { Suspense, type CSSProperties } from "react";
import { dirOf, isLocale, locales } from "@shared/i18n";
import { getDictionary } from "@/i18n/dictionaries";
import { getActiveTheme } from "@/themes/resolve";
import { AnnouncementBar, WhatsappButton } from "@/components/site/SiteChrome";
import { MobileAppBanner } from "@/components/mobile/MobileAppBanner";
import "../globals.css";

const alexandria = Alexandria({ subsets: ["arabic", "latin"], variable: "--font-alexandria", display: "swap" });
const tajawal = Tajawal({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "700", "800"],
  variable: "--font-tajawal",
  display: "swap",
});

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return {
    title: { default: dict.meta.title, template: `%s · ${dict.brand}` },
    description: dict.meta.description,
    alternates: { languages: { ar: "/ar", en: "/en" } },
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: dict.brand,
    },
    icons: {
      icon: "/icon.svg",
      apple: "/icon.svg",
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0f3d33",
};

export default async function RootLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const theme = await getActiveTheme();

  return (
    <html
      lang={locale}
      dir={dirOf(locale)}
      data-theme={theme.id}
      data-mode={theme.options.mode}
      className={`${alexandria.variable} ${tajawal.variable} antialiased`}
      style={theme.cssVars as CSSProperties}
    >
      <body>
        {/* Admin-controlled announcement bar and WhatsApp button (/admin/site). */}
        <Suspense fallback={null}>
          <AnnouncementBar locale={locale} />
        </Suspense>
        {children}
        <Suspense fallback={null}>
          <WhatsappButton locale={locale} />
        </Suspense>
        <Suspense fallback={null}>
          <MobileAppBanner locale={locale} />
        </Suspense>
      </body>
    </html>
  );
}
