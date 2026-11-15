import { and, asc, count, desc, eq, gte, inArray, isNotNull, isNull, lt, sql, sum } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import {
  assessments,
  attempts,
  auditLog,
  branches,
  coupons,
  courseStaff,
  courses,
  enrollments,
  installmentDues,
  ledgerEntries,
  lessonProgress,
  lessonQuestions,
  lessons,
  marketerCodes,
  orders,
  payments,
  products,
  questions,
  studentProfiles,
  submissions,
  tracks,
  units,
  universities,
  userRoles,
  users,
} from "@/server/db/schema";
import { assertCan, can, ForbiddenError, type Actor } from "@/server/permissions";
import { isCorrect, type QuestionType } from "@/lib/quiz";
import { earningsBalance } from "./ledger.service";

/**
 * Admin reports and role dashboards (FR-100–FR-105, FR-108). Read-only. Money reports need
 * `money.manage` (RULE-015); the others `reports.view` or being the course's staff.
 * Periods are [from, to) in UTC; grouping by day/month uses Asia/Riyadh dates.
 */

const TZ = "Asia/Riyadh";

const periodInput = z
  .object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    groupBy: z.enum(["day", "month"]).default("day"),
  })
  .default({ groupBy: "day" });

function range(input: unknown, now = new Date()) {
  const p = periodInput.parse(input ?? {});
  const to = p.to ?? now;
  const from = p.from ?? new Date(to.getTime() - 30 * 24 * 3600 * 1000);
  return { from, to, groupBy: p.groupBy };
}

/** The moment a payment counts as revenue: its approval (manual) or capture (gateway). */
const paidAt = sql`coalesce(${payments.reviewedAt}, ${payments.createdAt})`;
/** Raw SQL comparisons need explicit timestamps (the driver doesn't serialize Date inside sql``). */
const paidFrom = (d: Date) => sql`${paidAt} >= ${d.toISOString()}::timestamptz`;
const paidBefore = (d: Date) => sql`${paidAt} < ${d.toISOString()}::timestamptz`;

/* ───────────── Revenue (FR-100) ───────────── */

export async function revenueReport(db: Db, actor: Actor | null, input?: unknown) {
  assertCan(actor, "money.manage");
  const { from, to, groupBy } = range(input);
  const inPeriod = and(
    inArray(payments.status, ["approved", "refunded"]),
    paidFrom(from),
    paidBefore(to),
    sql`${payments.amount} > 0`,
  );
  // Inlined (validated enum), not parameters: Postgres must see the same expression in SELECT and GROUP BY.
  const unit = groupBy === "day" ? "day" : "month";
  const fmt = groupBy === "day" ? "YYYY-MM-DD" : "YYYY-MM";
  const bucket = sql<string>`to_char(date_trunc('${sql.raw(unit)}', ${paidAt} at time zone '${sql.raw(TZ)}'), '${sql.raw(fmt)}')`;

  const [totals] = await db
    .select({
      payments: count(),
      gross: sql<number>`coalesce(sum(${payments.amount}), 0)::int`,
      fees: sql<number>`coalesce(sum(${payments.feeHalalas}), 0)::int`,
      refunded: sql<number>`coalesce(sum(${payments.amount}) filter (where ${payments.status} = 'refunded'), 0)::int`,
    })
    .from(payments)
    .where(inPeriod);

  const series = await db
    .select({ period: bucket, amount: sql<number>`sum(${payments.amount})::int`, payments: count() })
    .from(payments)
    .where(inPeriod)
    .groupBy(bucket)
    .orderBy(bucket);

  const byProduct = await db
    .select({
      productId: products.id,
      titleAr: products.titleAr,
      titleEn: products.titleEn,
      amount: sql<number>`sum(${payments.amount})::int`,
      payments: count(),
    })
    .from(payments)
    .innerJoin(orders, eq(orders.id, payments.orderId))
    .innerJoin(products, eq(products.id, orders.productId))
    .where(inPeriod)
    .groupBy(products.id)
    .orderBy(desc(sql`sum(${payments.amount})`));

  const byMethod = await db
    .select({ provider: payments.provider, amount: sql<number>`sum(${payments.amount})::int`, payments: count() })
    .from(payments)
    .where(inPeriod)
    .groupBy(payments.provider);

  // Coupons and marketers are per order: orders created in the period that got at least one payment.
  const paidOrders = and(
    gte(orders.createdAt, from),
    lt(orders.createdAt, to),
    inArray(orders.status, ["partially_paid", "paid", "refunded"]),
  );
  const byCoupon = await db
    .select({
      code: coupons.code,
      orders: count(),
      discount: sql<number>`sum(${orders.couponDiscount})::int`,
      total: sql<number>`sum(${orders.total})::int`,
    })
    .from(orders)
    .innerJoin(coupons, eq(coupons.id, orders.couponId))
    .where(paidOrders)
    .groupBy(coupons.code)
    .orderBy(desc(count()));

  const byMarketer = await db
    .select({
      marketerId: users.id,
      name: users.name,
      code: marketerCodes.code,
      orders: count(),
      total: sql<number>`sum(${orders.total})::int`,
    })
    .from(orders)
    .innerJoin(marketerCodes, eq(marketerCodes.id, orders.marketerCodeId))
    .innerJoin(users, eq(users.id, marketerCodes.userId))
    .where(paidOrders)
    .groupBy(users.id, marketerCodes.code)
    .orderBy(desc(sql`sum(${orders.total})`));

  return {
    from,
    to,
    groupBy,
    totals: { ...totals, net: totals.gross - totals.fees - totals.refunded },
    series,
    byProduct,
    byMethod,
    byCoupon,
    byMarketer,
  };
}

