import { createHash, randomInt } from "node:crypto";
import { and, count, desc, eq, gt, gte, isNull, or } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import { activationCodeBatches, activationCodes, auditLog, orders, payments } from "@/server/db/schema";
import { assertCan, ForbiddenError, type Actor } from "@/server/permissions";
import { CommerceError } from "./commerce-errors.service";
import { alreadyOwns, grantProductAccess } from "./enrollments.service";
import { loadProduct } from "./products.service";

/** Activation codes (FR-064, FR-065, RULE-022). */

// Crockford-style alphabet: no I, L, O, U (no confusion when typed from a card).
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export function normalizeCode(input: string) {
  return input.toUpperCase().replace(/[\s-]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
}

export function hashCode(code: string) {
  return createHash("sha256").update(normalizeCode(code)).digest("hex");
}

export function generateCode() {
  let raw = "";
  for (let i = 0; i < 12; i++) raw += ALPHABET[randomInt(ALPHABET.length)];
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

const batchInput = z.object({
  productId: z.string().uuid(),
  count: z.coerce.number().int().min(1).max(1000),
  expiresAt: z.coerce.date().nullish(),
  note: z.string().trim().max(300).nullish(),
});

/** Generates codes; the plain codes are returned **once** (for the CSV) and only hashes are stored. */
export async function generateBatch(db: Db, actor: Actor | null, input: unknown) {
  assertCan(actor, "commerce.manage");
  const data = batchInput.parse(input);
  return db.transaction(async (tx) => {
    const product = await loadProduct(tx as unknown as Db, data.productId);
    if (!product) throw new CommerceError("not_found");
    const [batch] = await tx
      .insert(activationCodeBatches)
      .values({ productId: data.productId, count: data.count, note: data.note ?? null, createdBy: actor.id })
      .returning({ id: activationCodeBatches.id });
    const codes = new Set<string>();
    while (codes.size < data.count) codes.add(generateCode());
    const list = [...codes];
    await tx.insert(activationCodes).values(
      list.map((code) => ({
        batchId: batch.id,
        productId: data.productId,
        codeHash: hashCode(code),
        expiresAt: data.expiresAt ?? null,
      })),
    );
    await tx.insert(auditLog).values({
      actorId: actor.id,
      action: "codes.generate",
      entity: "activation_code_batches",
      entityId: batch.id,
      after: { productId: data.productId, count: data.count, expiresAt: data.expiresAt ?? null },
    });
    return { batchId: batch.id, codes: list };
  });
}

const MAX_FAILED_PER_10_MIN = 5;

/**
 * Redeems a code for the signed-in student. Race-safe (RULE-022): the UPDATE only succeeds while
 * `redeemed_by` is null, so two parallel redemptions can't both win. Failed attempts are rate-limited.
 */
export async function redeemCode(db: Db, actor: Actor | null, rawCode: unknown) {
  if (!actor) throw new ForbiddenError("self");
  const code = z.string().trim().min(8).max(40).parse(rawCode);
  const since = new Date(Date.now() - 10 * 60 * 1000);
  const [{ n: failures }] = await db
    .select({ n: count() })
    .from(auditLog)
    .where(and(eq(auditLog.actorId, actor.id), eq(auditLog.action, "codes.redeem_failed"), gte(auditLog.at, since)));
  if (failures >= MAX_FAILED_PER_10_MIN) throw new CommerceError("rate_limited");

  const fail = async (reason: "code_invalid" | "code_used" | "code_expired") => {
    await db
      .insert(auditLog)
      .values({ actorId: actor.id, action: "codes.redeem_failed", entity: "activation_codes", after: { reason } });
    throw new CommerceError(reason);
  };

  const hash = hashCode(code);
  const now = new Date();
  try {
    return await db.transaction(async (tx) => {
      const [claimed] = await tx
        .update(activationCodes)
        .set({ redeemedBy: actor.id, redeemedAt: now })
        .where(
          and(
            eq(activationCodes.codeHash, hash),
            isNull(activationCodes.redeemedBy),
            or(isNull(activationCodes.expiresAt), gt(activationCodes.expiresAt, now)),
          ),
        )
        .returning();
      if (!claimed) throw new CommerceError("code_invalid");
      const product = await loadProduct(tx as unknown as Db, claimed.productId);
      if (!product) throw new CommerceError("not_found");
      if (await alreadyOwns(tx, actor.id, product, now)) throw new CommerceError("already_enrolled");
      const [order] = await tx
        .insert(orders)
        .values({
          userId: actor.id,
          productId: product.id,
          plan: "full",
          subtotal: product.priceHalalas,
          couponDiscount: product.priceHalalas,
          total: 0,
          status: "paid",
        })
        .returning({ id: orders.id });
      await tx.insert(payments).values({
        orderId: order.id,
        provider: "activation_code",
        amount: 0,
        status: "approved",
        providerRef: `code:${claimed.id}`,
        reviewedAt: now,
      });
      await grantProductAccess(tx, { userId: actor.id, product, orderId: order.id, source: "code", actorId: actor.id });
      await tx.insert(auditLog).values({
        actorId: actor.id,
        action: "codes.redeem",
        entity: "activation_codes",
        entityId: claimed.id,
        after: { productId: product.id, orderId: order.id },
      });
      return { productId: product.id, orderId: order.id };
    });
  } catch (error) {
    if (error instanceof CommerceError && error.code === "code_invalid") {
      // Tell used/expired apart for a helpful message (still counted as a failure).
      const [row] = await db.select().from(activationCodes).where(eq(activationCodes.codeHash, hash));
      if (!row) return fail("code_invalid");
      if (row.redeemedBy) return fail("code_used");
      return fail("code_expired");
    }
    throw error;
  }
}

export async function listBatches(db: Db, actor: Actor | null) {
  assertCan(actor, "commerce.manage");
  const batches = await db.select().from(activationCodeBatches).orderBy(desc(activationCodeBatches.createdAt));
  const out = [];
  for (const b of batches) {
    const [{ used }] = await db
      .select({ used: count() })
      .from(activationCodes)
      .where(and(eq(activationCodes.batchId, b.id), gt(activationCodes.redeemedAt, new Date(0))));
    out.push({ ...b, redeemed: used });
  }
  return out;
}
