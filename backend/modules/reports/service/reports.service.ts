import type { Db } from "@/server/db/client";
import { assertCan, can, ForbiddenError, type Actor } from "@/server/common/permissions";
import { auditInput, periodInput, type DashboardCharts } from "@/server/modules/reports/dto/reports.dto";
import { reportsMapper } from "@/server/modules/reports/mapper/reports.mapper";
import { reportsRepository as repo } from "@/server/modules/reports/repository/reports.repository";
import { earningsBalance } from "@/server/modules/commerce/service/ledger.service";

/**
 * Admin reports and role dashboards (FR-100–FR-105, FR-108). Read-only. Money reports need
 * `money.manage` (RULE-015); the others `reports.view` or being the course's staff.
 * Periods are [from, to) in UTC; grouping by day/month uses Asia/Riyadh dates.
 */

export type { DashboardCharts } from "@/server/modules/reports/dto/reports.dto";
export const lastMonths = reportsMapper.lastMonths;

function range(input: unknown, now = new Date()) {
  const p = periodInput.parse(input ?? {});
  const to = p.to ?? now;
  const from = p.from ?? new Date(to.getTime() - 30 * 24 * 3600 * 1000);
  return { from, to, groupBy: p.groupBy };
}

/* ───────────── Revenue (FR-100) ───────────── */

export async function revenueReport(db: Db, actor: Actor | null, input?: unknown) {
  assertCan(actor, "money.manage");
  const { from, to, groupBy } = range(input);
  const r = await repo.revenue(db, from, to, groupBy);
  return {
    from,
    to,
    groupBy,
    totals: { ...r.totals, net: r.totals.gross - r.totals.fees - r.totals.refunded },
    series: r.series,
    byProduct: r.byProduct,
    byMethod: r.byMethod,
    byCoupon: r.byCoupon,
    byMarketer: r.byMarketer,
  };
}

/* ───────────── Earnings (FR-101) ───────────── */

/** Balance per teacher/marketer: earned, paid out, owed now. */
export async function earningsReport(db: Db, actor: Actor | null) {
  assertCan(actor, "money.manage");
  const rows = await repo.earnings(db);
  const roles = await repo.rolesOf(
    db,
    rows.map((r) => r.userId),
  );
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
  if (!(await repo.isCourseStaff(db, courseId, actor.id))) throw new ForbiddenError("reports.view");
}

/* ───────────── Student progress (FR-102) ───────────── */

