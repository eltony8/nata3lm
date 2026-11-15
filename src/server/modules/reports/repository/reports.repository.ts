import { and, asc, count, desc, eq, gte, inArray, isNotNull, isNull, lt, sql, sum } from "drizzle-orm";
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
import type { Executor } from "@/server/common/executor";

/**
 * Read-only queries for admin reports and role dashboards (FR-100–FR-105, FR-108).
 * Grouping by day/month uses Asia/Riyadh dates.
 */

const TZ = "Asia/Riyadh";

/** The moment a payment counts as revenue: its approval (manual) or capture (gateway). */
const paidAt = sql`coalesce(${payments.reviewedAt}, ${payments.createdAt})`;
/** Raw SQL comparisons need explicit timestamps (the driver doesn't serialize Date inside sql``). */
const paidFrom = (d: Date) => sql`${paidAt} >= ${d.toISOString()}::timestamptz`;
const paidBefore = (d: Date) => sql`${paidAt} < ${d.toISOString()}::timestamptz`;
const count0 = <T>(q: Promise<{ n: number }[]>) => q.then((r) => r[0]?.n ?? 0) as Promise<T>;

export type AuditFilter = {
  actorId?: string;
  entity?: string;
  entityId?: string;
  action?: string;
  from?: Date;
  to?: Date;
  before?: number;
  limit: number;
};

