import type { Db } from "@/server/db/client";
import type {
  CourseCardDto,
  HomeCourseOptionDto,
  PublicCourseDto,
  PublicUniversityDto,
  TrackCatalogDto,
  UniversityCatalogDto,
} from "@/server/modules/catalog/dto/catalog.dto";
import { catalogMapper } from "@/server/modules/catalog/mapper/catalog.mapper";
import { catalogRepository as repo, type CourseCardRow } from "@/server/modules/catalog/repository/catalog.repository";

/**
 * Public catalog: only published courses, only fields a visitor may see.
 * No lesson bodies or videos here (those are gated by enrollment in S4/S5).
 */

export type CourseCard = CourseCardDto;

async function toCards(db: Db, rows: CourseCardRow[]): Promise<CourseCardDto[]> {
  if (!rows.length) return [];
  return catalogMapper.toCards(
    rows,
    await repo.cardCounts(
      db,
      rows.map((r) => r.id),
    ),
  );
}

export async function listPublicUniversities(db: Db): Promise<PublicUniversityDto[]> {
  const [unis, counts] = await Promise.all([repo.activeUniversities(db), repo.publishedCountsByUniversity(db)]);
  return unis.map((u) => ({
    id: u.id,
    slug: u.slug,
    nameAr: u.nameAr,
    nameEn: u.nameEn,
    courseCount: counts.find((c) => c.universityId === u.id)?.n ?? 0,
  }));
}

export async function getUniversityCatalog(db: Db, slug: string): Promise<UniversityCatalogDto | null> {
  const uni = await repo.findActiveUniversity(db, slug);
  if (!uni) return null;
  const [brs, rows] = await Promise.all([
    repo.activeBranchesOf(db, uni.id),
    repo.publishedCardsOfUniversity(db, uni.id),
  ]);
  return {
    university: { id: uni.id, slug: uni.slug, nameAr: uni.nameAr, nameEn: uni.nameEn },
    branches: brs,
    courses: await toCards(db, rows),
  };
}

export async function getTrackCatalog(db: Db, slug: string): Promise<TrackCatalogDto | null> {
  const track = await repo.findActiveTrack(db, slug);
  if (!track) return null;
  return {
    track: { id: track.id, slug: track.slug, nameAr: track.nameAr, nameEn: track.nameEn },
    courses: await toCards(db, await repo.publishedCardsOfTrack(db, track.id)),
  };
}

export async function searchPublicCourses(db: Db, q: string): Promise<CourseCardDto[]> {
  const term = q.trim().slice(0, 80);
  if (term.length < 2) return [];
  const like = `%${term.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
  return toCards(db, await repo.searchCards(db, like));
}

/** Course landing page: outline (titles only), teachers' names, free-preview flags. */
export async function getPublicCourse(db: Db, slug: string): Promise<PublicCourseDto | null> {
  const course = await repo.findPublishedCourse(db, slug);
  if (!course) return null;
  const [units, teachers, university, track, branches] = await Promise.all([
    repo.unitsOf(db, course.id),
    repo.teachersOf(db, course.id),
    course.universityId ? repo.findUniversity(db, course.universityId) : Promise.resolve(null),
    course.trackId ? repo.findTrack(db, course.trackId) : Promise.resolve(null),
    repo.branchesOfCourse(db, course.id),
  ]);
  const outline = await repo.outline(
    db,
    units.map((u) => u.id),
  );
  return catalogMapper.toPublicCourse(course, { units, outline, teachers, branches, university, track });
}

/** Home page: the most-joined published courses (newest first when tied). */
export async function listFeaturedCourses(db: Db, limit = 6): Promise<CourseCardDto[]> {
  return toCards(db, await repo.mostJoinedCards(db, Math.min(Math.max(limit, 1), 12)));
}

/** All published courses (optionally only those with a free preview lesson), A→Z by Arabic title. */
export async function listPublicCourses(db: Db, opts: { freeOnly?: boolean } = {}): Promise<CourseCardDto[]> {
  return toCards(db, await repo.publishedCards(db, Boolean(opts.freeOnly)));
}

/**
 * Home page subjects: the admin's hand-picked list in its order (manual mode), or the most-joined
 * (auto). Unpublished or deleted picks are skipped, so the home page never shows a hidden subject.
 */
export async function listHomeCourses(
  db: Db,
  home: { mode: "auto" | "manual"; featuredIds: string[]; limit: number },
): Promise<CourseCardDto[]> {
  if (home.mode === "auto" || !home.featuredIds.length) return listFeaturedCourses(db, home.limit);
  const rows = await repo.publishedCardsByIds(db, home.featuredIds);
  const order = new Map(home.featuredIds.map((id, i) => [id, i]));
  rows.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  return toCards(db, rows);
}

/** Admin picker: every published subject (id, titles, university/track name). */
export const listCoursesForHomeAdmin = (db: Db): Promise<HomeCourseOptionDto[]> => repo.publishedWithPlace(db);
