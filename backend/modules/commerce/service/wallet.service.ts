import { randomUUID } from "node:crypto";
import type { Db } from "@/server/db/client";
import type { Executor } from "@/server/common/executor";
import { auditRepository } from "@/server/common/audit.repository";
import { assertCan, can, ForbiddenError, type Actor } from "@/server/common/permissions";
import { formatSar } from "@shared/money";
import { appBaseUrl, createPaymobCheckout, paymobEnabled } from "@/server/integrations/payments/paymob";
import { signDownload } from "@/server/integrations/storage";
import {
  bankTopupInput,
  manualCreditInput,
  rejectTopupInput,
  topupAmountInput,
  type AdminTopupDto,
  type WalletEntryDto,
  type WalletTopupDto,
  type WalletViewDto,
} from "@/server/modules/commerce/dto/wallet.dto";
import { ledgerRepository } from "@/server/modules/commerce/repository/ledger.repository";
import { walletRepository as repo, type WalletTopupRow } from "@/server/modules/commerce/repository/wallet.repository";
import { usersRepository } from "@/server/modules/users/repository/users.repository";
import { notify } from "@/server/modules/notifications/service/notifications.service";
import { getSetting } from "@/server/modules/settings/service/settings.service";
import { CommerceError } from "./commerce-errors.service";
import { CREDIT_KINDS, creditBalance } from "./ledger.service";

/**
 * Student wallet (owner request 2026-11-16). The balance is the student's credit: money added here,
 * referral credit and redeemed loyalty points. Checkout spends it (`useCredit`). Adding money:
 * bank transfer (receipt, admin approves), card through Paymob (the verified webhook approves),
 * or the admin adds it by hand. Every addition is one append-only `wallet_topup` ledger entry.
 */

const toTopupDto = (t: WalletTopupRow): WalletTopupDto => ({
  id: t.id,
  amount: t.amount,
  method: t.method,
  status: t.status,
  rejectReason: t.rejectReason,
  createdAt: t.createdAt,
});

async function assertAmount(db: Executor, amount: number) {
  const { minTopup, maxTopup } = await getSetting(db as Db, "wallet");
  if (amount < minTopup || amount > maxTopup) throw new CommerceError("amount_invalid");
}

/** The student's wallet: balance, recent movements and top-up requests. */
export async function getMyWallet(db: Db, actor: Actor | null): Promise<WalletViewDto> {
  if (!actor) throw new ForbiddenError("self");
  const [balance, entries, topups, limits] = await Promise.all([
    creditBalance(db, actor.id),
    ledgerRepository.creditEntriesOf(db, actor.id, [...CREDIT_KINDS], 30),
    repo.topupsOf(db, actor.id, 20),
    getSetting(db, "wallet"),
  ]);
  return {
    balance,
    entries: entries.map((e): WalletEntryDto => ({
      id: e.id,
      kind: e.kind,
      amount: e.amount,
      note: e.note,
      createdAt: e.createdAt,
    })),
    topups: topups.map(toTopupDto),
    minTopup: limits.minTopup,
    maxTopup: limits.maxTopup,
  };
}

/** Adds the money to the wallet (one ledger entry) and tells the student. Caller holds the transaction. */
async function creditTopup(tx: Executor, topupId: string, actorId: string, providerRef?: string) {
  const t = await repo.findTopupForUpdate(tx, topupId);
  if (!t) throw new CommerceError("not_found");
  if (t.status !== "pending_review") throw new CommerceError("topup_closed");
  await repo.updateTopup(tx, t.id, {
    status: "approved",
    reviewedBy: actorId,
    reviewedAt: new Date(),
    providerRef: providerRef ?? t.providerRef,
  });
  await ledgerRepository.insertMany(tx, [
    {
      beneficiaryId: t.userId,
      kind: "wallet_topup",
      amount: t.amount,
      note: `top-up ${t.id.slice(0, 8)} (${t.method})`,
      createdBy: actorId,
    },
  ]);
  await auditRepository.insert(tx, {
    actorId,
    action: "wallet.topup_approved",
    entity: "wallet_topups",
    entityId: t.id,
    after: { userId: t.userId, amount: t.amount, method: t.method },
  });
  await notify(tx, [t.userId], {
    kind: "payment_approved",
    titleAr: `اتشحن رصيد محفظتك بـ ${formatSar(t.amount, "ar")}`,
    titleEn: `Your wallet was topped up by ${formatSar(t.amount, "en")}`,
    link: "/app/wallet",
  });
  return t;
}

