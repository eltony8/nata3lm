import Link from "next/link";
import { locale as localeParam } from "next/root-params";
import { defaultLocale, isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export default async function NotFound() {
  const raw = await localeParam();
  const locale = isLocale(raw) ? raw : defaultLocale;
  const dict = await getDictionary(locale);
  return (
    <main id="main" className="flex flex-1 flex-col items-center justify-center gap-5 px-4 py-24 text-center">
      <p className="font-display text-primary text-6xl font-extrabold" aria-hidden="true">
        <bdi>404</bdi>
      </p>
      <h1 className="font-display text-2xl font-bold">{dict.notFound.title}</h1>
      <Link
        href={`/${locale}`}
        className="bg-primary text-primary-ink inline-flex min-h-11 items-center rounded-[var(--radius-control)] px-5 font-bold no-underline"
      >
        {dict.notFound.back}
      </Link>
    </main>
  );
}
