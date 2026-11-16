import type { courseKinds } from "@/server/db/schema";

/** Public catalog: what visitors see (published courses only, no lesson bodies or videos). */

export type CourseCardBase = {
  id: string;
  slug: string;
  kind: (typeof courseKinds)[number];
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  code: string | null;
  color: string;
  termLabel: string | null;
  universityId: string | null;
  trackId: string | null;
};

export type CourseCardDto = CourseCardBase & {
  lessonCount: number;
  hasFreePreview: boolean;
  branchIds: string[];
  /** First teacher's name and photo (null when no teacher is assigned yet). */
  teacher: { name: string; image: string | null } | null;
  /** Cheapest active whole-course product, in halalas (null: nothing on sale yet). */
  priceHalalas: number | null;
  oldPriceHalalas: number | null;
  installments: boolean;
  universityNameAr: string | null;
  universityNameEn: string | null;
};

type Named = { id: string; slug: string; nameAr: string; nameEn: string };

export type PublicUniversityDto = Named & { courseCount: number };

export type UniversityCatalogDto = { university: Named; branches: Named[]; courses: CourseCardDto[] };

export type TrackCatalogDto = { track: Named; courses: CourseCardDto[] };

export type OutlineLessonDto = {
  id: string;
  unitId: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  isFreePreview: boolean;
  estimatedMinutes: number;
};

export type PublicCourseDto = {
  course: Pick<
    CourseCardBase,
    "id" | "slug" | "kind" | "titleAr" | "titleEn" | "summaryAr" | "summaryEn" | "code" | "color" | "termLabel"
  > & { termEndsAt: Date | null };
  university: { slug: string; nameAr: string; nameEn: string } | null;
  track: { slug: string; nameAr: string; nameEn: string } | null;
  branches: { id: string; nameAr: string; nameEn: string }[];
  teachers: { id: string; name: string; image: string | null }[];
  units: { id: string; titleAr: string; titleEn: string; lessons: OutlineLessonDto[] }[];
  totals: { lessons: number; minutes: number; freePreviews: number };
};

export type HomeCourseOptionDto = {
  id: string;
  titleAr: string;
  titleEn: string;
  code: string | null;
  color: string;
  placeAr: string | null;
  placeEn: string | null;
};
