import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq, inArray, like } from "drizzle-orm";
import { createDb } from "@/server/db/client";
import {
  activationCodeBatches,
  activationCodes,
  auditLog,
  courses,
  enrollments,
  files,
  installmentDues,
  orders,
  payments,
  products,
  tracks,
  userRoles,
  users,
} from "@/server/db/schema";
import { ForbiddenError, type Actor } from "@/server/common/permissions";
import { generateBatch, redeemCode } from "@/server/modules/commerce/service/activation-codes.service";
import {
  addLesson,
  addUnit,
  createCourse,
  decideReview,
  submitForReview,
} from "@/server/modules/catalog/service/courses.service";
import { hasActiveEnrollment } from "@/server/modules/lessons/service/lessons.service";
import {
  approvePayment,
  createOrder,
  listMyOrders,
  manualActivate,
  quote,
  rejectPayment,
  submitBankTransfer,
} from "@/server/modules/commerce/service/orders.service";
import { saveProduct } from "@/server/modules/commerce/service/products.service";
import { getSetting, setSetting } from "@/server/modules/settings/service/settings.service";

const db = createDb(process.env.DATABASE_URL!);
const P = "itm-";
const admin: Actor = { id: `${P}admin`, roles: ["super_admin"] };
const assistant: Actor = { id: `${P}assistant`, roles: ["assistant_admin"] };
const teacher: Actor = { id: `${P}teacher`, roles: ["teacher"] };
const student: Actor = { id: `${P}student`, roles: ["student"] };
const student2: Actor = { id: `${P}student2`, roles: ["student"] };
const day = 24 * 60 * 60 * 1000;

let courseId = "";
let termProductId = "";
let lifetimeProductId = "";

async function receipt(owner: Actor) {
  const [row] = await db
    .insert(files)
    .values({
      bucketKey: `receipt/${P}${Math.random()}`,
      originalName: "r.png",
      mime: "image/png",
      size: 10,
      purpose: "receipt",
      ownerId: owner.id,
      uploaded: true,
    })
    .returning({ id: files.id });
  return row.id;
}

async function cleanup() {
  const ids = (
    await db
      .select({ id: users.id })
      .from(users)
      .where(like(users.id, `${P}%`))
  ).map((u) => u.id);
  if (ids.length) {
    const orderIds = (await db.select({ id: orders.id }).from(orders).where(inArray(orders.userId, ids))).map(
      (o) => o.id,
    );
    if (orderIds.length) {
      await db.delete(payments).where(inArray(payments.orderId, orderIds));
      await db.delete(orders).where(inArray(orders.id, orderIds));
    }
    await db.delete(enrollments).where(inArray(enrollments.userId, ids));
  }
  const productIds = (
    await db
      .select({ id: products.id })
      .from(products)
      .where(like(products.titleEn, `${P}%`))
  ).map((p) => p.id);
  if (productIds.length)
    await db.delete(activationCodeBatches).where(inArray(activationCodeBatches.productId, productIds));
  await db.delete(products).where(like(products.titleEn, `${P}%`));
  await db.delete(courses).where(like(courses.slug, `${P}%`));
  await db.delete(files).where(like(files.ownerId, `${P}%`));
  await db.delete(auditLog).where(like(auditLog.actorId, `${P}%`));
  if (ids.length) await db.delete(users).where(inArray(users.id, ids));
}

beforeAll(async () => {
  await cleanup();
  for (const u of [admin, assistant, teacher, student, student2]) {
    await db.insert(users).values({ id: u.id, name: u.id, email: `${u.id}@nata3lm.test`, emailVerified: true });
    await db.insert(userRoles).values(u.roles.map((role) => ({ userId: u.id, role })));
  }
  const [qudurat] = await db.select().from(tracks).where(eq(tracks.slug, "qudurat"));
  const course = await createCourse(db, teacher, {
    slug: `${P}course`,
    kind: "track_course",
    trackId: qudurat.id,
    titleAr: "كورس",
    titleEn: "Course",
    termLabel: "Term",
    termEndsAt: new Date(Date.now() + 120 * day),
  });
  courseId = course.id;
  const unit = await addUnit(db, teacher, courseId, { titleAr: "و", titleEn: "Unit" });
  await addLesson(db, teacher, unit.id, { slug: "01-a", titleAr: "درس", titleEn: "Lesson" });
  await submitForReview(db, teacher, courseId);
  await decideReview(db, admin, courseId, "approved");

  termProductId = (
    await saveProduct(db, assistant, {
      type: "term",
      titleAr: "الترم",
      titleEn: `${P}term`,
      priceHalalas: 15_001,
      oldPriceHalalas: 20_000,
      installmentsAllowed: true,
      courseIds: [courseId],
      installmentDates: [
        new Date(Date.now() + 10 * day),
        new Date(Date.now() + 40 * day),
        new Date(Date.now() + 70 * day),
      ],
    })
  ).id;
  lifetimeProductId = (
    await saveProduct(db, assistant, {
      type: "lifetime",
      titleAr: "دائم",
      titleEn: `${P}life`,
      priceHalalas: 30_000,
      courseIds: [courseId],
    })
  ).id;
});

