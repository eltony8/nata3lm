import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/server/db/client";
import type { CurrentUser } from "@/server/auth/session";
import { listCatalogForAdmin } from "@/server/services/catalog-admin";
import { getSetting } from "@/server/services/settings";
import {
  homeCharts,
  listHomeCourses,
  listPublicCourses,
  platformStats,
  getPublicCourse,
  getTrackCatalog,
  getUniversityCatalog,
  listPublicUniversities,
  searchPublicCourses,
} from "@/server/services/catalog-public";
import { getCourseForEditor, listManagedCourses, listReviewQueue } from "@/server/services/courses";

/** Public catalog reads are cached for everyone and refreshed by `updateTag(CATALOG_TAG)` on publish/edit. */
export const CATALOG_TAG = "catalog";

export async function loadUniversities() {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  return listPublicUniversities(db());
}

export async function loadUniversityCatalog(slug: string) {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  return getUniversityCatalog(db(), slug);
}

export async function loadTrackCatalog(slug: string) {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  return getTrackCatalog(db(), slug);
}

export async function loadPublicCourse(slug: string) {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  return getPublicCourse(db(), slug);
}

/** Search reads the query string, so it is not cached. */
export async function loadSearch(q: string) {
  return searchPublicCourses(db(), q);
}

/* Dashboard (teacher/admin) reads: request-time, never cached. */

export async function loadManagedCourses(user: CurrentUser, status?: string) {
  return listManagedCourses(db(), user, { status });
}

export async function loadCourseEditor(user: CurrentUser, courseId: string) {
  return getCourseForEditor(db(), user, courseId);
}

export async function loadReviewQueue(user: CurrentUser) {
  return listReviewQueue(db(), user);
}

export async function loadAdminCatalog(user: CurrentUser) {
  return listCatalogForAdmin(db(), user);
}

/** Home page: featured courses and real platform counts (cached; empty if the DB is unreachable at build). */
export async function loadHomeShowcase() {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("minutes");
  const empty = { students: 0, courses: 0, lessons: 0, universities: 0 };
  try {
    const home = await getSetting(db(), "home");
    const [featured, stats, charts] = await Promise.all([
      listHomeCourses(db(), home),
      home.showStats ? platformStats(db()) : Promise.resolve(empty),
      home.showCharts ? homeCharts(db()) : Promise.resolve(null),
    ]);
    return { featured, stats, charts };
  } catch {
    return { featured: [], stats: empty, charts: null };
  }
}

export async function loadPublicCourses(freeOnly: boolean) {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("minutes");
  return listPublicCourses(db(), { freeOnly });
}
