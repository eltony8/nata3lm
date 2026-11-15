import Link from "next/link";
import type { Locale } from "@shared/i18n";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatSar } from "@shared/money";
import type { ProductWithItems } from "@/server/modules/commerce/service/products.service";

type PriceBoxProps = {
  products: ProductWithItems[];
  locale: Locale;
  dict: Dictionary;
};

export function PriceBox({ products, locale, dict }: PriceBoxProps) {
  if (!products.length) {
    return (
      <div className="border-line bg-surface rounded-[var(--radius-card)] border p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <span className="font-display text-ink text-lg font-bold">{dict.catalog.enrollmentTitle}</span>
          <span className="border-line bg-surface-2 text-muted rounded-[var(--radius-control)] border px-2.5 py-0.5 text-xs font-bold">
            {dict.catalog.enrollmentComingSoon}
          </span>
        </div>
        <p className="text-muted mb-6 text-sm leading-relaxed">{dict.catalog.enrollmentPlaceholder}</p>
        <button
          type="button"
          disabled
          className="border-line bg-surface-2 text-muted w-full cursor-not-allowed rounded-[var(--radius-control)] border px-4 py-3 text-center text-sm font-bold opacity-75"
        >
          {dict.catalog.enrollmentPlaceholder}
        </button>
      </div>
    );
  }

  const typeLabels: Record<string, { ar: string; en: string }> = {
    term: { ar: "فصل دراسي", en: "Term" },
    lifetime: { ar: "مدى الحياة", en: "Lifetime" },
    bundle: { ar: "باقة شاملة", en: "Bundle" },
    lesson: { ar: "درس منفرد", en: "Single Lesson" },
  };

  return (
    <div className="border-line bg-surface rounded-[var(--radius-card)] border p-6 shadow-xs">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="font-display text-ink text-xl font-bold">{dict.catalog.enrollmentTitle}</h2>
        <span className="bg-primary/10 text-primary rounded-[var(--radius-control)] px-3 py-1 text-xs font-bold">
          {locale === "ar" ? "اشتراك فوري" : "Instant Access"}
        </span>
      </div>

      <div className="flex flex-col gap-4">
        {products.map((product) => {
          if (!product) return null;
          const title = locale === "ar" ? product.titleAr : product.titleEn;
          const typeBadge = typeLabels[product.type]?.[locale] ?? product.type;
          const priceFormatted = formatSar(product.priceHalalas, locale);
          const oldPriceFormatted = product.oldPriceHalalas ? formatSar(product.oldPriceHalalas, locale) : null;

          return (
            <div
              key={product.id}
              className="border-line hover:border-primary/50 bg-surface-2/50 relative flex flex-col gap-3 rounded-[var(--radius-card)] border p-4 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="border-line bg-surface text-muted mb-1 inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold">
                    {typeBadge}
                  </span>
                  <h3 className="font-display text-ink text-base font-bold">{title}</h3>
                </div>
                <div className="text-end">
                  <div className="font-display text-primary text-xl font-extrabold">{priceFormatted}</div>
                  {oldPriceFormatted && <div className="text-muted text-xs line-through">{oldPriceFormatted}</div>}
                </div>
              </div>

              {product.installmentsAllowed && (
                <div className="bg-signal-soft/50 text-signal-ink flex items-center gap-1.5 rounded-[var(--radius-control)] px-2.5 py-1 text-xs font-medium">
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect width="18" height="18" x="3" y="3" rx="2" />
                    <path d="M3 9h18" />
                    <path d="M9 21V9" />
                  </svg>
                  <span>
                    {locale === "ar"
                      ? `أو ${product.installmentDates.length || 3} أقساط ميسّرة`
                      : `Or ${product.installmentDates.length || 3} flexible installments`}
                  </span>
                </div>
              )}

              <Link
                href={`/${locale}/app/checkout/${product.id}`}
                className="bg-primary hover:bg-primary-hover text-surface mt-1 flex min-h-[44px] w-full items-center justify-center rounded-[var(--radius-control)] px-4 py-2.5 text-center text-sm font-bold no-underline transition-colors"
              >
                {locale === "ar" ? "اشترك الآن" : "Enroll Now"}
              </Link>
            </div>
          );
        })}
      </div>

      <div className="border-line text-muted mt-5 border-t pt-4 text-center text-xs">
        <Link href={`/${locale}/app/redeem`} className="text-primary font-bold hover:underline">
          {dict.checkout.haveCode} {dict.checkout.redeemHere}
        </Link>
      </div>
    </div>
  );
}