/** Bank transfer: the student sends the amount and uploads the receipt; an admin reviews it. */
export async function requestBankTopup(db: Db, actor: Actor | null, input: unknown) {
  if (!actor) throw new ForbiddenError("self");
  const data = bankTopupInput.parse(input);
  await assertAmount(db, data.amountHalalas);
  return db.transaction(async (tx) => {
    const file = await repo.findFile(tx, data.receiptFileId);
    if (!file || file.ownerId !== actor.id || file.purpose !== "receipt" || !file.uploaded)
      throw new CommerceError("receipt_invalid");
    const t = await repo.insertTopup(tx, {
      userId: actor.id,
      amount: data.amountHalalas,
      method: "bank_transfer",
      receiptFileId: file.id,
    });
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: "wallet.topup_requested",
      entity: "wallet_topups",
      entityId: t.id,
      after: { amount: t.amount, method: t.method },
    });
    return { topupId: t.id };
  });
}

/** Card (Paymob): returns the hosted page; only the verified callback adds the money. */
export async function startPaymobTopup(
  db: Db,
  actor: Actor | null,
  amountHalalas: unknown,
  locale: "ar" | "en",
  createCheckout = createPaymobCheckout,
) {
  if (!actor) throw new ForbiddenError("self");
  if (!paymobEnabled()) throw new CommerceError("inactive");
  const amount = topupAmountInput.parse(amountHalalas);
  await assertAmount(db, amount);
  const user = await usersRepository.findById(db, actor.id);
  const [firstName, ...rest] = (user?.name ?? "").trim().split(/\s+/);
  const id = randomUUID();
  const { url, intentionId } = await createCheckout({
    amountHalalas: amount,
    currency: "SAR",
    reference: `topup:${id}`,
    itemName: locale === "ar" ? "شحن المحفظة" : "Wallet top-up",
    customer: { firstName: firstName ?? "", lastName: rest.join(" "), email: user?.email ?? "" },
    notificationUrl: `${appBaseUrl()}/api/webhooks/paymob`,
    redirectionUrl: `${appBaseUrl()}/${locale}/app/wallet?paid=paymob`,
  });
  await db.transaction(async (tx) => {
    const t = await repo.insertTopup(tx, { id, userId: actor.id, amount, method: "paymob" });
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: "wallet.topup_started",
      entity: "wallet_topups",
      entityId: t.id,
      after: { amount, method: "paymob", intentionId },
    });
  });
  return { url };
}

/**
 * Paymob callback for a top-up (HMAC already verified by the gateway handler): idempotent per
 * transaction id, and the amount must match the request exactly.
 */
export async function confirmPaymobTopup(
  tx: Executor,
  topupId: string,
  amountCents: number,
  currency: string,
  providerRef: string,
): Promise<"applied" | "duplicate" | "rejected" | "ignored"> {
  if (await repo.findByProviderRef(tx, providerRef)) return "duplicate";
  const t = await repo.findTopupForUpdate(tx, topupId);
  if (!t || t.method !== "paymob") return "ignored";
  if (t.status !== "pending_review") return "duplicate";
  if (currency !== "SAR" || amountCents !== t.amount) {
    await repo.updateTopup(tx, t.id, {
      status: "rejected",
      reviewedBy: "paymob",
      reviewedAt: new Date(),
      rejectReason: "amount or currency mismatch",
      providerRef,
    });
    await auditRepository.insert(tx, {
      actorId: "paymob",
      action: "wallet.topup_rejected",
      entity: "wallet_topups",
      entityId: t.id,
      after: { providerRef, amountCents, currency },
    });
    return "rejected";
  }
  await creditTopup(tx, topupId, "paymob", providerRef);
  return "applied";
}

