/**
 * Idempotent reference data: universities, branches, high-school tracks.
 * Run: pnpm db:seed  (uses DATABASE_URL from .env.local or the environment)
 * Admins will manage these in the catalog screens (S3); this only provides a starting set.
 */
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { branches, tracks, universities } from "../src/server/db/schema.ts";

try {
  process.loadEnvFile(".env.local");
} catch {
  // CI provides DATABASE_URL.
}

const data = [
  {
    slug: "umm-al-qura",
    nameAr: "جامعة أم القرى",
    nameEn: "Umm Al-Qura University",
    branches: [
      { slug: "al-abidiyah", nameAr: "العابدية", nameEn: "Al-Abidiyah" },
      { slug: "al-zahir", nameAr: "الزاهر", nameEn: "Al-Zahir" },
      { slug: "al-qunfudhah", nameAr: "القنفذة", nameEn: "Al-Qunfudhah" },
      { slug: "al-lith", nameAr: "الليث", nameEn: "Al-Lith" },
    ],
  },
  {
    slug: "king-abdulaziz",
    nameAr: "جامعة الملك عبدالعزيز",
    nameEn: "King Abdulaziz University",
    branches: [
      { slug: "jeddah", nameAr: "جدة", nameEn: "Jeddah" },
      { slug: "rabigh", nameAr: "رابغ", nameEn: "Rabigh" },
    ],
  },
];

const trackData = [
  { slug: "qudurat", nameAr: "القدرات", nameEn: "Qudurat" },
  { slug: "tahsili", nameAr: "التحصيلي", nameEn: "Tahsili" },
];

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const sql = postgres(url, { max: 1 });
const db = drizzle(sql);

for (const u of data) {
  const [row] = await db
    .insert(universities)
    .values({ slug: u.slug, nameAr: u.nameAr, nameEn: u.nameEn })
    .onConflictDoUpdate({ target: universities.slug, set: { nameAr: u.nameAr, nameEn: u.nameEn } })
    .returning({ id: universities.id });
  for (const b of u.branches) {
    await db
      .insert(branches)
      .values({ universityId: row.id, ...b })
      .onConflictDoUpdate({
        target: [branches.universityId, branches.slug],
        set: { nameAr: b.nameAr, nameEn: b.nameEn },
      });
  }
}
for (const t of trackData) {
  await db
    .insert(tracks)
    .values(t)
    .onConflictDoUpdate({ target: tracks.slug, set: { nameAr: t.nameAr, nameEn: t.nameEn } });
}

console.log(`Seeded ${data.length} universities and ${trackData.length} tracks.`);
await sql.end();
