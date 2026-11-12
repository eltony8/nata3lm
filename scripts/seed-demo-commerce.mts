/**
 * Demo commerce seed: products and bank details for demo courses.
 * Idempotent: re-running replaces them.
 * Never run in production.   pnpm db:seed:demo-commerce
 */
import { randomUUID } from "node:crypto";
import { inArray, like } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { courses, installmentDates, productItems, products, settings } from "../src/server/db/schema.ts";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Environment provides DATABASE_URL.
}
if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed demo data in production.");

const sql = postgres(process.env.DATABASE_URL!, { max: 1 });
const db = drizzle(sql);

// 1. Ensure courses have termEndsAt
const futureTermEnd = new Date(Date.now() + 120 * 24 * 60 * 60 * 1000);
await db.update(courses).set({ termEndsAt: futureTermEnd }).where(like(courses.slug, "demo-%"));

const demoCourses = await db.select().from(courses).where(like(courses.slug, "demo-%"));

const dataStructures = demoCourses.find((c) => c.slug === "demo-data-structures");
const digitalLogic = demoCourses.find((c) => c.slug === "demo-digital-logic");
const quduratQuant = demoCourses.find((c) => c.slug === "demo-qudurat-quant");

if (!dataStructures) throw new Error("Run `pnpm db:seed:demo` first.");

// Clean up existing demo products
const existingItems = await db
  .select({ productId: productItems.productId })
  .from(productItems)
  .where(
    inArray(
      productItems.courseId,
      demoCourses.map((c) => c.id),
    ),
  );

const productIdsToDelete = [...new Set(existingItems.map((i) => i.productId))];
if (productIdsToDelete.length > 0) {
  await db.delete(installmentDates).where(inArray(installmentDates.productId, productIdsToDelete));
  await db.delete(productItems).where(inArray(productItems.productId, productIdsToDelete));
  await db.delete(products).where(inArray(products.id, productIdsToDelete));
}

// 2. Term product for demo-data-structures (with 3 future installment dates)
const termProductId = randomUUID();
const now = Date.now();
const date1 = new Date(now + 30 * 24 * 60 * 60 * 1000);
const date2 = new Date(now + 60 * 24 * 60 * 60 * 1000);
const date3 = new Date(now + 90 * 24 * 60 * 60 * 1000);

await db.insert(products).values({
  id: termProductId,
  type: "term",
  titleAr: "باقة الفصل الدراسي - هياكل البيانات",
  titleEn: "Term Plan - Data Structures",
  priceHalalas: 45000, // 450 SAR
  oldPriceHalalas: 60000, // 600 SAR
  installmentsAllowed: true,
  active: true,
});

await db.insert(productItems).values({
  productId: termProductId,
  courseId: dataStructures.id,
  lessonId: null,
});

await db.insert(installmentDates).values([
  { productId: termProductId, seq: 1, dueDate: date1 },
  { productId: termProductId, seq: 2, dueDate: date2 },
  { productId: termProductId, seq: 3, dueDate: date3 },
]);

// 3. Lifetime product for demo-qudurat-quant
if (quduratQuant) {
  const lifetimeProductId = randomUUID();
  await db.insert(products).values({
    id: lifetimeProductId,
    type: "lifetime",
    titleAr: "وصول مدى الحياة - قدرات كمي",
    titleEn: "Lifetime Access - Quantitative Qudurat",
    priceHalalas: 75000, // 750 SAR
    oldPriceHalalas: null,
    installmentsAllowed: false,
    active: true,
  });

  await db.insert(productItems).values({
    productId: lifetimeProductId,
    courseId: quduratQuant.id,
    lessonId: null,
  });
}

// 4. Bundle product (data-structures + digital-logic)
if (digitalLogic) {
  const bundleProductId = randomUUID();
  await db.insert(products).values({
    id: bundleProductId,
    type: "bundle",
    titleAr: "الباقة الشاملة: علوم الحاسب",
    titleEn: "Computer Science Bundle",
    priceHalalas: 80000, // 800 SAR
    oldPriceHalalas: 110000, // 1100 SAR
    installmentsAllowed: true,
    active: true,
  });

  await db.insert(productItems).values([
    { productId: bundleProductId, courseId: dataStructures.id, lessonId: null },
    { productId: bundleProductId, courseId: digitalLogic.id, lessonId: null },
  ]);

  await db.insert(installmentDates).values([
    { productId: bundleProductId, seq: 1, dueDate: date1 },
    { productId: bundleProductId, seq: 2, dueDate: date2 },
    { productId: bundleProductId, seq: 3, dueDate: date3 },
  ]);
}

// 5. Bank details settings
await db
  .insert(settings)
  .values({
    key: "bank_details",
    value: {
      bankNameAr: "مصرف الراجحي",
      bankNameEn: "Al Rajhi Bank",
      accountName: "منصة نتعلم التعليمية",
      iban: "SA0380000000608010167519",
    },
    updatedAt: new Date(),
    updatedBy: "seed-demo-commerce",
  })
  .onConflictDoUpdate({
    target: settings.key,
    set: {
      value: {
        bankNameAr: "مصرف الراجحي",
        bankNameEn: "Al Rajhi Bank",
        accountName: "منصة نتعلم التعليمية",
        iban: "SA0380000000608010167519",
      },
      updatedAt: new Date(),
      updatedBy: "seed-demo-commerce",
    },
  });

console.log("Demo commerce data seeded successfully.");
await sql.end();
