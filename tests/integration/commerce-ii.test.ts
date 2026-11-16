import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq, inArray, like } from "drizzle-orm";
import { createDb } from "@/server/db/client";
import {
  activationCodeBatches,
  auditLog,
  courseStaff,
  courses,
  coupons,
  enrollments,
  installmentDues,
  ledgerEntries,
  lessonProgress,
  marketerCodes,
  orders,
  payments,
  products,
  refundRequests,
  tracks,
  userRoles,
  users,
} from "@/server/db/schema";
import { ForbiddenError, type Actor } from "@/server/common/permissions";
import {
  addLesson,
  addUnit,
  createCourse,
  decideReview,
  setCourseStaff,
  submitForReview,
} from "@/server/modules/catalog/service/courses.service";
import {
  DiscountError,
  getOrCreateReferralCode,
  recordAttribution,
  saveCoupon,
  saveMarketerCode,
} from "@/server/modules/commerce/service/discounts.service";
import {
  handleMoyasarWebhook,
  handlePaymobWebhook,
  startPaymobPayment,
} from "@/server/modules/commerce/service/gateway.service";
import { createHmac } from "node:crypto";
import { paymobHmacString, type PaymobCallback } from "@/server/integrations/payments/paymob";
import { expireEnrollments, runInstallmentsJob } from "@/server/modules/commerce/service/installments-job.service";
import {
  creditBalance,
  earningsBalance,
  fitShares,
  recordPayout,
} from "@/server/modules/commerce/service/ledger.service";
import { hasActiveEnrollment } from "@/server/modules/lessons/service/lessons.service";
import { approvePayment, createOrder, submitBankTransfer } from "@/server/modules/commerce/service/orders.service";
import { saveProduct } from "@/server/modules/commerce/service/products.service";
import { decideRefund, refundEligibility, requestRefund } from "@/server/modules/commerce/service/refunds.service";
import { files } from "@/server/db/schema";

const db = createDb(process.env.DATABASE_URL!);
const P = "itn-";
const DAY = 24 * 60 * 60 * 1000;
const mk = (id: string, roles: Actor["roles"]): Actor => ({ id: `${P}${id}`, roles });
const admin = mk("admin", ["super_admin"]);
const teacher = mk("teacher", ["teacher"]);
const marketer = mk("marketer", ["marketer"]);
const sara = mk("sara", ["student"]);
const omar = mk("omar", ["student"]);
const lina = mk("lina", ["student"]);
const nour = mk("nour", ["student"]);
const huda = mk("huda", ["student"]);
const yara = mk("yara", ["student"]);
const teacher2 = mk("teacher2", ["teacher"]);

let courseId = "";
const lessonIds: string[] = [];
let termId = "";
let lifeId = "";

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

async function payNext(student: Actor, orderId: string) {
  const p = await submitBankTransfer(db, student, { orderId, receiptFileId: await receipt(student) });
  return approvePayment(db, admin, p.paymentId);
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
    await db.delete(ledgerEntries).where(inArray(ledgerEntries.beneficiaryId, ids));
    if (orderIds.length) {
      await db.delete(refundRequests).where(inArray(refundRequests.orderId, orderIds));
      await db.delete(payments).where(inArray(payments.orderId, orderIds));
      await db.delete(orders).where(inArray(orders.id, orderIds));
    }
    await db.delete(enrollments).where(inArray(enrollments.userId, ids));
  }
  await db.delete(coupons).where(like(coupons.code, "ITN%"));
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
  if (ids.length) {
    await db.delete(marketerCodes).where(inArray(marketerCodes.userId, ids));
    await db.delete(users).where(inArray(users.id, ids));
  }
}