/* ───────────── Earnings (FR-101) ───────────── */

/** Balance per teacher/marketer: earned, paid out, owed now. */
export async function earningsReport(db: Db, actor: Actor | null) {
  assertCan(actor, "money.manage");
  const rows = await db
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      earned: sql<number>`coalesce(sum(${ledgerEntries.amount}) filter (where ${ledgerEntries.kind} in ('teacher_share','marketer_commission','refund_reversal','adjustment')), 0)::int`,
      paidOut: sql<number>`coalesce(-sum(${ledgerEntries.amount}) filter (where ${ledgerEntries.kind} = 'payout'), 0)::int`,
    })
    .from(ledgerEntries)
    .innerJoin(users, eq(users.id, ledgerEntries.beneficiaryId))
    .where(
      inArray(ledgerEntries.kind, ["teacher_share", "marketer_commission", "refund_reversal", "adjustment", "payout"]),
    )
    .groupBy(users.id)
    .orderBy(asc(users.name));
  const roles = rows.length
    ? await db
        .select()
        .from(userRoles)
        .where(
          inArray(
            userRoles.userId,
            rows.map((r) => r.userId),
          ),
        )
    : [];
  return rows.map((r) => ({
    ...r,
    owed: r.earned - r.paidOut,
    roles: roles.filter((x) => x.userId === r.userId).map((x) => x.role),
  }));
}

/* ───────────── Course access helper ───────────── */

async function assertCanSeeCourse(db: Db, actor: Actor | null, courseId: string) {
  if (!actor) throw new ForbiddenError("self");
  if (can(actor, "reports.view")) return;
  const [row] = await db
    .select({ role: courseStaff.role })
    .from(courseStaff)
    .where(and(eq(courseStaff.courseId, courseId), eq(courseStaff.userId, actor.id)));
  if (!row) throw new ForbiddenError("reports.view");
}

/* ───────────── Student progress (FR-102) ───────────── */

