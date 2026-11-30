import { asc, desc, eq, inArray, max } from "drizzle-orm";
import type { Executor } from "@/server/common/executor";
import {
  questionBankCourses,
  questionBankItems,
  questionBanks,
} from "@/server/modules/assessments/entity/assessment.entity";
import { courses, courseStaff } from "@/server/modules/catalog/entity/catalog.entity";
import { universities } from "@/server/modules/users/entity/profile.entity";

export type QuestionBankRow = typeof questionBanks.$inferSelect;
export type QuestionBankItemRow = typeof questionBankItems.$inferSelect;

export const questionBankRepository = {
  findBankById(db: Executor, id: string) {
    return db
      .select()
      .from(questionBanks)
      .where(eq(questionBanks.id, id))
      .limit(1)
      .then((r) => r[0] ?? null);
  },

  findItemById(db: Executor, id: string) {
    return db
      .select()
      .from(questionBankItems)
      .where(eq(questionBankItems.id, id))
      .limit(1)
      .then((r) => r[0] ?? null);
  },

  listBanksByOwner(db: Executor, ownerId: string) {
    return db
      .select()
      .from(questionBanks)
      .where(eq(questionBanks.ownerId, ownerId))
      .orderBy(desc(questionBanks.updatedAt));
  },

  listAllBanks(db: Executor) {
    return db.select().from(questionBanks).orderBy(desc(questionBanks.updatedAt));
  },

  listAllLinkableCourses(db: Executor) {
    return db
      .select({
        id: courses.id,
        titleAr: courses.titleAr,
        titleEn: courses.titleEn,
        universityNameAr: universities.nameAr,
        universityNameEn: universities.nameEn,
      })
      .from(courses)
      .leftJoin(universities, eq(courses.universityId, universities.id))
      .orderBy(asc(courses.titleAr));
  },

  listStaffLinkableCourses(db: Executor, userId: string) {
    return db
      .select({
        id: courses.id,
        titleAr: courses.titleAr,
        titleEn: courses.titleEn,
        universityNameAr: universities.nameAr,
        universityNameEn: universities.nameEn,
      })
      .from(courseStaff)
      .innerJoin(courses, eq(courseStaff.courseId, courses.id))
      .leftJoin(universities, eq(courses.universityId, universities.id))
      .where(eq(courseStaff.userId, userId))
      .orderBy(asc(courses.titleAr));
  },

  listBankCourses(db: Executor, bankIds: string[]) {
    if (bankIds.length === 0) return Promise.resolve([]);
    return db
      .select({
        bankId: questionBankCourses.bankId,
        courseId: courses.id,
        titleAr: courses.titleAr,
        titleEn: courses.titleEn,
        universityNameAr: universities.nameAr,
        universityNameEn: universities.nameEn,
      })
      .from(questionBankCourses)
      .innerJoin(courses, eq(questionBankCourses.courseId, courses.id))
      .leftJoin(universities, eq(courses.universityId, universities.id))
      .where(inArray(questionBankCourses.bankId, bankIds))
      .orderBy(asc(courses.titleAr));
  },

  listItemsByBank(db: Executor, bankId: string) {
    return db
      .select()
      .from(questionBankItems)
      .where(eq(questionBankItems.bankId, bankId))
      .orderBy(asc(questionBankItems.position), asc(questionBankItems.createdAt));
  },

  listItemsByBanks(db: Executor, bankIds: string[]) {
    if (bankIds.length === 0) return Promise.resolve([]);
    return db
      .select()
      .from(questionBankItems)
      .where(inArray(questionBankItems.bankId, bankIds))
      .orderBy(asc(questionBankItems.position), asc(questionBankItems.createdAt));
  },

  findItemsByIds(db: Executor, ids: string[]) {
    if (ids.length === 0) return Promise.resolve([]);
    return db
      .select()
      .from(questionBankItems)
      .where(inArray(questionBankItems.id, ids))
      .orderBy(asc(questionBankItems.position));
  },

  insertBank(db: Executor, values: typeof questionBanks.$inferInsert) {
    return db
      .insert(questionBanks)
      .values(values)
      .returning()
      .then((r) => r[0]);
  },

  updateBank(db: Executor, id: string, values: Partial<typeof questionBanks.$inferInsert>) {
    return db
      .update(questionBanks)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(questionBanks.id, id))
      .returning()
      .then((r) => r[0]);
  },

  deleteBank(db: Executor, id: string) {
    return db.delete(questionBanks).where(eq(questionBanks.id, id));
  },

  async replaceBankCourses(db: Executor, bankId: string, courseIds: string[]) {
    await db.delete(questionBankCourses).where(eq(questionBankCourses.bankId, bankId));
    if (courseIds.length === 0) return;
    const unique = [...new Set(courseIds)];
    await db.insert(questionBankCourses).values(unique.map((courseId) => ({ bankId, courseId })));
  },

  async nextPosition(db: Executor, bankId: string): Promise<number> {
    const [row] = await db
      .select({ max: max(questionBankItems.position) })
      .from(questionBankItems)
      .where(eq(questionBankItems.bankId, bankId));
    return (row?.max ?? 0) + 1;
  },

  insertItem(db: Executor, values: typeof questionBankItems.$inferInsert) {
    return db
      .insert(questionBankItems)
      .values(values)
      .returning()
      .then((r) => r[0]);
  },

  insertItems(db: Executor, values: (typeof questionBankItems.$inferInsert)[]) {
    if (values.length === 0) return Promise.resolve([]);
    return db.insert(questionBankItems).values(values).returning();
  },

  updateItem(db: Executor, id: string, values: Partial<typeof questionBankItems.$inferInsert>) {
    return db
      .update(questionBankItems)
      .set(values)
      .where(eq(questionBankItems.id, id))
      .returning()
      .then((r) => r[0]);
  },

  deleteItem(db: Executor, id: string) {
    return db.delete(questionBankItems).where(eq(questionBankItems.id, id));
  },
};