beforeAll(async () => {
  await cleanup();
  for (const u of [admin, teacher, marketer, sara, omar, lina, nour, huda, yara, teacher2]) {
    await db.insert(users).values({ id: u.id, name: u.id, email: `${u.id}@nata3lm.test`, emailVerified: true });
    await db.insert(userRoles).values(u.roles.map((role) => ({ userId: u.id, role })));
  }
  const [qudurat] = await db.select().from(tracks).where(eq(tracks.slug, "qudurat"));
  courseId = (
    await createCourse(db, teacher, {
      slug: `${P}course`,
      kind: "track_course",
      trackId: qudurat.id,
      titleAr: "كورس",
      titleEn: "Course",
      termEndsAt: new Date(Date.now() + 200 * DAY),
    })
  ).id;
  const unit = await addUnit(db, teacher, courseId, { titleAr: "و", titleEn: "Unit" });
  for (let i = 0; i < 10; i++)
    lessonIds.push((await addLesson(db, teacher, unit.id, { slug: `l${i}`, titleAr: `د${i}`, titleEn: `L${i}` })).id);
  await submitForReview(db, teacher, courseId);
  await decideReview(db, admin, courseId, "approved");
  await setCourseStaff(db, admin, courseId, { userId: teacher.id, role: "teacher", revenueShareBps: 4000 });
  termId = (
    await saveProduct(db, admin, {
      type: "term",
      titleAr: "ترم",
      titleEn: `${P}term`,
      priceHalalas: 30_000,
      installmentsAllowed: true,
      courseIds: [courseId],
      installmentDates: [
        new Date(Date.now() + 5 * DAY),
        new Date(Date.now() + 35 * DAY),
        new Date(Date.now() + 65 * DAY),
      ],
    })
  ).id;
  lifeId = (
    await saveProduct(db, admin, {
      type: "lifetime",
      titleAr: "دائم",
      titleEn: `${P}life`,
      priceHalalas: 20_000,
      courseIds: [courseId],
    })
  ).id;
});

afterAll(async () => {
  await cleanup();
  await db.$client.end();
});

describe("coupons (FR-068, INV-6)", () => {
  it("applies a percent coupon on the server and a 1-use coupon can't be used twice in parallel", async () => {
    await saveCoupon(db, admin, { code: "ITN-ONE", kind: "percent", value: 5000, maxUses: 1 });
    const results = await Promise.allSettled([
      createOrder(db, sara, { productId: lifeId, plan: "full", couponCode: "itn-one" }),
      createOrder(db, omar, { productId: lifeId, plan: "full", couponCode: "ITN-ONE" }),
    ]);
    const ok = results.filter((r) => r.status === "fulfilled");
    expect(ok).toHaveLength(1);
    expect((ok[0] as PromiseFulfilledResult<{ total: number }>).value.total).toBe(10_000);
    const failed = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(failed.reason).toBeInstanceOf(DiscountError);
  });

  it("a 100% coupon pays the order immediately", async () => {
    await saveCoupon(db, admin, { code: "ITN-FREE", kind: "percent", value: 10_000, maxUses: 5 });
    const res = await createOrder(db, nour, { productId: lifeId, plan: "full", couponCode: "ITN-FREE" });
    expect(res).toMatchObject({ total: 0, paid: true });
    expect(await hasActiveEnrollment(db, nour.id, courseId)).toBe(true);
  });
});