export async function courseProgressReport(db: Db, actor: Actor | null, courseId: string, now = new Date()) {
  await assertCanSeeCourse(db, actor, courseId);
  const lessonRows = await db
    .select({ id: lessons.id, titleAr: lessons.titleAr, titleEn: lessons.titleEn })
    .from(lessons)
    .innerJoin(units, eq(units.id, lessons.unitId))
    .where(eq(units.courseId, courseId))
    .orderBy(asc(units.position), asc(lessons.position));
  const students = (
    await db
      .selectDistinct({ id: enrollments.userId })
      .from(enrollments)
      .where(and(eq(enrollments.courseId, courseId), inArray(enrollments.status, ["active", "locked"])))
  ).map((r) => r.id);

  const lessonIds = lessonRows.map((l) => l.id);
  const perLesson =
    lessonIds.length && students.length
      ? await db
          .select({
            lessonId: lessonProgress.lessonId,
            started: count(),
            completed: sql<number>`count(*) filter (where ${lessonProgress.completedAt} is not null)::int`,
          })
          .from(lessonProgress)
          .where(and(inArray(lessonProgress.lessonId, lessonIds), inArray(lessonProgress.userId, students)))
          .groupBy(lessonProgress.lessonId)
      : [];
  const doneTotal = perLesson.reduce((s, r) => s + r.completed, 0);
  const avgCompletion =
    students.length && lessonIds.length ? Math.round((doneTotal * 100) / (students.length * lessonIds.length)) : 0;

  // Assessments: attempts, average and pass rate (submitted only).
  const assessmentRows = await db
    .select({
      id: assessments.id,
      kind: assessments.kind,
      titleAr: assessments.titleAr,
      titleEn: assessments.titleEn,
      passBps: assessments.passBps,
    })
    .from(assessments)
    .where(eq(assessments.courseId, courseId));
  const ids = assessmentRows.map((a) => a.id);
  const attemptStats = ids.length
    ? await db
        .select({
          assessmentId: attempts.assessmentId,
          attempts: count(),
          students: sql<number>`count(distinct ${attempts.userId})::int`,
          avgBps: sql<number>`coalesce(round(avg(${attempts.score} * 10000.0 / nullif(${attempts.maxScore}, 0))), 0)::int`,
        })
        .from(attempts)
        .where(and(inArray(attempts.assessmentId, ids), isNotNull(attempts.submittedAt)))
        .groupBy(attempts.assessmentId)
    : [];
  const submissionStats = ids.length
    ? await db
        .select({
          assessmentId: submissions.assessmentId,
          submitted: count(),
          graded: sql<number>`count(*) filter (where ${submissions.gradedAt} is not null)::int`,
          avgScore: sql<number>`coalesce(round(avg(${submissions.score})), 0)::int`,
        })
        .from(submissions)
        .where(inArray(submissions.assessmentId, ids))
        .groupBy(submissions.assessmentId)
    : [];

  return {
    students: students.length,
    lessons: lessonRows.length,
    avgCompletion,
    perLesson: lessonRows.map((l) => {
      const r = perLesson.find((x) => x.lessonId === l.id);
      return { ...l, started: r?.started ?? 0, completed: r?.completed ?? 0 };
    }),
    assessments: assessmentRows.map((a) => ({
      ...a,
      ...(attemptStats.find((x) => x.assessmentId === a.id) ?? { attempts: 0, students: 0, avgBps: 0 }),
      submissions: submissionStats.find((x) => x.assessmentId === a.id) ?? null,
    })),
    mostMissed: await mostMissedQuestions(db, ids),
    generatedAt: now,
  };
}