afterAll(async () => {
  await cleanup();
  await db.$client.end();
});

describe("products", () => {
  it("validates kinds, term dates and permissions", async () => {
    await expect(
      saveProduct(db, teacher, {
        type: "lifetime",
        titleAr: "x",
        titleEn: `${P}x`,
        priceHalalas: 1,
        courseIds: [courseId],
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      saveProduct(db, admin, {
        type: "bundle",
        titleAr: "باقة",
        titleEn: `${P}b`,
        priceHalalas: 1,
        courseIds: [courseId],
      }),
    ).rejects.toThrow();
    await expect(
      saveProduct(db, admin, {
        type: "lesson",
        titleAr: "درس",
        titleEn: `${P}l`,
        priceHalalas: 1,
        courseIds: [courseId],
      }),
    ).rejects.toThrow();
    await expect(
      saveProduct(db, admin, {
        type: "term",
        titleAr: "ت",
        titleEn: `${P}t2`,
        priceHalalas: 100,
        oldPriceHalalas: 50,
        courseIds: [courseId],
      }),
    ).rejects.toThrow();
  });
});

describe("checkout and bank transfer (US-003, US-004)", () => {
  it("quotes on the server: 3 installments with the remainder on the first", async () => {
    const { quote: q } = await quote(db, termProductId, "installments");
    expect(q.schedule.map((s) => s.amount)).toEqual([5001, 5000, 5000]);
    expect(q.total).toBe(15_001);
  });

  it("creates one order per product/plan, then a pending payment for the first due", async () => {
    const first = await createOrder(db, student, { productId: termProductId, plan: "installments" });
    // A second checkout replaces the unpaid order (codes may have changed); the old one is cancelled.
    const a = await createOrder(db, student, { productId: termProductId, plan: "installments" });
    expect(a.orderId).not.toBe(first.orderId);
    const [old] = await db.select().from(orders).where(eq(orders.id, first.orderId));
    expect(old.status).toBe("cancelled");
    const dues = await db.select().from(installmentDues).where(eq(installmentDues.orderId, a.orderId));
    expect(dues.reduce((s, d) => s + d.amount, 0)).toBe(15_001); // INV-1

    await expect(
      submitBankTransfer(db, student, { orderId: a.orderId, receiptFileId: await receipt(student2) }),
    ).rejects.toMatchObject({
      code: "receipt_invalid",
    });
    const { paymentId } = await submitBankTransfer(db, student, {
      orderId: a.orderId,
      receiptFileId: await receipt(student),
    });
    await expect(
      submitBankTransfer(db, student, { orderId: a.orderId, receiptFileId: await receipt(student) }),
    ).rejects.toMatchObject({
      code: "wrong_status",
    });
    expect(await hasActiveEnrollment(db, student.id, courseId)).toBe(false);

    await expect(approvePayment(db, teacher, paymentId)).rejects.toBeInstanceOf(ForbiddenError);
    await rejectPayment(db, assistant, paymentId, "الإيصال مش واضح");
    const mine = await listMyOrders(db, student);
    expect(mine[0].payments[0]).toMatchObject({ status: "rejected", rejectReason: "الإيصال مش واضح" });

    const second = await submitBankTransfer(db, student, { orderId: a.orderId, receiptFileId: await receipt(student) });
    const result = await approvePayment(db, assistant, second.paymentId);
    expect(result).toMatchObject({ orderStatus: "partially_paid", firstPayment: true });
    expect(await hasActiveEnrollment(db, student.id, courseId)).toBe(true);

    const [enr] = await db
      .select()
      .from(enrollments)
      .where(and(eq(enrollments.userId, student.id), eq(enrollments.courseId, courseId)));
    const [course] = await db.select().from(courses).where(eq(courses.id, courseId));
    const grace = await getSetting(db, "term_grace_days");
    expect(enr.endsAt!.getTime()).toBe(course.termEndsAt!.getTime() + grace * day); // RULE-004
    await expect(approvePayment(db, assistant, second.paymentId)).rejects.toMatchObject({ code: "wrong_status" });
  });

  it("refuses buying what the student already owns", async () => {
    await expect(createOrder(db, student, { productId: lifetimeProductId, plan: "full" })).resolves.toBeTruthy();
    await expect(createOrder(db, student, { productId: termProductId, plan: "full" })).rejects.toMatchObject({
      code: "already_enrolled",
    });
  });

  it("paying the remaining installments completes the order", async () => {
    const [order] = await db
      .select()
      .from(orders)
      .where(
        and(eq(orders.userId, student.id), eq(orders.productId, termProductId), eq(orders.status, "partially_paid")),
      );
    for (let i = 0; i < 2; i++) {
      const p = await submitBankTransfer(db, student, { orderId: order.id, receiptFileId: await receipt(student) });
      await approvePayment(db, admin, p.paymentId);
    }
    const [done] = await db.select().from(orders).where(eq(orders.id, order.id));
    expect(done.status).toBe("paid");
  });
});

describe("activation codes (RULE-022)", () => {
  it("generates hashed codes and redeems each once, even in parallel", async () => {
    const { codes } = await generateBatch(db, assistant, { productId: lifetimeProductId, count: 3 });
    expect(codes).toHaveLength(3);
    const stored = await db.select().from(activationCodes).where(eq(activationCodes.productId, lifetimeProductId));
    expect(stored.some((c) => c.codeHash === codes[0])).toBe(false); // never stored in plain

    const results = await Promise.allSettled([
      redeemCode(db, student2, codes[0]),
      redeemCode(db, student2, codes[0].toLowerCase().replace(/-/g, " ")),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await hasActiveEnrollment(db, student2.id, courseId)).toBe(true);

    await expect(redeemCode(db, student, codes[0])).rejects.toMatchObject({ code: "code_used" });
    await expect(redeemCode(db, student, "ZZZZ-ZZZZ-ZZZZ")).rejects.toMatchObject({ code: "code_invalid" });
  });

  it("rate-limits repeated failures", async () => {
    for (let i = 0; i < 4; i++) await expect(redeemCode(db, student, `BAD${i}-AAAA-AAAA`)).rejects.toBeTruthy();
    await expect(redeemCode(db, student, "BAD9-AAAA-AAAA")).rejects.toMatchObject({ code: "rate_limited" });
  });

  it("expired codes are refused", async () => {
    const { codes } = await generateBatch(db, admin, {
      productId: lifetimeProductId,
      count: 1,
      expiresAt: new Date(Date.now() - 1000),
    });
    await expect(redeemCode(db, student2, codes[0])).rejects.toMatchObject({ code: "code_expired" });
  });
});

describe("manual activation and settings", () => {
  it("admins activate with a reason; it's audited and needs commerce rights", async () => {
    const extra: Actor = { id: `${P}extra`, roles: ["student"] };
    await db.insert(users).values({ id: extra.id, name: "x", email: `${extra.id}@nata3lm.test`, emailVerified: true });
    await expect(
      manualActivate(db, teacher, { userId: extra.id, productId: lifetimeProductId, reason: "paid on WhatsApp" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await manualActivate(db, assistant, { userId: extra.id, productId: lifetimeProductId, reason: "paid on WhatsApp" });
    expect(await hasActiveEnrollment(db, extra.id, courseId)).toBe(true);
    const audit = await db
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.entityId, extra.id), eq(auditLog.action, "enrollment.manual_activate")));
    expect(audit).toHaveLength(1);
  });

  it("only super admins change settings; values are validated", async () => {
    await expect(setSetting(db, assistant, "term_grace_days", 10)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(setSetting(db, admin, "term_grace_days", -1)).rejects.toThrow();
    await expect(
      setSetting(db, admin, "bank_details", { bankNameAr: "بنك", bankNameEn: "Bank", accountName: "N", iban: "EG123" }),
    ).rejects.toThrow();
    await setSetting(db, admin, "installment_grace_days", 4);
    expect(await getSetting(db, "installment_grace_days")).toBe(4);
    await setSetting(db, admin, "installment_grace_days", 3);
  });
});
