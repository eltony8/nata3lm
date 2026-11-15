import { formatSar } from "@shared/money";
import { assessmentsRepository, type CourseRow } from "@/server/modules/assessments/repository/assessments.repository";
import { ordersRepository, type ProductRow } from "@/server/modules/commerce/repository/orders.repository";
import type { Executor } from "@/server/common/executor";
import { enrolledUserIds, notify } from "@/server/modules/notifications/service/notifications.service";

/**
 * Notification texts for platform events (FR-093). Each helper runs inside the event's transaction,
 * so a rolled-back action never notifies. Links are site paths without the locale.
 */

type DbOrTx = Executor;

const orderWithProduct = (db: DbOrTx, orderId: string) => ordersRepository.findWithProduct(db, orderId);

export async function onPaymentApproved(db: DbOrTx, orderId: string, firstPayment: boolean) {
  const row = await orderWithProduct(db, orderId);
  if (!row) return;
  const { order, product } = row;
  await notify(db, [order.userId], {
    kind: "payment_approved",
    titleAr: firstPayment ? `اتفعّل اشتراكك في ${product.titleAr}` : `اتسجّل دفع القسط في ${product.titleAr}`,
    titleEn: firstPayment ? `${product.titleEn} is now active` : `Installment received for ${product.titleEn}`,
    bodyAr: "اتأكدنا من الدفع. تقدر تكمّل مذاكرة دلوقتي.",
    bodyEn: "We confirmed your payment. You can keep studying now.",
    link: "/app/learning",
  });
}

export async function onPaymentRejected(db: DbOrTx, orderId: string, reason: string) {
  const row = await orderWithProduct(db, orderId);
  if (!row) return;
  await notify(db, [row.order.userId], {
    kind: "payment_rejected",
    titleAr: `الإيصال بتاع ${row.product.titleAr} اترفض`,
    titleEn: `Your receipt for ${row.product.titleEn} was rejected`,
    bodyAr: `السبب: ${reason}. ارفع إيصال صحيح من صفحة مدفوعاتي.`,
    bodyEn: `Reason: ${reason}. Upload a correct receipt from My payments.`,
    link: "/app/payments",
  });
}

export async function onInstallmentReminder(
  db: DbOrTx,
  input: { userId: string; product: ProductRow; seq: number; amount: number; dueAt: Date },
) {
  const date = input.dueAt.toISOString().slice(0, 10);
  await notify(db, [input.userId], {
    kind: "installment_due",
    titleAr: `تذكير: القسط ${input.seq} من ${input.product.titleAr}`,
    titleEn: `Reminder: installment ${input.seq} of ${input.product.titleEn}`,
    bodyAr: `القسط رقم ${input.seq} (${formatSar(input.amount, "ar")}) معاده ${date}. ادفعه عشان المادة ماتتقفلش.`,
    bodyEn: `Installment ${input.seq} (${formatSar(input.amount, "en")}) is due on ${date}. Pay it so the subject stays open.`,
    link: "/app/payments",
  });
}

export async function onEnrollmentLocked(db: DbOrTx, orderId: string, seq: number) {
  const row = await orderWithProduct(db, orderId);
  if (!row) return;
  await notify(db, [row.order.userId], {
    kind: "enrollment_locked",
    titleAr: `${row.product.titleAr} اتقفلت`,
    titleEn: `${row.product.titleEn} is locked`,
    bodyAr: `القسط رقم ${seq} اتأخر. ادفعه والمادة هتفتح تاني على طول.`,
    bodyEn: `Installment ${seq} is overdue. Pay it and the subject opens again right away.`,
    link: "/app/payments",
  });
}

export async function onEnrollmentUnlocked(db: DbOrTx, orderId: string) {
  const row = await orderWithProduct(db, orderId);
  if (!row) return;
  await notify(db, [row.order.userId], {
    kind: "enrollment_unlocked",
    titleAr: `${row.product.titleAr} فتحت تاني`,
    titleEn: `${row.product.titleEn} is open again`,
    link: "/app/learning",
  });
}

export async function onRefundDecided(db: DbOrTx, orderId: string, approved: boolean) {
  const row = await orderWithProduct(db, orderId);
  if (!row) return;
  await notify(db, [row.order.userId], {
    kind: "refund_decided",
    titleAr: approved
      ? `طلب الاسترداد بتاع ${row.product.titleAr} اتقبل`
      : `طلب الاسترداد بتاع ${row.product.titleAr} اترفض`,
    titleEn: approved
      ? `Your refund for ${row.product.titleEn} was approved`
      : `Your refund for ${row.product.titleEn} was declined`,
    link: "/app/payments",
  });
}

export async function onSubmissionGraded(db: DbOrTx, userId: string, assessmentId: string, score: number) {
  const row = await assessmentsRepository.findWithCourse(db, assessmentId);
  if (!row) return;
  const a = { a: row.a, slug: row.course.slug };
  const max = a.a.maxScore !== null ? `/${a.a.maxScore}` : "";
  await notify(db, [userId], {
    kind: "assignment_graded",
    titleAr: `اتصحح واجب ${a.a.titleAr}: ${score}${max}`,
    titleEn: `${a.a.titleEn} was graded: ${score}${max}`,
    link: `/courses/${a.slug}#assessments`,
  });
}

export async function onAssessmentPublished(db: DbOrTx, assessmentId: string) {
  const a = await assessmentsRepository.findWithCourse(db, assessmentId);
  if (!a || a.course.status !== "published") return;
  const kindAr = { quiz: "كويز", exam: "امتحان", assignment: "واجب" }[a.a.kind];
  const kindEn = { quiz: "quiz", exam: "exam", assignment: "assignment" }[a.a.kind];
  const opens = a.a.opensAt ? a.a.opensAt.toISOString().slice(0, 16).replace("T", " ") : null;
  await notify(db, await enrolledUserIds(db, a.course.id), {
    kind: "exam_published",
    titleAr: `${kindAr} جديد في ${a.course.titleAr}: ${a.a.titleAr}`,
    titleEn: `New ${kindEn} in ${a.course.titleEn}: ${a.a.titleEn}`,
    bodyAr: opens ? `بيفتح ${opens} (UTC).` : "",
    bodyEn: opens ? `Opens ${opens} (UTC).` : "",
    link: `/courses/${a.course.slug}#assessments`,
  });
}

export async function onLessonAdded(
  db: DbOrTx,
  course: CourseRow,
  lesson: { slug: string; titleAr: string; titleEn: string },
) {
  if (course.status !== "published") return;
  await notify(db, await enrolledUserIds(db, course.id), {
    kind: "new_lesson",
    titleAr: `درس جديد في ${course.titleAr}: ${lesson.titleAr}`,
    titleEn: `New lesson in ${course.titleEn}: ${lesson.titleEn}`,
    link: `/learn/${course.slug}/${lesson.slug}`,
  });
}
