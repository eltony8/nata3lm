import type { CourseData } from "@/server/modules/catalog/dto/courses.dto";
import type { coursesRepository, StaffRow, UnitRow } from "@/server/modules/catalog/repository/courses.repository";

type OutlineRow = Awaited<ReturnType<typeof coursesRepository.lessonOutline>>[number];

/** Course input → table columns; course rows → the editor structure. */
export const coursesMapper = {
  toColumns(data: CourseData) {
    return {
      slug: data.slug,
      kind: data.kind,
      universityId: data.universityId ?? null,
      trackId: data.trackId ?? null,
      titleAr: data.titleAr,
      titleEn: data.titleEn,
      summaryAr: data.summaryAr,
      summaryEn: data.summaryEn,
      code: data.code ?? null,
      color: data.color,
      termLabel: data.termLabel ?? null,
      termEndsAt: data.termEndsAt ?? null,
      groupLink: data.groupLink ?? null,
    };
  },

  /** Revenue shares are visible only to who may set them. */
  toStaff(staff: StaffRow[], showShares: boolean) {
    return showShares ? staff : staff.map((s) => ({ ...s, revenueShareBps: null }));
  },

  toUnits(units: UnitRow[], lessons: OutlineRow[]) {
    return units.map((u) => ({ ...u, lessons: lessons.filter((l) => l.unitId === u.id) }));
  },
};
