import { describe, expect, it } from "vitest";
import { getInfoContent, type InfoPageId } from "@/content/pages";
import { locales } from "@/i18n/config";

const pageIds: InfoPageId[] = ["about", "faq", "terms", "privacy", "refund"];
const idRegex = /^[a-z0-9-]+$/;

describe("info pages content", () => {
  it("every page has AR and EN content", () => {
    for (const pageId of pageIds) {
      for (const locale of locales) {
        const content = getInfoContent(pageId, locale);
        expect(content, `${pageId}.${locale}`).toBeDefined();
        expect(content.title.trim().length, `${pageId}.${locale} title`).toBeGreaterThan(0);
        expect(content.intro.trim().length, `${pageId}.${locale} intro`).toBeGreaterThan(0);
        expect(content.sections.length, `${pageId}.${locale} sections`).toBeGreaterThan(0);
      }
    }
  });

  it("section ids and FAQ ids match between AR and EN in order", () => {
    for (const pageId of pageIds) {
      const ar = getInfoContent(pageId, "ar");
      const en = getInfoContent(pageId, "en");

      const arSectionIds = ar.sections.map((s) => s.id);
      const enSectionIds = en.sections.map((s) => s.id);
      expect(arSectionIds, `${pageId} section ids match`).toEqual(enSectionIds);

      const arFaqIds = (ar.faq ?? []).map((f) => f.id);
      const enFaqIds = (en.faq ?? []).map((f) => f.id);
      expect(arFaqIds, `${pageId} faq ids match`).toEqual(enFaqIds);
    }
  });

  it("ids are unique and match /^[a-z0-9-]+$/", () => {
    for (const pageId of pageIds) {
      for (const locale of locales) {
        const content = getInfoContent(pageId, locale);

        const sectionIds = content.sections.map((s) => s.id);
        const uniqueSectionIds = new Set(sectionIds);
        expect(uniqueSectionIds.size, `${pageId}.${locale} duplicate section ids`).toBe(sectionIds.length);
        for (const id of sectionIds) {
          expect(id, `${pageId}.${locale} invalid section id ${id}`).toMatch(idRegex);
        }

        if (content.faq) {
          const faqIds = content.faq.map((f) => f.id);
          const uniqueFaqIds = new Set(faqIds);
          expect(uniqueFaqIds.size, `${pageId}.${locale} duplicate faq ids`).toBe(faqIds.length);
          for (const id of faqIds) {
            expect(id, `${pageId}.${locale} invalid faq id ${id}`).toMatch(idRegex);
          }
        }
      }
    }
  });

  it("no empty title, intro, heading, paragraph or answer", () => {
    for (const pageId of pageIds) {
      for (const locale of locales) {
        const content = getInfoContent(pageId, locale);
        expect(content.title.trim().length, `${pageId}.${locale} title`).toBeGreaterThan(0);
        expect(content.intro.trim().length, `${pageId}.${locale} intro`).toBeGreaterThan(0);

        if (content.updated !== undefined) {
          expect(content.updated.trim().length, `${pageId}.${locale} updated`).toBeGreaterThan(0);
        }

        for (const section of content.sections) {
          expect(section.heading.trim().length, `${pageId}.${locale}.${section.id} heading`).toBeGreaterThan(0);
          expect(section.paragraphs.length, `${pageId}.${locale}.${section.id} paragraphs`).toBeGreaterThan(0);
          for (const [idx, p] of section.paragraphs.entries()) {
            expect(p.trim().length, `${pageId}.${locale}.${section.id} p[${idx}]`).toBeGreaterThan(0);
          }
          if (section.bullets) {
            expect(section.bullets.length, `${pageId}.${locale}.${section.id} bullets`).toBeGreaterThan(0);
            for (const [idx, b] of section.bullets.entries()) {
              expect(b.trim().length, `${pageId}.${locale}.${section.id} b[${idx}]`).toBeGreaterThan(0);
            }
          }
        }

        if (content.faq) {
          for (const item of content.faq) {
            expect(item.question.trim().length, `${pageId}.${locale}.${item.id} question`).toBeGreaterThan(0);
            expect(item.answer.trim().length, `${pageId}.${locale}.${item.id} answer`).toBeGreaterThan(0);
          }
        }
      }
    }
  });
});
