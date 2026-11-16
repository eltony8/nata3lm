import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { inArray, like } from "drizzle-orm";
import { createDb } from "@/server/db/client";
import {
  auditLog,
  courseStaff,
  courses,
  ledgerEntries,
  notifications,
  productItems,
  products,
  userRoles,
  users,
  walletTopups,
} from "@/server/db/schema";
import { ForbiddenError, type Actor } from "@/server/common/permissions";
import { creditBalance } from "@/server/modules/commerce/service/ledger.service";
import {
  adminCreditWallet,
  approveTopup,
  confirmPaymobTopup,
  getMyWallet,
  rejectTopup,
} from "@/server/modules/commerce/service/wallet.service";
import { listMyPackages, proposePackage } from "@/server/modules/commerce/service/packages.service";
import { CommerceError } from "@/server/modules/commerce/service/commerce-errors.service";

const db = createDb(process.env.DATABASE_URL!);
const P = "itw-";
const mk = (id: string, roles: Actor["roles"]) => ({ id: `${P}${id}`, roles, email: `${P}${id}@nata3lm.test` });
const admin = mk("admin", ["super_admin"]);
const student = mk("student", ["student"]);
const teacher = mk("teacher", ["teacher"]);
const IDS = [admin, student, teacher].map((u) => u.id);
const courseIds = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];

async function cleanup() {
  const bundles = await db
    .select({ id: products.id })
    .from(products)
    .where(like(products.titleEn, `${P}%`));
  if (bundles.length)
    await db.delete(productItems).where(
      inArray(
        productItems.productId,
        bundles.map((b) => b.id),
      ),
    );
  await db.delete(products).where(like(products.titleEn, `${P}%`));
  await db.delete(courseStaff).where(inArray(courseStaff.userId, IDS));
  await db.delete(courses).where(like(courses.slug, `${P}%`));
  await db.delete(walletTopups).where(inArray(walletTopups.userId, IDS));
  await db.delete(ledgerEntries).where(inArray(ledgerEntries.beneficiaryId, IDS));
  await db.delete(auditLog).where(like(auditLog.actorId, `${P}%`));
  await db.delete(auditLog).where(like(auditLog.actorId, "paymob"));
  await db.delete(notifications).where(inArray(notifications.userId, IDS));
  await db.delete(users).where(inArray(users.id, IDS));
}

beforeAll(async () => {
  await cleanup();
  for (const u of [admin, student, teacher]) {
    await db.insert(users).values({ id: u.id, name: `${u.id} Name`, email: u.email, emailVerified: true });
    await db.insert(userRoles).values(u.roles.map((role) => ({ userId: u.id, role })));
  }
  await db.insert(courses).values(
    courseIds.map((id, i) => ({
      id,
      slug: `${P}c${i}`,
      titleAr: `مادة ${i}`,
      titleEn: `${P}course ${i}`,
      kind: "university_subject" as const,
      createdBy: teacher.id,
    })),
  );
  // The teacher teaches the first two only.
  await db
    .insert(courseStaff)
    .values(courseIds.slice(0, 2).map((courseId) => ({ courseId, userId: teacher.id, role: "teacher" as const })));
});

afterAll(async () => {
  await cleanup();
  await db.$client.end();
});

async function pendingTopup(method: "bank_transfer" | "paymob", amount: number) {
  const [row] = await db.insert(walletTopups).values({ userId: student.id, amount, method }).returning();
  return row;
}

describe("wallet top-ups", () => {
  it("admin approval adds the money once and tells the student", async () => {
    const t = await pendingTopup("bank_transfer", 20_000);
    await approveTopup(db, admin, t.id);
    expect(await creditBalance(db, student.id)).toBe(20_000);
    await expect(approveTopup(db, admin, t.id)).rejects.toBeInstanceOf(CommerceError);
    expect(await creditBalance(db, student.id)).toBe(20_000);
    const wallet = await getMyWallet(db, student);
    expect(wallet.balance).toBe(20_000);
    expect(wallet.entries[0]).toMatchObject({ kind: "wallet_topup", amount: 20_000 });
  });

  it("a student cannot approve, and card top-ups are never approved by hand", async () => {
    const t = await pendingTopup("bank_transfer", 5_000);
    await expect(approveTopup(db, student, t.id)).rejects.toBeInstanceOf(ForbiddenError);
    const card = await pendingTopup("paymob", 5_000);
    await expect(approveTopup(db, admin, card.id)).rejects.toBeInstanceOf(CommerceError);
  });

  it("rejecting keeps the balance and records the reason", async () => {
    const before = await creditBalance(db, student.id);
    const t = await pendingTopup("bank_transfer", 7_000);
    await rejectTopup(db, admin, t.id, "receipt unreadable");
    expect(await creditBalance(db, student.id)).toBe(before);
    const wallet = await getMyWallet(db, student);
    expect(wallet.topups.find((x) => x.id === t.id)).toMatchObject({
      status: "rejected",
      rejectReason: "receipt unreadable",
    });
  });

  it("Paymob confirmation is exact and idempotent", async () => {
    const before = await creditBalance(db, student.id);
    const t = await pendingTopup("paymob", 10_000);
    expect(await db.transaction((tx) => confirmPaymobTopup(tx, t.id, 10_000, "SAR", "paymob:9001"))).toBe("applied");
    expect(await creditBalance(db, student.id)).toBe(before + 10_000);
    // The same transaction id again, and the same top-up with another id, add nothing.
    expect(await db.transaction((tx) => confirmPaymobTopup(tx, t.id, 10_000, "SAR", "paymob:9001"))).toBe("duplicate");
    expect(await db.transaction((tx) => confirmPaymobTopup(tx, t.id, 10_000, "SAR", "paymob:9002"))).toBe("duplicate");
    expect(await creditBalance(db, student.id)).toBe(before + 10_000);
  });

  it("Paymob with a different amount is rejected and adds nothing", async () => {
    const before = await creditBalance(db, student.id);
    const t = await pendingTopup("paymob", 10_000);
    expect(await db.transaction((tx) => confirmPaymobTopup(tx, t.id, 1_000, "SAR", "paymob:9003"))).toBe("rejected");
    expect(await creditBalance(db, student.id)).toBe(before);
  });

  it("only the super admin adds money by hand", async () => {
    const before = await creditBalance(db, student.id);
    await adminCreditWallet(db, admin, { email: student.email, amountHalalas: 3_000, note: "cash at the office" });
    expect(await creditBalance(db, student.id)).toBe(before + 3_000);
    await expect(
      adminCreditWallet(db, student, { email: student.email, amountHalalas: 3_000, note: "self credit" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("teacher packages", () => {
  it("a teacher proposes an inactive package of their own subjects", async () => {
    const { id } = await proposePackage(db, teacher, {
      titleAr: "باكدج",
      titleEn: `${P}pack`,
      priceHalalas: 25_000,
      courseIds: courseIds.slice(0, 2),
    });
    const mine = await listMyPackages(db, teacher);
    expect(mine.find((p) => p.id === id)).toMatchObject({ active: false, priceHalalas: 25_000 });
  });

  it("a teacher cannot bundle a subject they do not teach", async () => {
    await expect(
      proposePackage(db, teacher, {
        titleAr: "باكدج",
        titleEn: `${P}bad`,
        priceHalalas: 25_000,
        courseIds: [courseIds[0], courseIds[2]],
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("a student cannot propose a package", async () => {
    await expect(
      proposePackage(db, student, {
        titleAr: "باكدج",
        titleEn: `${P}s`,
        priceHalalas: 100,
        courseIds: courseIds.slice(0, 2),
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