describe("referral credit (RULE-010) and marketer commission (RULE-009) in the ledger (RULE-008)", () => {
  it("referral: 10% off the first purchase, referrer earns 10% of what's paid as credit", async () => {
    const code = await getOrCreateReferralCode(db, sara);
    await expect(createOrder(db, sara, { productId: termId, plan: "full", referralCode: code })).rejects.toBeInstanceOf(
      DiscountError,
    );
    const order = await createOrder(db, lina, { productId: termId, plan: "full", referralCode: code });
    expect(order.total).toBe(27_000);
    await payNext(lina, order.orderId);
    expect(await creditBalance(db, sara.id)).toBe(2700);
    // Teacher's 40% of the net (no fee, no marketer) = 10,800.
    expect(await earningsBalance(db, teacher.id)).toBe(10_800);
  });

  it("marketer attribution gives the student a discount and the marketer a commission", async () => {
    await saveMarketerCode(db, admin, {
      userId: marketer.id,
      code: "ITNMKT",
      commissionBps: 1000,
      studentDiscountBps: 500,
    });
    await expect(
      saveMarketerCode(db, admin, { userId: omar.id, code: "ITNX", commissionBps: 10 }),
    ).rejects.toBeInstanceOf(DiscountError);
    await recordAttribution(db, omar.id, "itnmkt");
    const order = await createOrder(db, omar, { productId: termId, plan: "full" });
    expect(order.total).toBe(28_500);
    const before = await earningsBalance(db, teacher.id);
    await payNext(omar, order.orderId);
    expect(await earningsBalance(db, marketer.id)).toBe(2850);
    expect((await earningsBalance(db, teacher.id)) - before).toBe(Math.floor((28_500 - 2850) * 0.4));
  });

  it("credit is spent at checkout and returned when the order is replaced", async () => {
    const credit = await creditBalance(db, sara.id);
    // Sara owns a lifetime order only if the coupon race picked her; use the term product instead.
    const first = await createOrder(db, sara, { productId: termId, plan: "full", useCredit: true });
    expect(await creditBalance(db, sara.id)).toBe(0);
    await createOrder(db, sara, { productId: termId, plan: "full" });
    expect(await creditBalance(db, sara.id)).toBe(credit);
    const [cancelled] = await db.select().from(orders).where(eq(orders.id, first.orderId));
    expect(cancelled.status).toBe("cancelled");
  });

  it("payouts can't exceed the balance and need money rights", async () => {
    const balance = await earningsBalance(db, teacher.id);
    await expect(
      recordPayout(db, teacher, { beneficiaryId: teacher.id, amount: 1, method: "bank", reference: "x1" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      recordPayout(db, admin, { beneficiaryId: teacher.id, amount: balance + 1, method: "bank", reference: "x2" }),
    ).rejects.toBeTruthy();
    await recordPayout(db, admin, {
      beneficiaryId: teacher.id,
      amount: 1000,
      method: "bank transfer",
      reference: "TRX-1",
    });
    expect(await earningsBalance(db, teacher.id)).toBe(balance - 1000);
  });
});

describe("installments job (RULE-007)", () => {
  it("reminds once, locks after grace, unlocks on payment; a second run changes nothing", async () => {
    const order = await createOrder(db, huda, { productId: termId, plan: "installments" });
    await payNext(huda, order.orderId);
    const dues = await db.select().from(installmentDues).where(eq(installmentDues.orderId, order.orderId));
    const second = dues.find((d) => d.seq === 2)!;

    const soon = new Date(second.dueAt.getTime() - 2 * DAY);
    const r1 = await runInstallmentsJob(db, soon);
    expect(r1.reminded3d).toBeGreaterThanOrEqual(1);
    const r1b = await runInstallmentsJob(db, soon);
    expect(r1b.reminded3d).toBe(0);

    const late = new Date(second.dueAt.getTime() + 4 * DAY);
    await runInstallmentsJob(db, late);
    const r2 = await runInstallmentsJob(db, late);
    expect(r2.locked).toBe(0);
    const [locked] = await db
      .select()
      .from(enrollments)
      .where(and(eq(enrollments.orderId, order.orderId)));
    expect(locked.status).toBe("locked");
    expect(await hasActiveEnrollment(db, huda.id, courseId)).toBe(false);

    await payNext(huda, order.orderId);
    const [unlocked] = await db.select().from(enrollments).where(eq(enrollments.id, locked.id));
    expect(unlocked.status).toBe("active");
  });

  it("expires enrollments past their end date", async () => {
    const [row] = await db
      .insert(enrollments)
      .values({
        userId: omar.id,
        courseId,
        source: "manual",
        endsAt: new Date(Date.now() - DAY),
        lessonId: lessonIds[0],
      })
      .returning();
    expect(await expireEnrollments(db)).toBeGreaterThanOrEqual(1);
    const [after] = await db.select().from(enrollments).where(eq(enrollments.id, row.id));
    expect(after.status).toBe("expired");
  });
});

describe("refunds (RULE-011)", () => {
  it("eligible within the window with low consumption; approval revokes access and reverses the ledger", async () => {
    const [order] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.userId, lina.id), eq(orders.status, "paid")));
    await db.insert(lessonProgress).values({ userId: lina.id, lessonId: lessonIds[0], completedAt: new Date() });
    const elig = await refundEligibility(db, lina.id, order.id);
    expect(elig).toMatchObject({ eligible: true, consumptionBps: 1000 });
    const teacherBefore = await earningsBalance(db, teacher.id);
    const { refundId } = await requestRefund(db, lina, order.id, "مش مناسبة ليا");
    await expect(requestRefund(db, lina, order.id, "طلب تاني مكرر")).rejects.toMatchObject({
      code: "already_requested",
    });
    await expect(decideRefund(db, teacher, refundId, { decision: "approved", note: "ok" })).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await decideRefund(db, admin, refundId, { decision: "approved", note: "اتحوّل", payoutReference: "TRX-9" });
    expect(await hasActiveEnrollment(db, lina.id, courseId)).toBe(false);
    expect(await earningsBalance(db, teacher.id)).toBe(teacherBefore - 10_800);
    const saraEntries = await db
      .select()
      .from(ledgerEntries)
      .where(and(eq(ledgerEntries.beneficiaryId, sara.id), eq(ledgerEntries.orderId, order.id)));
    expect(saraEntries.reduce((s, e) => s + e.amount, 0)).toBe(0);
  });

  it("too much consumption is refused", async () => {
    const [order] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.userId, omar.id), eq(orders.status, "paid")));
    for (const id of lessonIds.slice(0, 3))
      await db.insert(lessonProgress).values({ userId: omar.id, lessonId: id, videoBps: 6000 }).onConflictDoNothing();
    expect(await refundEligibility(db, omar.id, order.id)).toMatchObject({
      eligible: false,
      reason: "consumed_too_much",
    });
  });
});

