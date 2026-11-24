"use server";

import { updateTag } from "next/cache";
import { cookies } from "next/headers";
import { db } from "@/server/db/client";
import { getCurrentUser, type CurrentUser } from "@/server/auth/session";
import { CATALOG_TAG } from "@/server/modules/catalog/controller/catalog.queries";
import { generateBatch, listBatchCodes, redeemCode } from "@/server/modules/commerce/service/activation-codes.service";
import {
  approvePayment,
  cancelOrder,
  createOrder,
  manualActivate,
  quote,
  rejectPayment,
  submitBankTransfer,
} from "@/server/modules/commerce/service/orders.service";
import {
  getOrCreateReferralCode,
  saveCoupon,
  saveMarketerCode,
} from "@/server/modules/commerce/service/discounts.service";
import { recordPayout } from "@/server/modules/commerce/service/ledger.service";
import { decideRefund, requestRefund } from "@/server/modules/commerce/service/refunds.service";
import { adminUnlockOrder, extendDue, waiveDue } from "@/server/modules/commerce/service/installments-admin.service";
import { REF_COOKIE } from "@/server/modules/commerce/dto/referral.dto";
import { saveProduct } from "@/server/modules/commerce/service/products.service";
import { setSetting, type SettingKey } from "@/server/modules/settings/service/settings.service";
import { startMoyasarPayment, startPaymobPayment } from "@/server/modules/commerce/service/gateway.service";
import { toActionError, type ActionResult } from "@/server/common/action-result";

/** Commerce actions. Permissions, prices and rules are enforced in the services. */
async function run<T>(fn: (actor: CurrentUser) => Promise<T>, refreshCatalog = false): Promise<ActionResult<T>> {
  const actor = await getCurrentUser();
  if (!actor) return { ok: false, error: "unauthenticated" };
  try {
    const data = await fn(actor);
    if (refreshCatalog) updateTag(CATALOG_TAG);
    return { ok: true, data };
  } catch (error) {
    return toActionError(error);
  }
}

/* Student */
export type CheckoutCodes = { couponCode?: string; referralCode?: string; marketerCode?: string; useCredit?: boolean };

/** Codes typed at checkout win; otherwise the code saved by an /r/<code> link (cookie) is used. */
async function withLinkCode(codes: CheckoutCodes): Promise<CheckoutCodes> {
  if (codes.referralCode || codes.marketerCode) return codes;
  const saved = (await cookies()).get(REF_COOKIE)?.value;
  if (!saved) return codes;
  const [kind, code] = saved.split(":");
  return kind === "m" ? { ...codes, marketerCode: code } : kind === "r" ? { ...codes, referralCode: code } : codes;
}

/** Live price for the checkout screen (server-authoritative). */
export const previewCheckout = async (productId: string, plan: "full" | "installments", codes: CheckoutCodes = {}) =>
  run(async (a) => {
    const c = await withLinkCode(codes);
    return (await quote(db(), productId, plan, { userId: a.id, ...c })).quote;
  });
export const startCheckout = async (productId: string, plan: "full" | "installments", codes: CheckoutCodes = {}) =>
  run(async (a) => createOrder(db(), a, { productId, plan, ...(await withLinkCode(codes)) }));
export const cancelMyOrder = async (orderId: string) => run((a) => cancelOrder(db(), a, String(orderId)));
export const myReferralCode = async () => run((a) => getOrCreateReferralCode(db(), a));
export const requestRefundAction = async (orderId: string, reason: string) =>
  run((a) => requestRefund(db(), a, String(orderId), reason));
export const payByBankTransfer = async (orderId: string, receiptFileId: string) =>
  run((a) => submitBankTransfer(db(), a, { orderId, receiptFileId }));
export const redeemActivationCode = async (code: string) => run((a) => redeemCode(db(), a, code));

/* Admin */
export const saveProductAction = async (input: unknown, productId?: string) =>
  run((a) => saveProduct(db(), a, input, productId), true);
export const approvePaymentAction = async (paymentId: string) => run((a) => approvePayment(db(), a, String(paymentId)));
export const rejectPaymentAction = async (paymentId: string, reason: string) =>
  run((a) => rejectPayment(db(), a, String(paymentId), reason));
export const manualActivateAction = async (input: unknown) => run((a) => manualActivate(db(), a, input));
export const generateCodesAction = async (input: unknown) => run((a) => generateBatch(db(), a, input));
export const listBatchCodesAction = async (batchId: string) => run((a) => listBatchCodes(db(), a, String(batchId)));
export const saveSettingAction = async (key: SettingKey, value: unknown) => run((a) => setSetting(db(), a, key, value));

/* Admin: discounts, installments, refunds, payouts */
export const saveCouponAction = async (input: unknown, couponId?: string) =>
  run((a) => saveCoupon(db(), a, input, couponId));
export const saveMarketerCodeAction = async (input: unknown, id?: string) =>
  run((a) => saveMarketerCode(db(), a, input, id));
export const unlockOrderAction = async (orderId: string, reason: string) =>
  run((a) => adminUnlockOrder(db(), a, String(orderId), reason));
export const extendDueAction = async (dueId: string, date: string, reason: string) =>
  run((a) => extendDue(db(), a, String(dueId), date, reason));
export const waiveDueAction = async (dueId: string, reason: string) =>
  run((a) => waiveDue(db(), a, String(dueId), reason));
export const decideRefundAction = async (refundId: string, input: unknown) =>
  run((a) => decideRefund(db(), a, String(refundId), input));
export const recordPayoutAction = async (input: unknown) => run((a) => recordPayout(db(), a, input));

/** Paymob: start a card payment for the order's next due; returns the hosted checkout URL. */
export const payWithPaymob = async (orderId: string, locale: "ar" | "en") =>
  run((a) => startPaymobPayment(db(), a, String(orderId), locale === "en" ? "en" : "ar"));

/** Moyasar: start a card/apple-pay payment for the order's next due; returns the hosted checkout URL. */
export const payWithMoyasar = async (orderId: string, locale: "ar" | "en") =>
  run((a) => startMoyasarPayment(db(), a, String(orderId), locale === "en" ? "en" : "ar"));
