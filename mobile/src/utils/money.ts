import type { Locale, LocalizedText } from '@/types/domain';

/**
 * Formats integer halalas (1 SAR = 100 halalas) for display.
 * Mirrors Nata3lm's shared/money.ts convention.
 */
export function formatSar(halalas: number, locale: Locale): string {
  const amount = halalas / 100;
  try {
    return new Intl.NumberFormat(
      locale === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-SA',
      {
        style: 'currency',
        currency: 'SAR',
        minimumFractionDigits: halalas % 100 === 0 ? 0 : 2,
        maximumFractionDigits: 2,
      }
    ).format(amount);
  } catch {
    return locale === 'ar' ? `${amount.toFixed(0)} ر.س` : `SAR ${amount.toFixed(0)}`;
  }
}

export function pickText(text: LocalizedText, locale: Locale): string {
  return text[locale] || text.ar || text.en;
}