export async function courseProgressReport(db: Db, actor: Actor | null, courseId: string, now = new Date()) {
  await assertCanSeeCourse(db, actor, courseId);
  const [lessonRows, students, assessmentRows] = await Promise.all([
    repo.courseLessons(db, courseId),
    repo.courseStudentIds(db, courseId),
    repo.courseAssessments(db, courseId),
  ]);
  const lessonIds = lessonRows.map((l) => l.id);
  const ids = assessmentRows.map((a) => a.id);
  const [perLesson, attemptStats, submissionStats] = await Promise.all([
    repo.progressPerLesson(db, lessonIds, students),
    repo.attemptStats(db, ids),
    repo.submissionStats(db, ids),
  ]);
  const doneTotal = perLesson.reduce((s, r) => s + r.completed, 0);
  const avgCompletion =
    students.length && lessonIds.length ? Math.round((doneTotal * 100) / (students.length * lessonIds.length)) : 0;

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

async function mostMissedQuestions(db: Db, assessmentIds: string[]) {
  if (!assessmentIds.length) return [];
  const qs = await repo.questionsOf(db, assessmentIds);
  if (!qs.length) return [];
  return reportsMapper.toMostMissed(qs, await repo.submittedResponses(db, assessmentIds));
}

/* ───────────── Video (FR-103) ───────────── */

/**
 * Per lesson with a video: viewers, total watch time, average furthest point and where viewers
 * stopped (drop-off buckets of the furthest point reached). Whole platform or one course.
 */
export async function videoReport(db: Db, actor: Actor | null, courseId?: string) {
  if (courseId) await assertCanSeeCourse(db, actor, courseId);
  else assertCan(actor, "reports.view");
  return repo.video(db, courseId);
}

/* ───────────── Students by university / branch / subject (FR-104) ───────────── */

export async function studentsReport(db: Db, actor: Actor | null, now = new Date()) {
  assertCan(actor, "reports.view");
  return { ...(await repo.students(db)), generatedAt: now };
}

/* ───────────── Overview (admin home) ───────────── */

export async function adminOverview(db: Db, actor: Actor | null, now = new Date()) {
  assertCan(actor, "reports.view");
  const c = await repo.overviewCounts(db, new Date(now.getTime() - 24 * 3600 * 1000));
  const revenue = can(actor, "money.manage")
    ? await repo.approvedRevenueSince(db, new Date(now.getTime() - 30 * 24 * 3600 * 1000))
    : null;
  return {
    students: c.students,
    newUsers24h: c.newUsers,
    pendingPayments: c.pendingPayments,
    overdueInstallments: c.overdue,
    coursesInReview: c.inReview,
    unansweredQuestions: c.unanswered,
    ungradedSubmissions: c.ungraded,
    revenueLast30Days: revenue,
  };
}

/* ───────────── Teacher and marketer dashboards ───────────── */

/** A teacher's or assistant's courses with students, completion inbox counts, and own earnings. */
export async function teacherDashboard(db: Db, actor: Actor | null) {
  if (!actor) throw new ForbiddenError("self");
  const mine = await repo.coursesOfStaff(db, actor.id);
  const counts = await repo.courseInboxCounts(
    db,
    mine.map((c) => c.id),
  );
  const n = (rows: { courseId: string; n: number }[], id: string) => rows.find((x) => x.courseId === id)?.n ?? 0;
  return {
    courses: mine.map((c) => ({
      ...c,
      students: n(counts.students, c.id),
      unansweredQuestions: n(counts.questions, c.id),
      ungradedSubmissions: n(counts.ungraded, c.id),
    })),
    earnings: await earningsBalance(db, actor.id),
  };
}

/** A marketer's codes with orders, sales and commission, plus the balance owed. */
export async function marketerDashboard(db: Db, actor: Actor | null) {
  if (!actor) throw new ForbiddenError("self");
  const [codes, commissionEarned, owed] = await Promise.all([
    repo.marketerCodesWithSales(db, actor.id),
    repo.commissionEarned(db, actor.id),
    earningsBalance(db, actor.id),
  ]);
  return { codes, commissionEarned, owed };
}

/* ───────────── Audit log viewer (FR-108) ───────────── */

/** Newest first, filtered; `action` matches a prefix (e.g. `payment.` for every payment action). */
export async function listAuditLog(db: Db, actor: Actor | null, input?: unknown) {
  assertCan(actor, "audit.view");
  const f = auditInput.parse(input ?? {});
  const rows = await repo.auditPage(db, f);
  const items = rows.slice(0, f.limit).map((r) => ({ ...r.entry, actorName: r.actorName, actorEmail: r.actorEmail }));
  return { items, nextBefore: rows.length > f.limit ? items[items.length - 1].id : null };
}

/** Distinct entities and action prefixes, for the viewer's filter dropdowns. */
export async function auditFacets(db: Db, actor: Actor | null) {
  assertCan(actor, "audit.view");
  return repo.auditFacets(db);
}

/* ───────────── Dashboard charts ───────────── */

/** Admin dashboard: students per university (top 6) and new student accounts per month (last 6). */
export async function platformCharts(db: Db, actor: Actor | null, now = new Date()): Promise<DashboardCharts> {
  assertCan(actor, "reports.view");
  const months = reportsMapper.lastMonths(now, 6);
  return reportsMapper.toCharts(months, await repo.platformChartRows(db, `${months[0]}-01T00:00:00Z`));
}

/** Teacher dashboard: the teacher's own subjects only (students per university, new enrollments per month). */
export async function teacherCharts(db: Db, actor: Actor | null, now = new Date()): Promise<DashboardCharts> {
  if (!actor) throw new ForbiddenError("self");
  const months = reportsMapper.lastMonths(now, 6);
  return reportsMapper.toCharts(months, await repo.teacherChartRows(db, actor.id, `${months[0]}-01T00:00:00Z`));
}
