"use server";

import { updateTag } from "next/cache";
import { db } from "@/server/db/client";
import { getCurrentUser, type CurrentUser } from "@/server/auth/session";
import { CATALOG_TAG } from "@/server/loaders/catalog";
import { generateBatch, redeemCode } from "@/server/services/activation-codes";
import {
  approvePayment,
  createOrder,
  manualActivate,
  rejectPayment,
  submitBankTransfer,
} from "@/server/services/orders";
import { saveProduct } from "@/server/services/products";
import { setSetting, type SettingKey } from "@/server/services/settings";
import { toActionError, type ActionResult } from "./result";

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
export const startCheckout = async (productId: string, plan: "full" | "installments") =>
  run((a) => createOrder(db(), a, { productId, plan }));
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
export const saveSettingAction = async (key: SettingKey, value: unknown) => run((a) => setSetting(db(), a, key, value));