/** The 10 questions answered wrong most often (share of submitted attempts that saw them). */
async function mostMissedQuestions(db: Db, assessmentIds: string[]) {
  if (!assessmentIds.length) return [];
  const qs = await db.select().from(questions).where(inArray(questions.assessmentId, assessmentIds));
  if (!qs.length) return [];
  const rows = await db
    .select({ order: attempts.questionOrder, responses: attempts.responses })
    .from(attempts)
    .where(and(inArray(attempts.assessmentId, assessmentIds), isNotNull(attempts.submittedAt)))
    .orderBy(desc(attempts.submittedAt))
    .limit(5000);
  const stats = new Map<string, { seen: number; wrong: number }>();
  const byId = new Map(qs.map((q) => [q.id, q]));
  for (const r of rows) {
    for (const qid of r.order) {
      const q = byId.get(qid);
      if (!q) continue;
      const s = stats.get(qid) ?? { seen: 0, wrong: 0 };
      s.seen++;
      if (!(qid in r.responses) || !isCorrect(q.type as QuestionType, q.answer, r.responses[qid])) s.wrong++;
      stats.set(qid, s);
    }
  }
  return [...stats.entries()]
    .filter(([, s]) => s.seen >= 1)
    .map(([id, s]) => ({
      questionId: id,
      assessmentId: byId.get(id)!.assessmentId,
      promptEn: byId.get(id)!.promptEn,
      seen: s.seen,
      wrong: s.wrong,
      wrongBps: Math.round((s.wrong * 10_000) / s.seen),
    }))
    .sort((a, b) => b.wrongBps - a.wrongBps || b.seen - a.seen)
    .slice(0, 10);
}

/* ───────────── Video (FR-103) ───────────── */

/**
 * Per lesson with a video: viewers, total watch time, average furthest point and where viewers
 * stopped (drop-off buckets of the furthest point reached). Whole platform or one course.
 */
export async function videoReport(db: Db, actor: Actor | null, courseId?: string) {
  if (courseId) await assertCanSeeCourse(db, actor, courseId);
  else assertCan(actor, "reports.view");
  const bucketExpr = (lo: number, hi: number) =>
    sql<number>`count(*) filter (where ${lessonProgress.videoBps} >= ${lo} and ${lessonProgress.videoBps} < ${hi})::int`;
  return db
    .select({
      lessonId: lessons.id,
      lessonTitleAr: lessons.titleAr,
      lessonTitleEn: lessons.titleEn,
      courseId: courses.id,
      courseTitleEn: courses.titleEn,
      courseTitleAr: courses.titleAr,
      viewers: count(),
      watchSeconds: sql<number>`sum(${lessonProgress.videoSeconds})::int`,
      avgBps: sql<number>`round(avg(${lessonProgress.videoBps}))::int`,
      dropOff: {
        q1: bucketExpr(0, 2500),
        q2: bucketExpr(2500, 5000),
        q3: bucketExpr(5000, 7500),
        q4: bucketExpr(7500, 9000),
        done: sql<number>`count(*) filter (where ${lessonProgress.videoBps} >= 9000)::int`,
      },
    })
    .from(lessonProgress)
    .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
    .innerJoin(units, eq(units.id, lessons.unitId))
    .innerJoin(courses, eq(courses.id, units.courseId))
    .where(
      and(
        isNotNull(lessons.video),
        sql`${lessonProgress.videoSeconds} > 0`,
        courseId ? eq(courses.id, courseId) : undefined,
      ),
    )
    .groupBy(lessons.id, courses.id)
    .orderBy(desc(count()))
    .limit(200);
}

/* ───────────── Students by university / branch / subject (FR-104) ───────────── */

export async function studentsReport(db: Db, actor: Actor | null, now = new Date()) {
  assertCan(actor, "reports.view");
  const byUniversity = await db
    .select({
      universityId: universities.id,
      nameAr: universities.nameAr,
      nameEn: universities.nameEn,
      students: count(),
    })
    .from(studentProfiles)
    .innerJoin(universities, eq(universities.id, studentProfiles.universityId))
    .groupBy(universities.id)
    .orderBy(desc(count()));
  const byBranch = await db
    .select({
      branchId: branches.id,
      universityId: branches.universityId,
      nameAr: branches.nameAr,
      nameEn: branches.nameEn,
      students: count(),
    })
    .from(studentProfiles)
    .innerJoin(branches, eq(branches.id, studentProfiles.branchId))
    .groupBy(branches.id)
    .orderBy(desc(count()));
  const byTrack = await db
    .select({ trackId: tracks.id, nameAr: tracks.nameAr, nameEn: tracks.nameEn, students: count() })
    .from(studentProfiles)
    .innerJoin(tracks, eq(tracks.id, studentProfiles.trackId))
    .groupBy(tracks.id)
    .orderBy(desc(count()));
  const byCourse = await db
    .select({
      courseId: courses.id,
      titleAr: courses.titleAr,
      titleEn: courses.titleEn,
      students: sql<number>`count(distinct ${enrollments.userId})::int`,
    })
    .from(enrollments)
    .innerJoin(courses, eq(courses.id, enrollments.courseId))
    .where(and(eq(enrollments.status, "active"), sql`(${enrollments.endsAt} is null or ${enrollments.endsAt} > now())`))
    .groupBy(courses.id)
    .orderBy(desc(sql`count(distinct ${enrollments.userId})`));
  const [{ total }] = await db.select({ total: count() }).from(userRoles).where(eq(userRoles.role, "student"));
  const [{ profiles }] = await db.select({ profiles: count() }).from(studentProfiles);
  return { totalStudents: total, withProfile: profiles, byUniversity, byBranch, byTrack, byCourse, generatedAt: now };
}

