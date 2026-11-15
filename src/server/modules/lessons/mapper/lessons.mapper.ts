import type { OutlineUnitDto, PlayerAttachmentDto } from "@/server/modules/lessons/dto/lessons.dto";
import type { AttachmentRow, FileRow, lessonsRepository } from "@/server/modules/lessons/repository/lessons.repository";

type R<F extends (...a: never[]) => unknown> = Awaited<ReturnType<F>>;
type UnitRow = R<typeof lessonsRepository.unitsOf>[number];
type OutlineRow = R<typeof lessonsRepository.outline>[number];

/** Lesson rows → player and editor views. */
export const lessonsMapper = {
  toPlayerAttachment({ att, file }: { att: AttachmentRow; file: FileRow }): PlayerAttachmentDto {
    return {
      id: att.id,
      titleAr: att.titleAr,
      titleEn: att.titleEn,
      downloadable: att.downloadable,
      mime: file.mime,
      size: file.size,
    };
  },

  toEditorAttachment({ att, file }: { att: AttachmentRow; file: FileRow }) {
    return { ...att, file: { name: file.originalName, mime: file.mime, size: file.size } };
  },

  toOutline(
    units: UnitRow[],
    rows: OutlineRow[],
    currentId: string,
    isLocked: (l: { id: string; isFreePreview: boolean }) => boolean,
  ): OutlineUnitDto[] {
    return units.map((u) => ({
      id: u.id,
      titleAr: u.titleAr,
      titleEn: u.titleEn,
      lessons: rows
        .filter((l) => l.unitId === u.id)
        .map((l) => ({ ...l, locked: isLocked(l), current: l.id === currentId })),
    }));
  },
};
