import { randomInt } from "node:crypto";
import { and, count, desc, eq, gt, inArray, ne, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import {
  attributions,
  auditLog,
  couponRedemptions,
  coupons,
  marketerCodes,
  orders,
  referralCodes,
  userRoles,
} from "@/server/db/schema";
import { assertCan, ForbiddenError, type Actor } from "@/server/permissions";
import type { Discount } from "@/lib/money";
import { getSetting } from "./settings";

/** Coupons (FR-068), referral codes (FR-069, RULE-010), marketer codes and attribution (FR-070, RULE-009). */

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type DbOrTx = Db | Tx;

export class DiscountError extends Error {
  constructor(
    public readonly code:
      | "coupon_invalid"
      | "coupon_expired"
      | "coupon_used_up"
      | "coupon_not_applicable"
      | "referral_invalid"
      | "marketer_invalid",
  ) {
    super(code);
    this.name = "DiscountError";
  }
}

const normalize = (code: string) => code.trim().toUpperCase().replace(/\s+/g, "");

/* ───────── Coupons ───────── */

const couponInput = z
  .object({
    code: z
      .string()
      .trim()
      .min(3)
      .max(30)
      .regex(/^[A-Za-z0-9_-]+$/),
    kind: z.enum(["percent", "fixed"]),
    value: z.coerce.number().int().positive(),
    startsAt: z.coerce.date().nullish(),
    endsAt: z.coerce.date().nullish(),
    maxUses: z.coerce.number().int().positive().nullish(),
    perUserLimit: z.coerce.number().int().min(1).max(100).default(1),
    productIds: z.array(z.string().uuid()).max(100).default([]),
    active: z.boolean().default(true),
  })
  .refine((c) => c.kind !== "percent" || c.value <= 10_000, { path: ["value"], message: "max 100%" });

export async function saveCoupon(db: Db, actor: Actor | null, input: unknown, couponId?: string) {
  assertCan(actor, "commerce.manage");
  const data = couponInput.parse(input);
  const values = {
    ...data,
    code: normalize(data.code),
    startsAt: data.startsAt ?? null,
    endsAt: data.endsAt ?? null,
    maxUses: data.maxUses ?? null,
  };
  return db.transaction(async (tx) => {
    const [row] = couponId
      ? await tx.update(coupons).set(values).where(eq(coupons.id, couponId)).returning()
      : await tx.insert(coupons).values(values).returning();
    await tx
      .insert(auditLog)
      .values({
        actorId: actor.id,
        action: couponId ? "coupon.update" : "coupon.create",
        entity: "coupons",
        entityId: row.id,
        after: values,
      });
    return row;
  });
}

export async function listCoupons(db: Db, actor: Actor | null) {
  assertCan(actor, "commerce.manage");
  return db.select().from(coupons).orderBy(desc(coupons.createdAt));
}

/** Validates a coupon for a user and product; with `lock` it takes a row lock for the checkout transaction (INV-6). */
export async function resolveCoupon(
  db: DbOrTx,
  codeRaw: string,
  userId: string,
  productId: string,
  now = new Date(),
  lock = false,
) {
  const code = normalize(codeRaw);
  const query = db.select().from(coupons).where(eq(coupons.code, code));
  const [coupon] = lock ? await query.for("update") : await query;
  if (!coupon || !coupon.active) throw new DiscountError("coupon_invalid");
  if ((coupon.startsAt && coupon.startsAt > now) || (coupon.endsAt && coupon.endsAt <= now))
    throw new DiscountError("coupon_expired");
  if (coupon.productIds.length && !coupon.productIds.includes(productId))
    throw new DiscountError("coupon_not_applicable");
  if (coupon.maxUses !== null && coupon.uses >= coupon.maxUses) throw new DiscountError("coupon_used_up");
  const [{ n }] = await db
    .select({ n: count() })
    .from(couponRedemptions)
    .where(and(eq(couponRedemptions.couponId, coupon.id), eq(couponRedemptions.userId, userId)));
  if (n >= coupon.perUserLimit) throw new DiscountError("coupon_used_up");
  const discount: Discount =
    coupon.kind === "percent" ? { kind: "percent", bps: coupon.value } : { kind: "fixed", amount: coupon.value };
  return { coupon, discount };
}

/** Consumes one use inside the checkout transaction (after resolveCoupon with lock). */
export async function consumeCoupon(tx: Tx, couponId: string, userId: string, orderId: string) {
  await tx
    .update(coupons)
    .set({ uses: sql`${coupons.uses} + 1` })
    .where(eq(coupons.id, couponId));
  await tx.insert(couponRedemptions).values({ couponId, userId, orderId });
}

/* ───────── Referral codes ───────── */

const ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789";

/** The student's own referral code (created on first request). */
export async function getOrCreateReferralCode(db: Db, actor: Actor | null) {
  if (!actor) throw new ForbiddenError("self");
  const [existing] = await db.select().from(referralCodes).where(eq(referralCodes.userId, actor.id));
  if (existing) return existing.code;
  for (let attempt = 0; attempt < 5; attempt++) {
    let code = "";
    for (let i = 0; i < 7; i++) code += ALPHABET[randomInt(ALPHABET.length)];
    const inserted = await db
      .insert(referralCodes)
      .values({ userId: actor.id, code })
      .onConflictDoNothing()
      .returning();
    if (inserted.length) return inserted[0].code;
    const [mine] = await db.select().from(referralCodes).where(eq(referralCodes.userId, actor.id));
    if (mine) return mine.code;
  }
  throw new Error("Could not create a referral code");
}

/** First purchase only (any earlier non-cancelled order counts), never your own code. */
export async function resolveReferral(db: DbOrTx, codeRaw: string, userId: string) {
  const [ref] = await db
    .select()
    .from(referralCodes)
    .where(eq(referralCodes.code, normalize(codeRaw)));
  if (!ref || ref.userId === userId) throw new DiscountError("referral_invalid");
  const [{ n }] = await db
    .select({ n: count() })
    .from(orders)
    .where(and(eq(orders.userId, userId), ne(orders.status, "cancelled"), ne(orders.status, "pending_payment")));
  if (n > 0) throw new DiscountError("referral_invalid");
  return { referrerUserId: ref.userId, discountBps: await getSetting(db as Db, "referral_discount_bps") };
}

/* ───────── Marketers ───────── */

const marketerInput = z.object({
  userId: z.string().min(1).max(100),
  code: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[A-Za-z0-9_-]+$/),
  commissionBps: z.coerce.number().int().min(0).max(5000),
  studentDiscountBps: z.coerce.number().int().min(0).max(5000).default(0),
  active: z.boolean().default(true),
});

