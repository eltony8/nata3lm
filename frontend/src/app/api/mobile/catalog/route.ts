import { connection, NextResponse } from "next/server";
import { loadMobileCatalog } from "@/server/modules/catalog/controller/catalog.queries";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  await connection();
  try {
    const { universities, courses } = await loadMobileCatalog();
    return NextResponse.json(
      {
        universities: universities.map((u) => ({
          id: u.id,
          slug: u.slug,
          name: { ar: u.nameAr, en: u.nameEn },
          city: { ar: "", en: "" },
        })),
        tracks: [],
        subjects: courses.map((c) => ({
          id: c.id,
          code: c.code ?? c.slug,
          universityId: "",
          trackId: "",
          title: { ar: c.titleAr, en: c.titleEn },
          description: { ar: c.summaryAr, en: c.summaryEn },
          instructorName: { ar: "فريق نتعلم", en: "Nata3lm Staff" },
          priceHalalas: 0,
          lessonsCount: c.lessonCount,
          quizzesCount: 0,
          durationMinutes: 0,
          isEnrolled: false,
          progressPercent: 0,
          rating: 5,
        })),
      },
      { headers: CORS_HEADERS },
    );
  } catch {
    return NextResponse.json({ error: "catalog_unavailable" }, { status: 503, headers: CORS_HEADERS });
  }
}
