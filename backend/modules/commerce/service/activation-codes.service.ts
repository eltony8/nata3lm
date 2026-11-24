import { createHash, randomInt } from "node:crypto";
import type { Db } from "@/server/db/client";
import {
  batchInput,
  redeemCodeInput,
  type GeneratedBatchDto,
} from "@/server/modules/commerce/dto/activation-codes.dto";
import { activationCodesRepository as repo } from "@/server/modules/commerce/repository/activation-codes.repository";
import { auditRepository } from "@/server/common/audit.repository";
import { ordersRepository } from "@/server/modules/commerce/repository/orders.repository";
import { paymentsRepository } from "@/server/modules/commerce/repository/payments.repository";
import { assertCan, ForbiddenError, type Actor } from "@/server/common/permissions";
import { CommerceError } from "@/server/modules/commerce/service/commerce-errors.service";
import { alreadyOwns, grantProductAccess } from "@/server/modules/commerce/service/enrollments.service";
import { loadProduct } from "@/server/modules/commerce/service/products.service";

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

/** Generates codes; the plain codes are returned **once** (for the CSV) and only hashes are stored. */
export async function generateBatch(db: Db, actor: Actor | null, input: unknown): Promise<GeneratedBatchDto> {
  assertCan(actor, "commerce.manage");
  const data = batchInput.parse(input);
  return db.transaction(async (tx) => {
    const product = await loadProduct(tx, data.productId);
    if (!product) throw new CommerceError("not_found");
    const batchId = await repo.insertBatch(tx, {
      productId: data.productId,
      count: data.count,
      note: data.note ?? null,
      createdBy: actor.id,
    });
    const codes = new Set<string>();
    while (codes.size < data.count) codes.add(generateCode());
    const list = [...codes];
    await repo.insertCodes(
      tx,
      list.map((code) => ({
        batchId,
        productId: data.productId,
        codeHash: hashCode(code),
        codePlain: code,
        expiresAt: data.expiresAt ?? null,
      })),
    );
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: "codes.generate",
      entity: "activation_code_batches",
      entityId: batchId,
      after: { productId: data.productId, count: data.count, expiresAt: data.expiresAt ?? null },
    });
    return { batchId, codes: list };
  });
}

export async function listBatchCodes(db: Db, actor: Actor | null, batchId: string) {
  assertCan(actor, "commerce.manage");
  return repo.listCodesByBatch(db, batchId);
}

const MAX_FAILED_PER_10_MIN = 5;

/**
 * Redeems a code for the signed-in student. Race-safe (RULE-022): the UPDATE only succeeds while
 * `redeemed_by` is null, so two parallel redemptions can't both win. Failed attempts are rate-limited.
 */
export async function redeemCode(db: Db, actor: Actor | null, rawCode: unknown) {
  if (!actor) throw new ForbiddenError("self");
  const code = redeemCodeInput.parse(rawCode);
  const since = new Date(Date.now() - 10 * 60 * 1000);
  if ((await repo.countFailedRedeems(db, actor.id, since)) >= MAX_FAILED_PER_10_MIN)
    throw new CommerceError("rate_limited");

  const fail = async (reason: "code_invalid" | "code_used" | "code_expired") => {
    await auditRepository.insert(db, {
      actorId: actor.id,
      action: "codes.redeem_failed",
      entity: "activation_codes",
      after: { reason },
    });
    throw new CommerceError(reason);
  };

  const hash = hashCode(code);
  const now = new Date();
  try {
    return await db.transaction(async (tx) => {
      const claimed = await repo.claim(tx, hash, actor.id, now);
      if (!claimed) throw new CommerceError("code_invalid");
      const product = await loadProduct(tx, claimed.productId);
      if (!product) throw new CommerceError("not_found");
      if (await alreadyOwns(tx, actor.id, product, now)) throw new CommerceError("already_enrolled");
      const orderId = await ordersRepository.insert(tx, {
        userId: actor.id,
        productId: product.id,
        plan: "full",
        subtotal: product.priceHalalas,
        couponDiscount: product.priceHalalas,
        total: 0,
        status: "paid",
      });
      await paymentsRepository.insert(tx, {
        orderId,
        provider: "activation_code",
        amount: 0,
        status: "approved",
        providerRef: `code:${claimed.id}`,
        reviewedAt: now,
      });
      await grantProductAccess(tx, { userId: actor.id, product, orderId, source: "code", actorId: actor.id });
      await auditRepository.insert(tx, {
        actorId: actor.id,
        action: "codes.redeem",
        entity: "activation_codes",
        entityId: claimed.id,
        after: { productId: product.id, orderId },
      });
      return { productId: product.id, orderId };
    });
  } catch (error) {
    if (error instanceof CommerceError && error.code === "code_invalid") {
      // Tell used/expired apart for a helpful message (still counted as a failure).
      const row = await repo.findByHash(db, hash);
      if (!row) return fail("code_invalid");
      if (row.redeemedBy) return fail("code_used");
      return fail("code_expired");
    }
    throw error;
  }
}

export async function listBatches(db: Db, actor: Actor | null) {
  assertCan(actor, "commerce.manage");
  const batches = await repo.listBatches(db);
  const out = [];
  for (const b of batches) out.push({ ...b, redeemed: await repo.countRedeemed(db, b.id) });
  return out;
}
