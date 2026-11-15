import type { ProfileFieldsDto, ProfileInput, ReferenceDataDto } from "@/server/modules/users/dto/profiles.dto";

type Ref = { id: string; slug: string; nameAr: string; nameEn: string };

/** Reference rows → public lists; profile input → the stored row (the other stage's fields cleared). */
export const profilesMapper = {
  toReferenceData(unis: Ref[], brs: (Ref & { universityId: string })[], trs: Ref[]): ReferenceDataDto {
    const named = (r: Ref) => ({ id: r.id, slug: r.slug, nameAr: r.nameAr, nameEn: r.nameEn });
    return {
      universities: unis.map((u) => ({
        ...named(u),
        branches: brs.filter((b) => b.universityId === u.id).map(named),
      })),
      tracks: trs.map(named),
    };
  },

  toFields(data: ProfileInput): ProfileFieldsDto {
    return data.stage === "university"
      ? {
          stage: data.stage,
          universityId: data.universityId,
          branchId: data.branchId,
          major: data.major,
          level: data.level,
          trackId: null,
          grade: null,
        }
      : {
          stage: data.stage,
          universityId: null,
          branchId: null,
          major: null,
          level: null,
          trackId: data.trackId,
          grade: data.grade,
        };
  },
};