/* ───────────── Admin ───────────── */

export async function listTopupsForAdmin(
  db: Db,
  actor: Actor | null,
  status: WalletTopupRow["status"] = "pending_review",
): Promise<AdminTopupDto[]> {
  assertCan(actor, "commerce.manage");
  const rows = await repo.forAdmin(db, status);
  return rows.map((r) => ({
    ...toTopupDto(r.topup),
    userName: r.userName,
    userEmail: r.userEmail,
    hasReceipt: Boolean(r.topup.receiptFileId),
  }));
}

export async function approveTopup(db: Db, actor: Actor | null, topupId: string) {
  assertCan(actor, "commerce.manage");
  return db.transaction(async (tx) => {
    const t = await repo.findTopupForUpdate(tx, topupId);
    if (!t) throw new CommerceError("not_found");
    // Card top-ups are confirmed by Paymob only; nobody approves them by hand.
    if (t.method === "paymob") throw new CommerceError("wrong_status");
    await creditTopup(tx, topupId, actor.id);
    return { approved: true };
  });
}

export async function rejectTopup(db: Db, actor: Actor | null, topupId: string, reason: unknown) {
  assertCan(actor, "commerce.manage");
  const text = rejectTopupInput.parse(reason);
  return db.transaction(async (tx) => {
    const t = await repo.findTopupForUpdate(tx, topupId);
    if (!t) throw new CommerceError("not_found");
    if (t.status !== "pending_review" || t.method === "paymob") throw new CommerceError("topup_closed");
    await repo.updateTopup(tx, t.id, {
      status: "rejected",
      reviewedBy: actor.id,
      reviewedAt: new Date(),
      rejectReason: text,
    });
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: "wallet.topup_rejected",
      entity: "wallet_topups",
      entityId: t.id,
      after: { reason: text },
    });
    await notify(tx, [t.userId], {
      kind: "payment_rejected",
      titleAr: "طلب شحن المحفظة اترفض",
      titleEn: "Your wallet top-up was rejected",
      bodyAr: `السبب: ${text}`,
      bodyEn: `Reason: ${text}`,
      link: "/app/wallet",
    });
    return { rejected: true };
  });
}

/** Super admin adds money to a student's wallet by hand (e.g. cash). Audited like any top-up. */
export async function adminCreditWallet(db: Db, actor: Actor | null, input: unknown) {
  assertCan(actor, "money.manage");
  const data = manualCreditInput.parse(input);
  return db.transaction(async (tx) => {
    const user = await usersRepository.findByEmail(tx, data.email);
    if (!user) throw new CommerceError("not_found");
    const t = await repo.insertTopup(tx, {
      userId: user.id,
      amount: data.amountHalalas,
      method: "manual",
      note: data.note,
    });
    await creditTopup(tx, t.id, actor.id);
    return { topupId: t.id };
  });
}

/** Signed link to a top-up's receipt: the student who sent it, or commerce admins. Audited. */
export async function getTopupReceiptUrl(db: Db, actor: Actor | null, topupId: string) {
  if (!actor) throw new ForbiddenError("self");
  const t = await repo.findTopup(db, topupId);
  if (!t?.receiptFileId) throw new CommerceError("not_found");
  if (t.userId !== actor.id && !can(actor, "commerce.manage")) throw new ForbiddenError("commerce.manage");
  const file = await repo.findFile(db, t.receiptFileId);
  if (!file) throw new CommerceError("not_found");
  await auditRepository.insert(db, {
    actorId: actor.id,
    action: "wallet.receipt_view",
    entity: "wallet_topups",
    entityId: topupId,
  });
  return signDownload(file.bucketKey, { filename: file.originalName, inline: true });
}
