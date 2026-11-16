"use server";

import { db } from "@/server/db/client";
import { getCurrentUser, type CurrentUser } from "@/server/auth/session";
import {
  adminCreditWallet,
  approveTopup,
  rejectTopup,
  requestBankTopup,
  startPaymobTopup,
} from "@/server/modules/commerce/service/wallet.service";
import { proposePackage } from "@/server/modules/commerce/service/packages.service";
import { toActionError, type ActionResult } from "@/server/common/action-result";

/** Wallet actions. Amounts, limits and permissions are enforced in the service. */
async function run<T>(fn: (actor: CurrentUser) => Promise<T>): Promise<ActionResult<T>> {
  const actor = await getCurrentUser();
  if (!actor) return { ok: false, error: "unauthenticated" };
  try {
    return { ok: true, data: await fn(actor) };
  } catch (error) {
    return toActionError(error);
  }
}

/* Student */
export const topupWalletByBank = async (amountHalalas: number, receiptFileId: string) =>
  run((a) => requestBankTopup(db(), a, { amountHalalas, receiptFileId }));
export const topupWalletByCard = async (amountHalalas: number, locale: "ar" | "en") =>
  run((a) => startPaymobTopup(db(), a, amountHalalas, locale === "en" ? "en" : "ar"));

/* Admin */
export const approveTopupAction = async (topupId: string) => run((a) => approveTopup(db(), a, String(topupId)));
export const rejectTopupAction = async (topupId: string, reason: string) =>
  run((a) => rejectTopup(db(), a, String(topupId), reason));
export const adminCreditWalletAction = async (input: { email: string; amountHalalas: number; note: string }) =>
  run((a) => adminCreditWallet(db(), a, input));

/* Teacher packages */
export const proposePackageAction = async (input: unknown) => run((a) => proposePackage(db(), a, input));