describe("Moyasar webhook (FR-073)", () => {
  it("rejects bad secrets, applies a matching payment once, and rejects a wrong amount", async () => {
    process.env.MOYASAR_WEBHOOK_SECRET = "whsec-test";
    const order = await createOrder(db, omar, { productId: lifeId, plan: "full" });
    const [due] = await db.select().from(installmentDues).where(eq(installmentDues.orderId, order.orderId));
    const body = (amount: number, id = `pay_${P}1`) => ({
      id: "evt",
      type: "payment_paid",
      secret_token: "whsec-test",
      data: {
        id,
        status: "paid",
        amount,
        currency: "SAR",
        fee: 300,
        metadata: { order_id: order.orderId, due_id: due.id },
      },
    });
    expect((await handleMoyasarWebhook(db, { ...body(due.amount), secret_token: "nope" })).status).toBe(401);
    expect(await handleMoyasarWebhook(db, body(due.amount - 1, `pay_${P}bad`))).toMatchObject({
      status: 200,
      body: "rejected",
    });
    expect(await handleMoyasarWebhook(db, body(due.amount))).toMatchObject({ body: "applied" });
    expect(await handleMoyasarWebhook(db, body(due.amount))).toMatchObject({ body: "duplicate" });
    const [paid] = await db.select().from(orders).where(eq(orders.id, order.orderId));
    expect(paid.status).toBe("paid");
  });
});