export const reportsRepository = {
  /* ───── Revenue (FR-100) ───── */

  async revenue(db: Executor, from: Date, to: Date, groupBy: "day" | "month") {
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
    // Coupons and marketers are per order: orders created in the period that got at least one payment.
    const paidOrders = and(
      gte(orders.createdAt, from),
      lt(orders.createdAt, to),
      inArray(orders.status, ["partially_paid", "paid", "refunded"]),
    );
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
    return { totals, series, byProduct, byMethod, byCoupon, byMarketer };
  },

  /* ───── Earnings (FR-101) ───── */

  earnings(db: Executor) {
    return db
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
        inArray(ledgerEntries.kind, [
          "teacher_share",
          "marketer_commission",
          "refund_reversal",
          "adjustment",
          "payout",
        ]),
      )
      .groupBy(users.id)
      .orderBy(asc(users.name));
  },

  rolesOf(db: Executor, userIds: string[]) {
    if (!userIds.length) return Promise.resolve([]);
    return db
      .select({ userId: userRoles.userId, role: userRoles.role })
      .from(userRoles)
      .where(inArray(userRoles.userId, userIds));
  },

  async isCourseStaff(db: Executor, courseId: string, userId: string) {
    const [row] = await db
      .select({ role: courseStaff.role })
      .from(courseStaff)
      .where(and(eq(courseStaff.courseId, courseId), eq(courseStaff.userId, userId)));
    return Boolean(row);
  },

  /* ───── Student progress (FR-102) ───── */

  courseLessons(db: Executor, courseId: string) {
    return db
      .select({ id: lessons.id, titleAr: lessons.titleAr, titleEn: lessons.titleEn })
      .from(lessons)
      .innerJoin(units, eq(units.id, lessons.unitId))
      .where(eq(units.courseId, courseId))
      .orderBy(asc(units.position), asc(lessons.position));
  },

  async courseStudentIds(db: Executor, courseId: string) {
    const rows = await db
      .selectDistinct({ id: enrollments.userId })
      .from(enrollments)
      .where(and(eq(enrollments.courseId, courseId), inArray(enrollments.status, ["active", "locked"])));
    return rows.map((r) => r.id);
  },

  progressPerLesson(db: Executor, lessonIds: string[], studentIds: string[]) {
    if (!lessonIds.length || !studentIds.length) return Promise.resolve([]);
    return db
      .select({
        lessonId: lessonProgress.lessonId,
        started: count(),
        completed: sql<number>`count(*) filter (where ${lessonProgress.completedAt} is not null)::int`,
      })
      .from(lessonProgress)
      .where(and(inArray(lessonProgress.lessonId, lessonIds), inArray(lessonProgress.userId, studentIds)))
      .groupBy(lessonProgress.lessonId);
  },

  courseAssessments(db: Executor, courseId: string) {
    return db
      .select({
        id: assessments.id,
        kind: assessments.kind,
        titleAr: assessments.titleAr,
        titleEn: assessments.titleEn,
        passBps: assessments.passBps,
      })
      .from(assessments)
      .where(eq(assessments.courseId, courseId));
  },

  attemptStats(db: Executor, assessmentIds: string[]) {
    if (!assessmentIds.length) return Promise.resolve([]);
    return db
      .select({
        assessmentId: attempts.assessmentId,
        attempts: count(),
        students: sql<number>`count(distinct ${attempts.userId})::int`,
        avgBps: sql<number>`coalesce(round(avg(${attempts.score} * 10000.0 / nullif(${attempts.maxScore}, 0))), 0)::int`,
      })
      .from(attempts)
      .where(and(inArray(attempts.assessmentId, assessmentIds), isNotNull(attempts.submittedAt)))
      .groupBy(attempts.assessmentId);
  },

  submissionStats(db: Executor, assessmentIds: string[]) {
    if (!assessmentIds.length) return Promise.resolve([]);
    return db
      .select({
        assessmentId: submissions.assessmentId,
        submitted: count(),
        graded: sql<number>`count(*) filter (where ${submissions.gradedAt} is not null)::int`,
        avgScore: sql<number>`coalesce(round(avg(${submissions.score})), 0)::int`,
      })
      .from(submissions)
      .where(inArray(submissions.assessmentId, assessmentIds))
      .groupBy(submissions.assessmentId);
  },

  questionsOf(db: Executor, assessmentIds: string[]) {
    return db.select().from(questions).where(inArray(questions.assessmentId, assessmentIds));
  },

  /** Question order and responses of the latest 5000 submitted attempts. */
  submittedResponses(db: Executor, assessmentIds: string[]) {
    return db
      .select({ order: attempts.questionOrder, responses: attempts.responses })
      .from(attempts)
      .where(and(inArray(attempts.assessmentId, assessmentIds), isNotNull(attempts.submittedAt)))
      .orderBy(desc(attempts.submittedAt))
      .limit(5000);
  },

  /* ───── Video (FR-103) ───── */

  video(db: Executor, courseId?: string) {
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
  },

  /* ───── Students (FR-104) ───── */

  async students(db: Executor) {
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
      .where(
        and(eq(enrollments.status, "active"), sql`(${enrollments.endsAt} is null or ${enrollments.endsAt} > now())`),
      )
      .groupBy(courses.id)
      .orderBy(desc(sql`count(distinct ${enrollments.userId})`));
    const [{ total }] = await db.select({ total: count() }).from(userRoles).where(eq(userRoles.role, "student"));
    const [{ profiles }] = await db.select({ profiles: count() }).from(studentProfiles);
    return { totalStudents: total, withProfile: profiles, byUniversity, byBranch, byTrack, byCourse };
  },

  /* ───── Admin overview ───── */

  async overviewCounts(db: Executor, since24h: Date) {
    const n = { n: count() };
    const [students, newUsers, pendingPayments, overdue, inReview, unanswered, ungraded] = await Promise.all([
      count0<number>(db.select(n).from(userRoles).where(eq(userRoles.role, "student"))),
      count0<number>(db.select(n).from(users).where(gte(users.createdAt, since24h))),
      count0<number>(db.select(n).from(payments).where(eq(payments.status, "pending_review"))),
      count0<number>(db.select(n).from(installmentDues).where(eq(installmentDues.status, "overdue"))),
      count0<number>(db.select(n).from(courses).where(eq(courses.status, "in_review"))),
      count0<number>(
        db
          .select(n)
          .from(lessonQuestions)
          .where(and(isNull(lessonQuestions.answeredAt), isNull(lessonQuestions.hiddenAt))),
      ),
      count0<number>(db.select(n).from(submissions).where(isNull(submissions.gradedAt))),
    ]);
    return { students, newUsers, pendingPayments, overdue, inReview, unanswered, ungraded };
  },

  async approvedRevenueSince(db: Executor, since: Date) {
    const [row] = await db
      .select({ total: sql<number>`coalesce(sum(${payments.amount}), 0)::int` })
      .from(payments)
      .where(and(eq(payments.status, "approved"), paidFrom(since)));
    return row?.total ?? 0;
  },

  /* ───── Teacher and marketer dashboards ───── */

  coursesOfStaff(db: Executor, userId: string) {
    return db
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
      .where(eq(courseStaff.userId, userId))
      .orderBy(asc(courses.titleEn));
  },

  async courseInboxCounts(db: Executor, courseIds: string[]) {
    if (!courseIds.length) return { students: [], questions: [], ungraded: [] };
    const [students, questionsRows, ungraded] = await Promise.all([
      db
        .select({ courseId: enrollments.courseId, n: sql<number>`count(distinct ${enrollments.userId})::int` })
        .from(enrollments)
        .where(and(inArray(enrollments.courseId, courseIds), eq(enrollments.status, "active")))
        .groupBy(enrollments.courseId),
      db
        .select({ courseId: lessonQuestions.courseId, n: count() })
        .from(lessonQuestions)
        .where(
          and(
            inArray(lessonQuestions.courseId, courseIds),
            isNull(lessonQuestions.answeredAt),
            isNull(lessonQuestions.hiddenAt),
          ),
        )
        .groupBy(lessonQuestions.courseId),
      db
        .select({ courseId: assessments.courseId, n: count() })
        .from(submissions)
        .innerJoin(assessments, eq(assessments.id, submissions.assessmentId))
        .where(and(inArray(assessments.courseId, courseIds), isNull(submissions.gradedAt)))
        .groupBy(assessments.courseId),
    ]);
    return { students, questions: questionsRows, ungraded };
  },

  marketerCodesWithSales(db: Executor, userId: string) {
    return db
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
      .where(eq(marketerCodes.userId, userId))
      .groupBy(marketerCodes.id);
  },

  async commissionEarned(db: Executor, userId: string) {
    const [row] = await db
      .select({ total: sql<number>`coalesce(${sum(ledgerEntries.amount)}, 0)::int` })
      .from(ledgerEntries)
      .where(and(eq(ledgerEntries.beneficiaryId, userId), eq(ledgerEntries.kind, "marketer_commission")));
    return row?.total ?? 0;
  },

  /* ───── Audit log (FR-108) ───── */

  /** Newest first; `action` matches a prefix. Returns one extra row to detect a next page. */
  auditPage(db: Executor, f: AuditFilter) {
    return db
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
  },

  async auditFacets(db: Executor) {
    const [entities, actions] = await Promise.all([
      db.selectDistinct({ v: auditLog.entity }).from(auditLog).orderBy(auditLog.entity),
      db.selectDistinct({ v: auditLog.action }).from(auditLog).orderBy(auditLog.action),
    ]);
    return { entities: entities.map((e) => e.v), actions: actions.map((a) => a.v) };
  },

  /* ───── Dashboard charts ───── */

  async platformChartRows(db: Executor, since: string) {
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
        where us.created_at >= ${since}::timestamptz
        group by 1`),
    ]);
    return { byUni: [...byUni], byMonth: [...byMonth] };
  },

  async teacherChartRows(db: Executor, userId: string, since: string) {
    const mine = sql`(select cs.course_id from course_staff cs where cs.user_id = ${userId})`;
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
        where e.course_id in ${mine} and e.created_at >= ${since}::timestamptz
        group by 1`),
    ]);
    return { byUni: [...byUni], byMonth: [...byMonth] };
  },
};
