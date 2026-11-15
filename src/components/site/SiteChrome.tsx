import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { loadSiteSettings } from "@/server/modules/settings/controller/site.queries";

/**
 * Site-wide pieces controlled from /admin/site: the announcement bar on top and the floating
 * WhatsApp support button (Saudi students expect WhatsApp support). Cached with the site settings.
 */
export async function AnnouncementBar({ locale }: { locale: Locale }) {
  const s = await loadSiteSettings();
  const text = locale === "ar" ? s.announcementAr : s.announcementEn || s.announcementAr;
  if (!text) return null;
  const href = s.announcementLink
    ? s.announcementLink.startsWith("/")
      ? `/${locale}${s.announcementLink}`
      : s.announcementLink
    : null;
  const body = <span className="font-bold">{text}</span>;
  return (
    <div
      role="region"
      aria-label={locale === "ar" ? "إعلان" : "Announcement"}
      className="bg-primary text-primary-ink px-4 py-2 text-center text-sm"
    >
      {href ? (
        <Link
          href={href}
          className="text-primary-ink underline-offset-4 hover:underline"
          {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        >
          {body} ←
        </Link>
      ) : (
        body
      )}
    </div>
  );
}

export async function WhatsappButton({ locale }: { locale: Locale }) {
  const s = await loadSiteSettings();
  if (!s.showWhatsappButton || !s.whatsapp) return null;
  const msg = encodeURIComponent(
    locale === "ar" ? "السلام عليكم، عندي استفسار عن منصة نتعلم" : "Hi, I have a question about Nata3lm",
  );
  return (
    <>
      {/* Room under the footer so the floating button never covers its last line. */}
      <div aria-hidden="true" className="h-20 print:hidden" />
      <a
        href={`https://wa.me/${s.whatsapp}?text=${msg}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={locale === "ar" ? "كلّمنا على واتساب" : "Chat with us on WhatsApp"}
        className="fixed end-4 bottom-4 z-40 flex size-14 items-center justify-center rounded-full bg-[#25d366] text-white shadow-lg transition-transform hover:scale-105 focus-visible:outline-offset-4 print:hidden"
      >
        <svg viewBox="0 0 32 32" className="size-7" fill="currentColor" aria-hidden="true">
          <path d="M16.04 3C9.4 3 4 8.34 4 14.9c0 2.1.56 4.15 1.62 5.95L4 29l8.4-1.6a12.2 12.2 0 0 0 3.64.55h.01C22.68 27.95 28 22.6 28 16.04 28 9.5 22.67 3 16.04 3Zm0 22.5c-1.17 0-2.32-.2-3.4-.6l-.5-.18-4.98.95.98-4.8-.2-.5A9.9 9.9 0 0 1 6.1 14.9c0-5.43 4.46-9.85 9.95-9.85 5.46 0 9.9 4.84 9.9 10.99 0 5.42-4.45 9.46-9.9 9.46Zm5.43-7.4c-.3-.15-1.76-.86-2.03-.96-.27-.1-.47-.15-.67.15s-.77.96-.94 1.15c-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.47-.89-.78-1.49-1.75-1.66-2.05-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.6-.92-2.2-.24-.57-.49-.5-.67-.5h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1-1.04 2.45s1.07 2.85 1.22 3.05c.15.2 2.1 3.2 5.08 4.48.71.3 1.27.49 1.7.62.71.23 1.36.2 1.88.12.57-.08 1.76-.71 2-1.4.25-.7.25-1.29.18-1.41-.08-.13-.27-.2-.57-.35Z" />
        </svg>
      </a>
    </>
  );
}