/* ───────────── Overview (admin home) ───────────── */

export async function adminOverview(db: Db, actor: Actor | null, now = new Date()) {
  assertCan(actor, "reports.view");
  const day = new Date(now.getTime() - 24 * 3600 * 1000);
  const [students] = await db.select({ n: count() }).from(userRoles).where(eq(userRoles.role, "student"));
  const [newUsers] = await db.select({ n: count() }).from(users).where(gte(users.createdAt, day));
  const [pendingPayments] = await db.select({ n: count() }).from(payments).where(eq(payments.status, "pending_review"));
  const [overdue] = await db.select({ n: count() }).from(installmentDues).where(eq(installmentDues.status, "overdue"));
  const [inReview] = await db.select({ n: count() }).from(courses).where(eq(courses.status, "in_review"));
  const [unanswered] = await db
    .select({ n: count() })
    .from(lessonQuestions)
    .where(and(isNull(lessonQuestions.answeredAt), isNull(lessonQuestions.hiddenAt)));
  const [ungraded] = await db.select({ n: count() }).from(submissions).where(isNull(submissions.gradedAt));
  const money = can(actor, "money.manage")
    ? (
        await db
          .select({ last30: sql<number>`coalesce(sum(${payments.amount}), 0)::int` })
          .from(payments)
          .where(and(eq(payments.status, "approved"), paidFrom(new Date(now.getTime() - 30 * 24 * 3600 * 1000))))
      )[0]
    : null;
  return {
    students: students.n,
    newUsers24h: newUsers.n,
    pendingPayments: pendingPayments.n,
    overdueInstallments: overdue.n,
    coursesInReview: inReview.n,
    unansweredQuestions: unanswered.n,
    ungradedSubmissions: ungraded.n,
    revenueLast30Days: money?.last30 ?? null,
  };
}

/* ───────────── Teacher and marketer dashboards ───────────── */

/** A teacher's or assistant's courses with students, completion inbox counts, and own earnings. */
export async function teacherDashboard(db: Db, actor: Actor | null) {
  if (!actor) throw new ForbiddenError("self");
  const mine = await db
    .select({
      id: courses.id,
      slug: courses.slug,
      titleAr: courses.titleAr,
      titleEn: courses.titleEn,
      status: courses.status,
      role: courseStaff.role,
    })
    .from(courseStaff)
    .innerJoin(courses, eq(courses.id, courseStaff.courseId))
    .where(eq(courseStaff.userId, actor.id))
    .orderBy(asc(courses.titleEn));
  const ids = mine.map((c) => c.id);
  const studentCounts = ids.length
    ? await db
        .select({ courseId: enrollments.courseId, n: sql<number>`count(distinct ${enrollments.userId})::int` })
        .from(enrollments)
        .where(and(inArray(enrollments.courseId, ids), eq(enrollments.status, "active")))
        .groupBy(enrollments.courseId)
    : [];
  const questionCounts = ids.length
    ? await db
        .select({ courseId: lessonQuestions.courseId, n: count() })
        .from(lessonQuestions)
        .where(
          and(
            inArray(lessonQuestions.courseId, ids),
            isNull(lessonQuestions.answeredAt),
            isNull(lessonQuestions.hiddenAt),
          ),
        )
        .groupBy(lessonQuestions.courseId)
    : [];
  const ungraded = ids.length
    ? await db
        .select({ courseId: assessments.courseId, n: count() })
        .from(submissions)
        .innerJoin(assessments, eq(assessments.id, submissions.assessmentId))
        .where(and(inArray(assessments.courseId, ids), isNull(submissions.gradedAt)))
        .groupBy(assessments.courseId)
    : [];
  return {
    courses: mine.map((c) => ({
      ...c,
      students: studentCounts.find((x) => x.courseId === c.id)?.n ?? 0,
      unansweredQuestions: questionCounts.find((x) => x.courseId === c.id)?.n ?? 0,
      ungradedSubmissions: ungraded.find((x) => x.courseId === c.id)?.n ?? 0,
    })),
    earnings: await earningsBalance(db, actor.id),
  };
}

