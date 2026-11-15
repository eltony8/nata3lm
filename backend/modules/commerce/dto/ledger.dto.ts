import { z } from "zod";
import type { ledgerKinds } from "@/server/db/schema";

/** Ledger (money owed) and payouts. */

export type LedgerKind = (typeof ledgerKinds)[number];

export const payoutInput = z.object({
  beneficiaryId: z.string().min(1).max(100),
  amount: z.coerce.number().int().positive(),
  method: z.string().trim().min(2).max(60),
  reference: z.string().trim().min(2).max(200),
  paidAt: z.coerce.date().optional(),
});
export type PayoutInput = z.infer<typeof payoutInput>;

export type LedgerEntryDto = {
  id: string;
  beneficiaryId: string;
  kind: LedgerKind;
  amount: number;
  orderId: string | null;
  paymentId: string | null;
  payoutId: string | null;
  note: string | null;
  createdBy: string;
  createdAt: Date;
};

export type LedgerViewDto = { entries: LedgerEntryDto[]; earnings: number; credit: number };
