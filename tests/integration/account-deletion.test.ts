import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray, like } from "drizzle-orm";
import { createDb } from "@/server/db/client";
import {
  accounts,
  auditLog,
  enrollments,
  ledgerEntries,
  notifications,
  orders,
  products,
  sessions,
  tracks,
  courses,
  userRoles,
  users,
} from "@/server/db/schema";
import { ForbiddenError, type Actor } from "@/server/common/permissions";
import { createCourse } from "@/server/modules/catalog/service/courses.service";
import { DELETED_NAME, deleteAccount, deletedEmail } from "@/server/modules/users/service/account-deletion.service";
import { notify } from "@/server/modules/notifications/service/notifications.service";

const db = createDb(process.env.DATABASE_URL!);
const P = "itd-";
const mk = (id: string, roles: Actor["roles"]): Actor => ({ id: `${P}${id}`, roles });
const owner = mk("owner", ["super_admin"]);
const teacher = mk("teacher", ["teacher"]);
const marketer = mk("marketer", ["marketer"]);
const student = mk("student", ["student"]);
const other = mk("other", ["student"]);
const email = (a: Actor) => `${a.id}@nata3lm.test`;
let orderId = "";

async function cleanup() {
  const ids = [owner, teacher, marketer, student, other].map((u) => u.id);
  await db.delete(orders).where(inArray(orders.userId, ids));
  await db.delete(enrollments).where(inArray(enrollments.userId, ids));
  await db.delete(ledgerEntries).where(inArray(ledgerEntries.beneficiaryId, ids));
  await db.delete(products).where(like(products.titleEn, `${P}%`));
  await db.delete(courses).where(like(courses.slug, `${P}%`));
  await db.delete(auditLog).where(like(auditLog.actorId, `${P}%`));
  await db.delete(users).where(inArray(users.id, ids));
}

beforeAll(async () => {
  await cleanup();
  for (const u of [owner, teacher, marketer, student, other]) {
    await db.insert(users).values({ id: u.id, name: `Name ${u.id}`, email: email(u), emailVerified: true });
    await db.insert(userRoles).values(u.roles.map((role) => ({ userId: u.id, role })));
  }
  await db
    .insert(sessions)
    .values({ id: `${P}s1`, userId: student.id, token: `${P}tok`, expiresAt: new Date(Date.now() + 3600_000) });
  await db
    .insert(accounts)
    .values({ id: `${P}a1`, userId: student.id, accountId: student.id, providerId: "credential", password: "hash" });
  const [product] = await db
    .insert(products)
    .values({ type: "lifetime", titleAr: "منتج", titleEn: `${P}product`, priceHalalas: 5000 })
    .returning();
  [{ id: orderId }] = await db
    .insert(orders)
    .values({ userId: student.id, productId: product.id, plan: "full", subtotal: 5000, total: 5000, status: "paid" })
    .returning({ id: orders.id });
  const [qudurat] = await db.select().from(tracks).where(eq(tracks.slug, "qudurat"));
  const course = await createCourse(db, teacher, {
    slug: `${P}course`,
    kind: "track_course",
    trackId: qudurat.id,
    titleAr: "كورس",
    titleEn: "Course",
  });
  await db.insert(enrollments).values({ userId: student.id, courseId: course.id, source: "order", orderId });
  await notify(db, [student.id], { kind: "broadcast", titleAr: "أهلا", titleEn: "Hi" });
  await db
    .insert(ledgerEntries)
    .values({ beneficiaryId: marketer.id, kind: "marketer_commission", amount: 500, createdBy: owner.id });
});

afterAll(async () => {
  await cleanup();
  await db.$client.end();
});

describe("account deletion (FR-011, RULE-019)", () => {
  it("only the owner of the account or a super admin; the email must match", async () => {
    await expect(deleteAccount(db, null, { userId: student.id, confirmEmail: email(student) })).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await expect(deleteAccount(db, other, { userId: student.id, confirmEmail: email(student) })).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await expect(deleteAccount(db, student, { userId: student.id, confirmEmail: "wrong@x.com" })).rejects.toMatchObject(
      {
        code: "confirm_mismatch",
      },
    );
  });

  it("staff can't delete themselves; nobody is deleted while owed money", async () => {
    await expect(
      deleteAccount(db, teacher, { userId: teacher.id, confirmEmail: email(teacher) }),
    ).rejects.toMatchObject({ code: "staff_account" });
    await expect(
      deleteAccount(db, owner, { userId: marketer.id, confirmEmail: email(marketer) }),
    ).rejects.toMatchObject({
      code: "balance_owed",
    });
  });

  it("erases personal data, keeps the order, revokes access, signs out everywhere", async () => {
    await deleteAccount(db, student, { userId: student.id, confirmEmail: email(student).toUpperCase() });
    const [u] = await db.select().from(users).where(eq(users.id, student.id));
    expect(u).toMatchObject({ name: DELETED_NAME, email: deletedEmail(student.id), status: "suspended", image: null });
    expect(await db.select().from(sessions).where(eq(sessions.userId, student.id))).toEqual([]);
    expect(await db.select().from(accounts).where(eq(accounts.userId, student.id))).toEqual([]);
    expect(await db.select().from(userRoles).where(eq(userRoles.userId, student.id))).toEqual([]);
    expect(await db.select().from(notifications).where(eq(notifications.userId, student.id))).toEqual([]);
    expect((await db.select().from(orders).where(eq(orders.id, orderId))).length).toBe(1);
    const [e] = await db.select().from(enrollments).where(eq(enrollments.userId, student.id));
    expect(e.status).toBe("revoked");
    const [audit] = await db.select().from(auditLog).where(eq(auditLog.entityId, student.id));
    expect(JSON.stringify(audit)).not.toContain("nata3lm.test");
    // Can't be deleted twice.
    await expect(
      deleteAccount(db, owner, { userId: student.id, confirmEmail: deletedEmail(student.id) }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