/** A marketer's codes with orders, sales and commission, plus the balance owed. */
export async function marketerDashboard(db: Db, actor: Actor | null) {
  if (!actor) throw new ForbiddenError("self");
  const codes = await db
    .select({
      id: marketerCodes.id,
      code: marketerCodes.code,
      commissionBps: marketerCodes.commissionBps,
      studentDiscountBps: marketerCodes.studentDiscountBps,
      active: marketerCodes.active,
      orders: sql<number>`count(${orders.id}) filter (where ${orders.status} in ('partially_paid','paid'))::int`,
      sales: sql<number>`coalesce(sum(${orders.total}) filter (where ${orders.status} in ('partially_paid','paid')), 0)::int`,
    })
    .from(marketerCodes)
    .leftJoin(orders, eq(orders.marketerCodeId, marketerCodes.id))
    .where(eq(marketerCodes.userId, actor.id))
    .groupBy(marketerCodes.id);
  const [commission] = await db
    .select({ total: sql<number>`coalesce(${sum(ledgerEntries.amount)}, 0)::int` })
    .from(ledgerEntries)
    .where(and(eq(ledgerEntries.beneficiaryId, actor.id), eq(ledgerEntries.kind, "marketer_commission")));
  return { codes, commissionEarned: commission.total, owed: await earningsBalance(db, actor.id) };
}

/* ───────────── Audit log viewer (FR-108) ───────────── */

