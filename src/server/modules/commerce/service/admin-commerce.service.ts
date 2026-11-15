import type { Db } from "@/server/db/client";
import { assertCan, ForbiddenError, type Actor } from "@/server/common/permissions";
import { adminCommerceRepository as repo } from "@/server/modules/commerce/repository/admin-commerce.repository";
import { consumptionBps } from "@/server/modules/commerce/service/refunds.service";
import { saveMarketerCode } from "@/server/modules/commerce/service/discounts.service";

/** Read models for the admin commerce screens (coupons, marketers, refunds). */

/** Coupons with how many times each was used. */
export async function listCouponsWithUse(db: Db, actor: Actor | null) {
  assertCan(actor, "commerce.manage");
  return repo.couponsWithUse(db);
}

/** Marketer codes with the marketer's name/email and paid orders. Super admin (RULE-015). */
export async function listMarketerCodes(db: Db, actor: Actor | null) {
  assertCan(actor, "money.manage");
  return repo.marketerCodesWithSales(db);
}

/** Creates a marketer code from the marketer's email (the user must hold the marketer role). */
export async function saveMarketerCodeByEmail(
  db: Db,
  actor: Actor | null,
  input: { email: string; code: string; commissionBps: number; studentDiscountBps?: number; active?: boolean },
  id?: string,
) {
  assertCan(actor, "money.manage");
  const userId = await repo.userIdByEmail(
    db,
    String(input.email ?? "")
      .trim()
      .toLowerCase(),
  );
  if (!userId) throw new ForbiddenError("self");
  return saveMarketerCode(db, actor, { ...input, userId }, id);
}

/** Refund requests with the student, product, amount paid and how much they consumed. */
export async function listRefundsDetailed(
  db: Db,
  actor: Actor | null,
  status: "pending" | "approved" | "rejected" = "pending",
) {
  assertCan(actor, "money.manage");
  const rows = await repo.refundsWithOrder(db, status);
  const paid = await repo.paidByOrder(
    db,
    rows.map((r) => r.request.orderId),
  );
  const out = [];
  for (const r of rows)
    out.push({
      ...r,
      paid: paid.find((p) => p.orderId === r.request.orderId)?.amount ?? 0,
      consumptionBps: await consumptionBps(db, r.request.userId, r.request.orderId),
    });
  return out;
}
