import { randomInt } from "node:crypto";
import type { Db } from "@/server/db/client";
import { couponInput, marketerInput, normalizeCode as normalize } from "@/server/modules/commerce/dto/discounts.dto";
import { auditRepository } from "@/server/common/audit.repository";
import { discountsRepository as repo } from "@/server/modules/commerce/repository/discounts.repository";
import type { Executor, Tx } from "@/server/common/executor";
import { assertCan, ForbiddenError, type Actor } from "@/server/common/permissions";
import type { Discount } from "@shared/money";
import { getSetting } from "@/server/modules/settings/service/settings.service";

/** Coupons (FR-068), referral codes (FR-069, RULE-010), marketer codes and attribution (FR-070, RULE-009). */

type DbOrTx = Executor;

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

/* ───────── Coupons ───────── */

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
    const row = couponId ? await repo.updateCoupon(tx, couponId, values) : await repo.insertCoupon(tx, values);
    await auditRepository.insert(tx, {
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
  return repo.listCoupons(db);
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
  const coupon = await repo.findCouponByCode(db, code, lock);
  if (!coupon || !coupon.active) throw new DiscountError("coupon_invalid");
  if ((coupon.startsAt && coupon.startsAt > now) || (coupon.endsAt && coupon.endsAt <= now))
    throw new DiscountError("coupon_expired");
  if (coupon.productIds.length && !coupon.productIds.includes(productId))
    throw new DiscountError("coupon_not_applicable");
  if (coupon.maxUses !== null && coupon.uses >= coupon.maxUses) throw new DiscountError("coupon_used_up");
  if ((await repo.countRedemptions(db, coupon.id, userId)) >= coupon.perUserLimit)
    throw new DiscountError("coupon_used_up");
  const discount: Discount =
    coupon.kind === "percent" ? { kind: "percent", bps: coupon.value } : { kind: "fixed", amount: coupon.value };
  return { coupon, discount };
}

/** Consumes one use inside the checkout transaction (after resolveCoupon with lock). */
export async function consumeCoupon(tx: Tx, couponId: string, userId: string, orderId: string) {
  await repo.recordRedemption(tx, couponId, userId, orderId);
}

/* ───────── Referral codes ───────── */

const ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789";

/** The student's own referral code (created on first request). */
export async function getOrCreateReferralCode(db: Db, actor: Actor | null) {
  if (!actor) throw new ForbiddenError("self");
  const existing = await repo.findReferralOf(db, actor.id);
  if (existing) return existing.code;
  for (let attempt = 0; attempt < 5; attempt++) {
    let code = "";
    for (let i = 0; i < 7; i++) code += ALPHABET[randomInt(ALPHABET.length)];
    const inserted = await repo.insertReferral(db, actor.id, code);
    if (inserted) return inserted.code;
    const mine = await repo.findReferralOf(db, actor.id);
    if (mine) return mine.code;
  }
  throw new Error("Could not create a referral code");
}

/** First purchase only (any earlier non-cancelled order counts), never your own code. */
export async function resolveReferral(db: DbOrTx, codeRaw: string, userId: string) {
  const ref = await repo.findReferralByCode(db, normalize(codeRaw));
  if (!ref || ref.userId === userId) throw new DiscountError("referral_invalid");
  if ((await repo.countPurchases(db, userId)) > 0) throw new DiscountError("referral_invalid");
  return { referrerUserId: ref.userId, discountBps: await getSetting(db as Db, "referral_discount_bps") };
}

/* ───────── Marketers ───────── */

/** Super admin sets marketer codes and their commission (RULE-015). The user must hold the marketer role. */
export async function saveMarketerCode(db: Db, actor: Actor | null, input: unknown, id?: string) {
  assertCan(actor, "money.manage");
  const data = marketerInput.parse(input);
  return db.transaction(async (tx) => {
    if (!(await repo.hasMarketerRole(tx, data.userId))) throw new DiscountError("marketer_invalid");
    const values = { ...data, code: normalize(data.code) };
    const row = id ? await repo.updateMarketerCode(tx, id, values) : await repo.insertMarketerCode(tx, values);
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: id ? "marketer.update" : "marketer.create",
      entity: "marketer_codes",
      entityId: row.id,
      after: values,
    });
    return row;
  });
}

export const findMarketerCode = (db: DbOrTx, codeRaw: string) => repo.findActiveMarketerCode(db, normalize(codeRaw));

/** What a /r/<code> link is: a marketer code ("m"), a student's referral code ("r"), or nothing. */
export async function resolveRefCode(db: DbOrTx, codeRaw: string): Promise<"m" | "r" | null> {
  const code = normalize(codeRaw);
  if (await repo.findActiveMarketerCode(db, code)) return "m";
  if (await repo.findReferralByCode(db, code)) return "r";
  return null;
}

/** Stores a 30-day attribution for a signed-in user who arrived through /r/<code>. */
export async function recordAttribution(db: Db, userId: string, codeRaw: string, now = new Date()) {
  const code = await findMarketerCode(db, codeRaw);
  if (!code || code.userId === userId) return null;
  const days = await getSetting(db, "attribution_days");
  return repo.insertAttribution(db, {
    userId,
    marketerCodeId: code.id,
    expiresAt: new Date(now.getTime() + days * 24 * 60 * 60 * 1000),
  });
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
  return repo.latestAttribution(db, userId, now);
}

export async function listMarketerSales(db: Db, actor: Actor | null, userId: string) {
  if (!actor) throw new ForbiddenError("self");
  if (actor.id !== userId) assertCan(actor, "money.manage");
  const codes = await repo.marketerCodesOf(db, userId);
  const sales = await repo.salesOfCodes(
    db,
    codes.map((c) => c.id),
  );
  return { codes, sales };
}
