/**
 * Pure money logic shared by checkout (server, authoritative) and the checkout preview (client).
 * All amounts are integer halalas (1 SAR = 100); all rates are basis points (10000 = 100%).
 * No floats are stored; rounding is explicit and documented per function.
 */

export type Halalas = number;
export type Bps = number;

export function assertHalalas(n: number, label = "amount"): asserts n is Halalas {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error(`${label} must be a non-negative integer of halalas`);
}

/** Basis points of an amount, rounded half-up to the halala. */
export function applyBps(amount: Halalas, bps: Bps): Halalas {
  assertHalalas(amount);
  if (!Number.isInteger(bps) || bps < 0 || bps > 10_000) throw new Error("bps must be 0..10000");
  return Math.floor((amount * bps + 5_000) / 10_000);
}

export function formatSar(amount: Halalas, locale: "ar" | "en") {
  const value = amount / 100;
  return new Intl.NumberFormat(locale === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-SA", {
    style: "currency",
    currency: "SAR",
    minimumFractionDigits: amount % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/* ───────── Price breakdown ───────── */

export type Discount = { kind: "percent"; bps: Bps } | { kind: "fixed"; amount: Halalas };

export type BreakdownInput = {
  price: Halalas;
  coupon?: Discount | null;
  /** Referral discount for a first purchase (RULE-010). Applied after the coupon. */
  referralBps?: Bps | null;
  /** Marketer student discount (RULE-009). Applied after the coupon; not combined with a referral. */
  marketerBps?: Bps | null;
  /** Platform credit the student chooses to spend (capped at the remaining total). */
  creditAvailable?: Halalas;
};

export type Breakdown = {
  subtotal: Halalas;
  couponDiscount: Halalas;
  referralDiscount: Halalas;
  creditUsed: Halalas;
  total: Halalas;
};

/**
 * Order of operations: coupon → (referral or marketer discount, whichever is larger) → credit.
 * Each step is capped so the total never goes below zero.
 */
export function priceBreakdown(input: BreakdownInput): Breakdown {
  assertHalalas(input.price, "price");
  let remaining = input.price;
  let couponDiscount = 0;
  if (input.coupon) {
    couponDiscount =
      input.coupon.kind === "percent"
        ? applyBps(remaining, input.coupon.bps)
        : Math.min(input.coupon.amount, remaining);
    remaining -= couponDiscount;
  }
  const secondBps = Math.max(input.referralBps ?? 0, input.marketerBps ?? 0);
  const referralDiscount = secondBps ? Math.min(applyBps(remaining, secondBps), remaining) : 0;
  remaining -= referralDiscount;
  const creditUsed = Math.min(Math.max(0, input.creditAvailable ?? 0), remaining);
  remaining -= creditUsed;
  return { subtotal: input.price, couponDiscount, referralDiscount, creditUsed, total: remaining };
}

/* ───────── Installment schedule (RULE-005, RULE-006) ───────── */

export type ScheduleItem = { seq: number; amount: Halalas; dueAt: Date };

/**
 * Splits `total` equally over the product's fixed due dates that haven't passed yet.
 * The earliest remaining share is due **now** (at purchase); the others on their dates.
 * The rounding remainder goes on the first share. Returns null when no date remains
 * (only full payment is allowed then). A date has passed when `dueDate <= now`
 * (admins store due dates as the end of the due day, Asia/Riyadh).
 */
export function installmentSchedule(total: Halalas, dueDates: Date[], now: Date): ScheduleItem[] | null {
  assertHalalas(total, "total");
  const remaining = [...dueDates].sort((a, b) => a.getTime() - b.getTime()).filter((d) => d.getTime() > now.getTime());
  if (remaining.length === 0) return null;
  const n = remaining.length;
  const base = Math.floor(total / n);
  const remainder = total - base * n;
  return remaining.map((date, i) => ({
    seq: i + 1,
    amount: base + (i === 0 ? remainder : 0),
    dueAt: i === 0 ? now : date,
  }));
}

/* ───────── Earnings split (RULE-008, RULE-009) ───────── */

export type SplitInput = {
  /** Amount the student actually paid in this payment. */
  paid: Halalas;
  /** Gateway fee for this payment (0 for transfers and codes). */
  fee: Halalas;
  marketerCommissionBps?: Bps | null;
  teachers: { userId: string; shareBps: Bps }[];
};

export type Split = {
  marketerCommission: Halalas;
  net: Halalas;
  teacherShares: { userId: string; amount: Halalas }[];
  platform: Halalas;
};

/**
 * Marketer commission is taken on the amount paid (after discounts). Teacher shares are taken on
 * the net amount (paid − fee − marketer commission). Rounding remainders stay with the platform.
 * Invariant INV-4: shares + commission never exceed the payment.
 */
export function splitPayment(input: SplitInput): Split {
  assertHalalas(input.paid, "paid");
  assertHalalas(input.fee, "fee");
  const marketerCommission = input.marketerCommissionBps ? applyBps(input.paid, input.marketerCommissionBps) : 0;
  const net = Math.max(0, input.paid - input.fee - marketerCommission);
  const totalBps = input.teachers.reduce((s, t) => s + t.shareBps, 0);
  if (totalBps > 10_000) throw new Error("teacher shares exceed 100%");
  const teacherShares = input.teachers
    .filter((t) => t.shareBps > 0)
    .map((t) => ({ userId: t.userId, amount: Math.floor((net * t.shareBps) / 10_000) }));
  const platform = net - teacherShares.reduce((s, t) => s + t.amount, 0);
  return { marketerCommission, net, teacherShares, platform };
}
