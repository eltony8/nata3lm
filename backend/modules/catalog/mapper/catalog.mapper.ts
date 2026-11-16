import type { CourseCardDto, PublicCourseDto } from "@/server/modules/catalog/dto/catalog.dto";
import type {
  CardCounts,
  CourseCardRow,
  catalogRepository,
} from "@/server/modules/catalog/repository/catalog.repository";

type Awaited2<T> = T extends Promise<infer U> ? U : T;
type CourseRow = NonNullable<Awaited2<ReturnType<typeof catalogRepository.findPublishedCourse>>>;
type UnitRow = Awaited2<ReturnType<typeof catalogRepository.unitsOf>>[number];
type OutlineRow = Awaited2<ReturnType<typeof catalogRepository.outline>>[number];
type Place = { slug: string; nameAr: string; nameEn: string } | null;

/** Catalog rows → what visitors see. */
export const catalogMapper = {
  toCards(rows: CourseCardRow[], counts: CardCounts): CourseCardDto[] {
    return rows.map((r) => {
      const teacher = counts.teachers.find((t) => t.courseId === r.id);
      const price = counts.prices.find((p) => p.courseId === r.id);
      const place = counts.places.find((p) => p.courseId === r.id);
      return {
        ...r,
        lessonCount: counts.lessonCounts.find((c) => c.courseId === r.id)?.n ?? 0,
        hasFreePreview: (counts.previewCounts.find((c) => c.courseId === r.id)?.n ?? 0) > 0,
        branchIds: counts.branchRows.filter((b) => b.courseId === r.id).map((b) => b.branchId),
        teacher: teacher ? { name: teacher.name, image: teacher.image } : null,
        priceHalalas: price?.price ?? null,
        oldPriceHalalas: price?.oldPrice ?? null,
        installments: Boolean(price?.installments),
        universityNameAr: place?.nameAr ?? null,
        universityNameEn: place?.nameEn ?? null,
      };
    });
  },

  toPublicCourse(
    course: CourseRow,
    parts: {
      units: UnitRow[];
      outline: OutlineRow[];
      teachers: PublicCourseDto["teachers"];
      branches: PublicCourseDto["branches"];
      university: Place;
      track: Place;
    },
  ): PublicCourseDto {
    const place = (p: Place) => (p ? { slug: p.slug, nameAr: p.nameAr, nameEn: p.nameEn } : null);
    return {
      course: {
        id: course.id,
        slug: course.slug,
        kind: course.kind,
        titleAr: course.titleAr,
        titleEn: course.titleEn,
        summaryAr: course.summaryAr,
        summaryEn: course.summaryEn,
        code: course.code,
        color: course.color,
        termLabel: course.termLabel,
        termEndsAt: course.termEndsAt,
      },
      university: place(parts.university),
      track: place(parts.track),
      branches: parts.branches,
      teachers: parts.teachers,
      units: parts.units.map((u) => ({
        id: u.id,
        titleAr: u.titleAr,
        titleEn: u.titleEn,
        lessons: parts.outline.filter((l) => l.unitId === u.id),
      })),
      totals: {
        lessons: parts.outline.length,
        minutes: parts.outline.reduce((sum, l) => sum + l.estimatedMinutes, 0),
        freePreviews: parts.outline.filter((l) => l.isFreePreview).length,
      },
    };
  },
};
