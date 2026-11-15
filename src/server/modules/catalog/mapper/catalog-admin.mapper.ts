import type { BranchRow, TrackRow, UniversityRow } from "@/server/modules/catalog/repository/catalog-admin.repository";

export type CatalogAdminDto = {
  universities: (UniversityRow & { branches: BranchRow[] })[];
  tracks: TrackRow[];
};

/** Flat tables → universities with their branches nested (admin catalog screen). */
export const catalogAdminMapper = {
  toCatalog(unis: UniversityRow[], brs: BranchRow[], trs: TrackRow[]): CatalogAdminDto {
    return {
      universities: unis.map((u) => ({ ...u, branches: brs.filter((b) => b.universityId === u.id) })),
      tracks: trs,
    };
  },
};
