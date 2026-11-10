import type { Locale } from "@/i18n/config";
import type { InfoContent, InfoPageId } from "./types";
import { about as aboutAr } from "./about.ar";
import { about as aboutEn } from "./about.en";
import { faq as faqAr } from "./faq.ar";
import { faq as faqEn } from "./faq.en";
import { privacy as privacyAr } from "./privacy.ar";
import { privacy as privacyEn } from "./privacy.en";
import { refund as refundAr } from "./refund.ar";
import { refund as refundEn } from "./refund.en";
import { terms as termsAr } from "./terms.ar";
import { terms as termsEn } from "./terms.en";

const pages: Record<InfoPageId, Record<Locale, InfoContent>> = {
  about: { ar: aboutAr, en: aboutEn },
  faq: { ar: faqAr, en: faqEn },
  terms: { ar: termsAr, en: termsEn },
  privacy: { ar: privacyAr, en: privacyEn },
  refund: { ar: refundAr, en: refundEn },
};

export function getInfoContent(page: InfoPageId, locale: Locale): InfoContent {
  const pageContent = pages[page];
  if (!pageContent) {
    throw new Error(`Unknown info page: ${page}`);
  }
  return pageContent[locale];
}

export * from "./types";
