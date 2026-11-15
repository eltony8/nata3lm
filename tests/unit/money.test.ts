import { describe, expect, it } from "vitest";
import { applyBps, installmentSchedule, priceBreakdown, splitPayment } from "@shared/money";

const d = (s: string) => new Date(`${s}T20:59:59Z`);

describe("applyBps", () => {
  it("rounds half up to the halala and rejects bad input", () => {
    expect(applyBps(15_000, 1000)).toBe(1500);
    expect(applyBps(999, 1000)).toBe(100); // 99.9 → 100
    expect(applyBps(995, 1000)).toBe(100); // 99.5 → 100 (half up)
    expect(applyBps(994, 1000)).toBe(99);
    expect(() => applyBps(10.5, 100)).toThrow();
    expect(() => applyBps(100, 10_001)).toThrow();
  });
});

describe("priceBreakdown", () => {
  it("applies coupon, then the larger of referral/marketer, then credit, never below zero", () => {
    expect(
      priceBreakdown({
        price: 20_000,
        coupon: { kind: "percent", bps: 1000 },
        referralBps: 1000,
        creditAvailable: 500,
      }),
    ).toEqual({ subtotal: 20_000, couponDiscount: 2000, referralDiscount: 1800, creditUsed: 500, total: 15_700 });
    expect(priceBreakdown({ price: 5000, coupon: { kind: "fixed", amount: 9000 }, creditAvailable: 100 })).toEqual({
      subtotal: 5000,
      couponDiscount: 5000,
      referralDiscount: 0,
      creditUsed: 0,
      total: 0,
    });
    expect(priceBreakdown({ price: 10_000, referralBps: 1000, marketerBps: 1500 }).referralDiscount).toBe(1500);
  });
});

describe("installmentSchedule (RULE-006)", () => {
  const dates = [d("2026-12-01"), d("2027-01-01"), d("2027-02-01")];

  it("before the first date: 3 equal shares, the first due now, remainder on the first", () => {
    const now = new Date("2026-11-15T10:00:00Z");
    const s = installmentSchedule(15_001, dates, now)!;
    expect(s.map((x) => x.amount)).toEqual([5001, 5000, 5000]);
    expect(s[0].dueAt).toEqual(now);
    expect(s[1].dueAt).toEqual(dates[1]);
    expect(s.reduce((a, x) => a + x.amount, 0)).toBe(15_001);
  });

  it("after the first date: the price splits over the 2 remaining dates", () => {
    const now = new Date("2026-12-10T10:00:00Z");
    const s = installmentSchedule(15_000, dates, now)!;
    expect(s.map((x) => [x.seq, x.amount])).toEqual([
      [1, 7500],
      [2, 7500],
    ]);
    expect(s[0].dueAt).toEqual(now);
    expect(s[1].dueAt).toEqual(dates[2]);
  });

  it("after the last date: no installments, full payment only", () => {
    expect(installmentSchedule(15_000, dates, new Date("2027-03-01"))).toBeNull();
  });

  it("unsorted dates are handled", () => {
    const s = installmentSchedule(300, [dates[2], dates[0], dates[1]], new Date("2026-11-01"))!;
    expect(s.map((x) => x.dueAt)).toEqual([new Date("2026-11-01"), dates[1], dates[2]]);
  });
});

describe("splitPayment (RULE-008, RULE-009, INV-4)", () => {
  it("commission on paid, teacher shares on net, remainder to the platform", () => {
    const s = splitPayment({
      paid: 10_000,
      fee: 300,
      marketerCommissionBps: 1000,
      teachers: [
        { userId: "t1", shareBps: 4000 },
        { userId: "t2", shareBps: 1000 },
      ],
    });
    expect(s.marketerCommission).toBe(1000);
    expect(s.net).toBe(8700);
    expect(s.teacherShares).toEqual([
      { userId: "t1", amount: 3480 },
      { userId: "t2", amount: 870 },
    ]);
    expect(s.platform).toBe(8700 - 3480 - 870);
    expect(s.marketerCommission + s.teacherShares.reduce((a, t) => a + t.amount, 0)).toBeLessThanOrEqual(10_000);
  });

  it("rejects shares above 100%", () => {
    expect(() =>
      splitPayment({
        paid: 100,
        fee: 0,
        teachers: [
          { userId: "a", shareBps: 6000 },
          { userId: "b", shareBps: 5000 },
        ],
      }),
    ).toThrow();
  });
});
