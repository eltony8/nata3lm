import { z } from "zod";
import type { walletTopupMethods, walletTopupStatuses } from "@/server/db/schema";

/** Student wallet: money a student adds (bank transfer, card, or the admin) and spends on subjects. */

export type WalletTopupMethod = (typeof walletTopupMethods)[number];
export type WalletTopupStatus = (typeof walletTopupStatuses)[number];

/** Halalas, a whole number above zero; the allowed range is a platform setting. */
export const topupAmountInput = z.coerce.number().int().positive();

export const bankTopupInput = z.object({
  amountHalalas: topupAmountInput,
  receiptFileId: z.string().uuid(),
});

export const manualCreditInput = z.object({
  email: z.string().trim().toLowerCase().email().max(320),
  amountHalalas: topupAmountInput,
  note: z.string().trim().min(3).max(300),
});

export const rejectTopupInput = z.string().trim().min(3).max(500);

export type WalletTopupDto = {
  id: string;
  amount: number;
  method: WalletTopupMethod;
  status: WalletTopupStatus;
  rejectReason: string | null;
  createdAt: Date;
};

export type WalletEntryDto = {
  id: string;
  kind: string;
  amount: number;
  note: string | null;
  createdAt: Date;
};

export type WalletViewDto = {
  /** What the student can spend now (all credit: top-ups, referral credit, redeemed points). */
  balance: number;
  entries: WalletEntryDto[];
  topups: WalletTopupDto[];
  minTopup: number;
  maxTopup: number;
};

export type AdminTopupDto = WalletTopupDto & { userName: string; userEmail: string; hasReceipt: boolean };