describe("Paymob (owner request 2026-11-16)", () => {
  it("starts a hosted checkout for the next due, then only a signed, matching callback approves it", async () => {
    Object.assign(process.env, {
      PAYMOB_SECRET_KEY: "sk_test",
      PAYMOB_PUBLIC_KEY: "pk_test",
      PAYMOB_HMAC_SECRET: "hmac-test",
      PAYMOB_INTEGRATION_IDS: "123",
    });
    const order = await createOrder(db, yara, { productId: lifeId, plan: "full" });
    const [due] = await db.select().from(installmentDues).where(eq(installmentDues.orderId, order.orderId));

    // Start: the intention carries our order and due; nobody else can start a payment for this order.
    let sent: { reference: string; amountHalalas: number } | null = null;
    const fake = async (input: { reference: string; amountHalalas: number }) => {
      sent = input;
      return { url: "https://ksa.paymob.com/unifiedcheckout/?x", intentionId: "int_1" };
    };
    await expect(startPaymobPayment(db, omar, order.orderId, "ar", fake as never)).rejects.toMatchObject({
      code: "not_found",
    });
    const started = await startPaymobPayment(db, yara, order.orderId, "ar", fake as never);
    expect(started.url).toContain("unifiedcheckout");
    expect(sent!.amountHalalas).toBe(due.amount);

    const obj = (amount: number, id: number, success = true): PaymobCallback["obj"] => ({
      id,
      amount_cents: amount,
      created_at: "2026-11-16T10:00:00.000000",
      currency: "SAR",
      error_occured: false,
      has_parent_transaction: false,
      integration_id: 123,
      is_3d_secure: true,
      is_auth: false,
      is_capture: false,
      is_refunded: false,
      is_standalone_payment: true,
      is_voided: false,
      owner: 1,
      pending: false,
      success,
      order: { id: 9000 + id, merchant_order_id: sent!.reference },
      source_data: { pan: "2346", sub_type: "MasterCard", type: "card" },
    });
    const sign = (o: PaymobCallback["obj"]) =>
      createHmac("sha512", "hmac-test").update(paymobHmacString(o)).digest("hex");
    const call = (o: PaymobCallback["obj"], hmac = sign(o)) =>
      handlePaymobWebhook(db, { type: "TRANSACTION", obj: o }, hmac);

    expect((await call(obj(due.amount, 1), "0".repeat(128))).status).toBe(401); // forged
    expect(await call(obj(due.amount, 2, false))).toMatchObject({ body: "ignored" }); // declined card
    expect(await call(obj(due.amount - 1, 3))).toMatchObject({ body: "rejected" }); // wrong amount
    expect(await call(obj(due.amount, 4))).toMatchObject({ body: "applied" });
    expect(await call(obj(due.amount, 4))).toMatchObject({ body: "duplicate" }); // Paymob retries
    const [paid] = await db.select().from(orders).where(eq(orders.id, order.orderId));
    expect(paid.status).toBe("paid");
    expect(await hasActiveEnrollment(db, yara.id, courseId)).toBe(true);
    // Paid: no second payment can start.
    await expect(startPaymobPayment(db, yara, order.orderId, "ar", fake as never)).rejects.toMatchObject({
      code: "wrong_status",
    });
  });
});

describe("teacher shares never block a payment (bug 2026-11-16)", () => {
  it("the admin can't set a subject's teacher shares above 100% in total", async () => {
    // The first teacher already has 40%; 70% more would be 110%.
    await expect(
      setCourseStaff(db, admin, courseId, { userId: teacher2.id, role: "teacher", revenueShareBps: 7000 }),
    ).rejects.toMatchObject({ code: "shares_over_100" });
    await setCourseStaff(db, admin, courseId, { userId: teacher2.id, role: "teacher", revenueShareBps: 6000 });
    await setCourseStaff(db, admin, courseId, { userId: teacher2.id, role: "assistant", revenueShareBps: 0 });
  });

  it("shares that already add up to more than 100% are scaled down, so approval still works", () => {
    const fitted = fitShares([
      { userId: "a", shareBps: 6000 },
      { userId: "b", shareBps: 6000 },
    ]);
    expect(fitted.map((t) => t.shareBps)).toEqual([5000, 5000]);
    expect(fitShares([{ userId: "a", shareBps: 4000 }])).toEqual([{ userId: "a", shareBps: 4000 }]);
  });
});

describe("staff share setup sanity", () => {
  it("teacher share stored", async () => {
    const [s] = await db
      .select()
      .from(courseStaff)
      .where(and(eq(courseStaff.courseId, courseId), eq(courseStaff.userId, teacher.id)));
    expect(s.revenueShareBps).toBe(4000);
  });
});
