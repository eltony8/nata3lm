import type { FaqItem, InfoSection } from "@/themes/contracts";

export type InfoPageId = "about" | "faq" | "terms" | "privacy" | "refund";

export type InfoContent = {
  title: string;
  intro: string;
  /** Shown as "آخر تحديث" / "Last updated". Optional (About has none). */
  updated?: string;
  sections: InfoSection[];
  faq?: FaqItem[];
};