/** Super admin sets marketer codes and their commission (RULE-015). The user must hold the marketer role. */
export async function saveMarketerCode(db: Db, actor: Actor | null, input: unknown, id?: string) {
  assertCan(actor, "money.manage");
  const data = marketerInput.parse(input);
  return db.transaction(async (tx) => {
    const [role] = await tx
      .select()
      .from(userRoles)
      .where(and(eq(userRoles.userId, data.userId), eq(userRoles.role, "marketer")));
    if (!role) throw new DiscountError("marketer_invalid");
    const values = { ...data, code: normalize(data.code) };
    const [row] = id
      ? await tx.update(marketerCodes).set(values).where(eq(marketerCodes.id, id)).returning()
      : await tx.insert(marketerCodes).values(values).returning();
    await tx
      .insert(auditLog)
      .values({
        actorId: actor.id,
        action: id ? "marketer.update" : "marketer.create",
        entity: "marketer_codes",
        entityId: row.id,
        after: values,
      });
    return row;
  });
}

export async function findMarketerCode(db: DbOrTx, codeRaw: string) {
  const [row] = await db
    .select()
    .from(marketerCodes)
    .where(and(eq(marketerCodes.code, normalize(codeRaw)), eq(marketerCodes.active, true)));
  return row ?? null;
}

/** Stores a 30-day attribution for a signed-in user who arrived through /r/<code>. */
export async function recordAttribution(db: Db, userId: string, codeRaw: string, now = new Date()) {
  const code = await findMarketerCode(db, codeRaw);
  if (!code || code.userId === userId) return null;
  const days = await getSetting(db, "attribution_days");
  const [row] = await db
    .insert(attributions)
    .values({ userId, marketerCodeId: code.id, expiresAt: new Date(now.getTime() + days * 24 * 60 * 60 * 1000) })
    .returning();
  return row;
}

/** The most recent unexpired attribution, or an explicit code typed at checkout (wins). */
export async function resolveMarketer(
  db: DbOrTx,
  userId: string,
  codeRaw: string | null | undefined,
  now = new Date(),
) {
  if (codeRaw) {
    const code = await findMarketerCode(db, codeRaw);
    if (!code || code.userId === userId) throw new DiscountError("marketer_invalid");
    return code;
  }
  const [att] = await db
    .select({ code: marketerCodes })
    .from(attributions)
    .innerJoin(marketerCodes, eq(marketerCodes.id, attributions.marketerCodeId))
    .where(and(eq(attributions.userId, userId), gt(attributions.expiresAt, now), eq(marketerCodes.active, true)))
    .orderBy(desc(attributions.createdAt))
    .limit(1);
  return att?.code ?? null;
}

export async function listMarketerSales(db: Db, actor: Actor | null, userId: string) {
  if (!actor) throw new ForbiddenError("self");
  if (actor.id !== userId) assertCan(actor, "money.manage");
  const codes = await db.select().from(marketerCodes).where(eq(marketerCodes.userId, userId));
  const ids = codes.map((c) => c.id);
  const sales = ids.length
    ? await db
        .select({
          id: orders.id,
          total: orders.total,
          status: orders.status,
          createdAt: orders.createdAt,
          marketerCodeId: orders.marketerCodeId,
        })
        .from(orders)
        .where(inArray(orders.marketerCodeId, ids))
        .orderBy(desc(orders.createdAt))
        .limit(200)
    : [];
  return { codes, sales };
}