const auditInput = z.object({
  actorId: z.string().max(100).optional(),
  entity: z.string().max(60).optional(),
  entityId: z.string().max(200).optional(),
  action: z.string().max(80).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  before: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

/** Newest first, filtered; `action` matches a prefix (e.g. `payment.` for every payment action). */
export async function listAuditLog(db: Db, actor: Actor | null, input?: unknown) {
  assertCan(actor, "audit.view");
  const f = auditInput.parse(input ?? {});
  const rows = await db
    .select({ entry: auditLog, actorName: users.name, actorEmail: users.email })
    .from(auditLog)
    .leftJoin(users, eq(users.id, auditLog.actorId))
    .where(
      and(
        f.actorId ? eq(auditLog.actorId, f.actorId) : undefined,
        f.entity ? eq(auditLog.entity, f.entity) : undefined,
        f.entityId ? eq(auditLog.entityId, f.entityId) : undefined,
        f.action ? sql`${auditLog.action} like ${f.action.replace(/[%_\\]/g, "\\$&") + "%"}` : undefined,
        f.from ? gte(auditLog.at, f.from) : undefined,
        f.to ? lt(auditLog.at, f.to) : undefined,
        f.before ? lt(auditLog.id, f.before) : undefined,
      ),
    )
    .orderBy(desc(auditLog.id))
    .limit(f.limit + 1);
  const items = rows.slice(0, f.limit).map((r) => ({ ...r.entry, actorName: r.actorName, actorEmail: r.actorEmail }));
  return { items, nextBefore: rows.length > f.limit ? items[items.length - 1].id : null };
}

/** Distinct entities and action prefixes, for the viewer's filter dropdowns. */
export async function auditFacets(db: Db, actor: Actor | null) {
  assertCan(actor, "audit.view");
  const entities = await db.selectDistinct({ v: auditLog.entity }).from(auditLog).orderBy(auditLog.entity);
  const actions = await db.selectDistinct({ v: auditLog.action }).from(auditLog).orderBy(auditLog.action);
  return { entities: entities.map((e) => e.v), actions: actions.map((a) => a.v) };
}

/** Last `months` calendar months as "YYYY-MM", oldest first (UTC). */
export function lastMonths(now: Date, months: number) {
  const out: string[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    out.push(d.toISOString().slice(0, 7));
  }
  return out;
}

export type DashboardCharts = {
  byUniversity: { nameAr: string; nameEn: string; n: number }[];
  byMonth: { month: string; n: number }[];
};

function fillMonths(months: string[], rows: { month: string; n: number }[]) {
  return months.map((m) => ({ month: m, n: Number(rows.find((r) => r.month === m)?.n ?? 0) }));
}

/** Admin dashboard: students per university (top 6) and new student accounts per month (last 6). */
export async function platformCharts(db: Db, actor: Actor | null, now = new Date()): Promise<DashboardCharts> {
  assertCan(actor, "reports.view");
  const months = lastMonths(now, 6);
  const [byUni, byMonth] = await Promise.all([
    db.execute<{ nameAr: string; nameEn: string; n: number }>(sql`
      select u.name_ar as "nameAr", u.name_en as "nameEn", count(*)::int as n
      from student_profiles p
      join universities u on u.id = p.university_id
      join user_roles r on r.user_id = p.user_id and r.role = 'student'
      group by u.id, u.name_ar, u.name_en
      order by n desc, u.name_ar
      limit 6`),
    db.execute<{ month: string; n: number }>(sql`
      select to_char(date_trunc('month', us.created_at at time zone 'UTC'), 'YYYY-MM') as month, count(*)::int as n
      from users us
      join user_roles r on r.user_id = us.id and r.role = 'student'
      where us.created_at >= ${`${months[0]}-01T00:00:00Z`}::timestamptz
      group by 1`),
  ]);
  return {
    byUniversity: [...byUni].map((r) => ({ nameAr: r.nameAr, nameEn: r.nameEn, n: Number(r.n) })),
    byMonth: fillMonths(months, [...byMonth]),
  };
}

/** Teacher dashboard: the teacher's own subjects only (students per university, new enrollments per month). */
export async function teacherCharts(db: Db, actor: Actor | null, now = new Date()): Promise<DashboardCharts> {
  if (!actor) throw new ForbiddenError("self");
  const months = lastMonths(now, 6);
  const mine = sql`(select cs.course_id from course_staff cs where cs.user_id = ${actor.id})`;
  const [byUni, byMonth] = await Promise.all([
    db.execute<{ nameAr: string; nameEn: string; n: number }>(sql`
      select u.name_ar as "nameAr", u.name_en as "nameEn", count(distinct e.user_id)::int as n
      from enrollments e
      join student_profiles p on p.user_id = e.user_id
      join universities u on u.id = p.university_id
      where e.course_id in ${mine}
      group by u.id, u.name_ar, u.name_en
      order by n desc, u.name_ar
      limit 6`),
    db.execute<{ month: string; n: number }>(sql`
      select to_char(date_trunc('month', e.created_at at time zone 'UTC'), 'YYYY-MM') as month, count(*)::int as n
      from enrollments e
      where e.course_id in ${mine} and e.created_at >= ${`${months[0]}-01T00:00:00Z`}::timestamptz
      group by 1`),
  ]);
  return {
    byUniversity: [...byUni].map((r) => ({ nameAr: r.nameAr, nameEn: r.nameEn, n: Number(r.n) })),
    byMonth: fillMonths(months, [...byMonth]),
  };
}
