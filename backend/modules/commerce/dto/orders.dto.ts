import { z } from "zod";
import type { paymentProviders, paymentStatuses } from "@/server/db/schema";

/** Checkout, payments and the student's orders (FR-061..FR-066, FR-074). */

export type Quote = {
  productId: string;
  plan: "full" | "installments";
  subtotal: number;
  couponDiscount: number;
  referralDiscount: number;
  creditUsed: number;
  total: number;
  schedule: { seq: number; amount: number; dueAt: Date }[];
  installmentsAvailable: boolean;
  couponId: string | null;
  referrerUserId: string | null;
  marketerCodeId: string | null;
};

export type QuoteOptions = {
  userId?: string;
  couponCode?: string | null;
  referralCode?: string | null;
  marketerCode?: string | null;
  useCredit?: boolean;
  /** Inside the checkout transaction: lock the coupon row (INV-6). */
  lock?: boolean;
};

export const checkoutInput = z.object({
  productId: z.string().uuid(),
  plan: z.enum(["full", "installments"]),
  couponCode: z.string().trim().max(30).nullish(),
  referralCode: z.string().trim().max(30).nullish(),
  marketerCode: z.string().trim().max(30).nullish(),
  useCredit: z.boolean().default(false),
});
export type CheckoutInput = z.infer<typeof checkoutInput>;

export const transferInput = z.object({ orderId: z.string().uuid(), receiptFileId: z.string().uuid() });

export const rejectReasonInput = z.string().trim().min(3).max(500);

export const manualInput = z.object({
  userId: z.string().min(1).max(100),
  productId: z.string().uuid(),
  reason: z.string().trim().min(3).max(500),
});

export type OrderPaymentDto = {
  id: string;
  amount: number;
  status: (typeof paymentStatuses)[number];
  provider: (typeof paymentProviders)[number];
  rejectReason: string | null;
  createdAt: Date;
};
