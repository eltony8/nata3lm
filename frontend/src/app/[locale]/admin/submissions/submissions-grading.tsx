"use client";

import { useState } from "react";

export interface StudentSubmission {
  id: string;
  studentName: string;
  studentEmail: string;
  courseTitle: string;
  assignmentTitle: string;
  kind: "assignment" | "quiz" | "project";
  submittedAt: string;
  submissionText: string;
  attachmentName?: string;
  maxScore: number;
  currentScore?: number;
  feedback?: string;
  status: "pending" | "graded" | "revision_requested";
  gradedBy?: string;
  gradedAt?: string;
}

const INITIAL_SUBMISSIONS: StudentSubmission[] = [
  {
    id: "sub-1",
    studentName: "محمد عبدالعزيز العتيبي",
    studentEmail: "m.otaibi@example.com",
    courseTitle: "التصميم المنطقي (Digital Logic)",
    assignmentTitle: "تكليف عملي: تبسيط دوائر المنطق بـ K-Map (Module 2)",
    kind: "assignment",
    submittedAt: "اليوم 09:30 ص",
    submissionText:
      "تم تبسيط الدالة المنطقية F(A,B,C,D) = Σ(0,2,5,7,8,10,13,15) باستخدام خريطة كارنوف المكونة من 4 متغيرات. تم استخراج مجموعتي Don't Care وحصلنا على التعبير النهائي الأدنى: F = B'D' + BD مع تقليل عدد البوابات من 12 إلى 3 بوابات فقط.",
    attachmentName: "kmap-logic-circuit-diagram.png",
    maxScore: 20,
    status: "pending",
  },
  {
    id: "sub-2",
    studentName: "رنا طارق السالم",
    studentEmail: "rana.salem@example.com",
    courseTitle: "هياكل البيانات والخوارزميات",
    assignmentTitle: "مشروع 1: محاكاة قائمة الانتظار Queue بإجراءات البنوك",
    kind: "project",
    submittedAt: "اليوم 08:15 ص",
    submissionText:
      "قمنا بإنشاء Priority Queue بلغة بايثون مع تطبيق خوارزمية FIFO للعملاء العاديين وتفضيل العملاء ذوي الحسابات المميزة، مع تغطية كافة حالات الـ Edge cases عند فراغ الطابور.",
    attachmentName: "bank_queue_simulator.py",
    maxScore: 30,
    currentScore: 29,
    feedback:
      "تنفيذ ممتاز للخوارزمية وكتابة الـ Docstrings واضحة جداً. تم خصم درجة واحدة لعدم إضافة اختبارات Unit tests كافية.",
    status: "graded",
    gradedBy: "د. إبراهيم",
    gradedAt: "اليوم 10:00 ص",
  },
  {
    id: "sub-3",
    studentName: "يوسف ناصر الحربي",
    studentEmail: "youssef.h@example.com",
    courseTitle: "التصميم المنطقي (Digital Logic)",
    assignmentTitle: "كويز مقالي: تصميم Full Adder باستخدام Half Adders",
    kind: "quiz",
    submittedAt: "أمس 11:20 م",
    submissionText:
      "لتركيب الجامع الكامل (Full Adder)، نحتاج إلى 2 Half Adder وبوابة OR واحدة لجمع البتات الفائضة (Carry). تم رسم جدول الحقيقة وتوضيح معادلات Sum و Cout.",
    attachmentName: "full_adder_schematic.pdf",
    maxScore: 15,
    status: "pending",
  },
  {
    id: "sub-4",
    studentName: "فاطمة محمد الغامدي",
    studentEmail: "fatimah.g@example.com",
    courseTitle: "البرمجة كائنية التوجه (OOP)",
    assignmentTitle: "تكليف: تطبيق مبدأ الوراثة وتعدد الأشكال Polymorphism",
    kind: "assignment",
    submittedAt: "أمس 04:45 م",
    submissionText:
      "تم عمل كلاس مجرد Shape وكلاسات فرعية Circle و Rectangle مع إعادة كتابة دالة getArea() وحساب المساحات بدقة.",
    maxScore: 20,
    currentScore: 12,
    feedback:
      "الكود يعمل ولكنكِ نسيتي تطبيق الـ Encapsulation وحماية المتغيرات (Private/Protected) بدلاً من جعلها Public.",
    status: "revision_requested",
    gradedBy: "م. ناصر",
    gradedAt: "أمس 06:10 م",
  },
];

const QUICK_FEEDBACKS = [
  "حل نموذجي وشرح وافٍ لجميع الخطوات، أحسنت!",
  "الحل صحيح ومنظم، يرجى فقط الانتباه لتوثيق الكود والتعليقات.",
  "مجهود جيد، لكن توجد نقطة بحاجة لتعديل في المسألة الثانية قبل رصد الدرجة النهائية.",
  "يرجى إعادة تسليم الملف بصيغة PDF واضحة تحتوي على كافة خطوات الحل الحسابي.",
];

interface SubmissionsGradingProps {
  dict: Record<string, unknown>;
  locale: string;
}

export function SubmissionsGrading({ dict, locale }: SubmissionsGradingProps) {
  const isAr = locale === "ar";
  const [submissions, setSubmissions] = useState<StudentSubmission[]>(INITIAL_SUBMISSIONS);
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "graded" | "revision_requested">("all");
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [selectedSub, setSelectedSub] = useState<StudentSubmission | null>(null);
  const [gradeInput, setGradeInput] = useState<number | "">("");
  const [feedbackInput, setFeedbackInput] = useState("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const t = (dict.admin as { submissions?: Record<string, string> })?.submissions ?? {};

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const filtered = submissions.filter((s) => {
    if (statusFilter !== "all" && s.status !== statusFilter) return false;
    if (courseFilter !== "all" && !s.courseTitle.includes(courseFilter)) return false;
    return true;
  });

  const pendingCount = submissions.filter((s) => s.status === "pending").length;
  const gradedCount = submissions.filter((s) => s.status === "graded").length;

  const handleOpenGrading = (sub: StudentSubmission) => {
    setSelectedSub(sub);
    setGradeInput(sub.currentScore !== undefined ? sub.currentScore : sub.maxScore);
    setFeedbackInput(sub.feedback || "");
  };

  const handleSaveGrade = (status: "graded" | "revision_requested") => {
    if (!selectedSub) return;
    const finalScore = typeof gradeInput === "number" ? gradeInput : 0;

    const updated = submissions.map((s) => {
      if (s.id === selectedSub.id) {
        return {
          ...s,
          status,
          currentScore: status === "graded" ? finalScore : s.currentScore,
          feedback: feedbackInput.trim(),
          gradedBy: isAr ? "أنت (المصحح)" : "You (Grader)",
          gradedAt: isAr ? "الآن" : "Just now",
        };
      }
      return s;
    });

    setSubmissions(updated);
    setSelectedSub(null);
    showToast(
      status === "graded"
        ? isAr
          ? "تم رصد الدرجة واعتماد التكليف بنجاح"
          : "Grade approved and saved"
        : isAr
          ? "تم طلب تعديل التكليف وإشعار الطالب"
          : "Revision requested from student",
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed end-6 top-6 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/90 px-4 py-3 text-sm font-bold text-emerald-200 shadow-xl backdrop-blur-md">
          <svg className="size-5 shrink-0 text-emerald-400" viewBox="0 0 20 20" fill="currentColor">
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
              clipRule="evenodd"
            />
          </svg>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border-line bg-surface flex items-center gap-4 rounded-[var(--radius-card)] border p-5 shadow-2xs">
          <div className="bg-signal text-signal-ink flex size-12 shrink-0 items-center justify-center rounded-xl">
            <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
              <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
            </svg>
          </div>
          <div>
            <p className="text-muted text-xs font-bold">
              {t.pendingGrading || (isAr ? "بانتظار التصحيح" : "Pending Review")}
            </p>
            <p className="text-ink text-2xl font-black">{pendingCount}</p>
          </div>
        </div>

        <div className="border-line bg-surface flex items-center gap-4 rounded-[var(--radius-card)] border p-5 shadow-2xs">
          <div className="bg-lime text-lime-ink flex size-12 shrink-0 items-center justify-center rounded-xl">
            <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
          <div>
            <p className="text-muted text-xs font-bold">{t.totalGraded || (isAr ? "تم رصدها" : "Graded")}</p>
            <p className="text-ink text-2xl font-black">{gradedCount}</p>
          </div>
        </div>

        <div className="border-line bg-surface flex items-center gap-4 rounded-[var(--radius-card)] border p-5 shadow-2xs">
          <div className="bg-coral flex size-12 shrink-0 items-center justify-center rounded-xl text-white">
            <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="20" x2="18" y2="10" />
              <line x1="12" y1="20" x2="12" y2="4" />
              <line x1="6" y1="20" x2="6" y2="14" />
            </svg>
          </div>
          <div>
            <p className="text-muted text-xs font-bold">{t.avgScore || (isAr ? "متوسط الدرجات" : "Average Score")}</p>
            <p className="text-ink text-2xl font-black">88.4%</p>
          </div>
        </div>

        <div className="border-line bg-surface flex items-center gap-4 rounded-[var(--radius-card)] border p-5 shadow-2xs">
          <div className="bg-surface-2 text-ink flex size-12 shrink-0 items-center justify-center rounded-xl">
            <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="8" r="7" />
              <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88" />
            </svg>
          </div>
          <div>
            <p className="text-muted text-xs font-bold">{t.passRate || (isAr ? "نسبة الاجتياز" : "Pass Rate")}</p>
            <p className="text-ink text-2xl font-black">95%</p>
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="border-line bg-surface flex flex-col gap-4 rounded-2xl border p-5 shadow-xs md:flex-row md:items-center md:justify-between">
        <div className="border-line bg-bg flex flex-wrap items-center gap-1.5 rounded-xl border p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={`rounded-lg px-3 py-1.5 transition-colors ${
              statusFilter === "all" ? "bg-surface text-ink shadow-xs" : "text-muted hover:text-ink"
            }`}
          >
            {t.filterAll || (isAr ? "الكل" : "All")} ({submissions.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("pending")}
            className={`rounded-lg px-3 py-1.5 transition-colors ${
              statusFilter === "pending" ? "bg-amber-500 text-white shadow-xs" : "text-muted hover:text-ink"
            }`}
          >
            {isAr ? "بانتظار التصحيح" : "Pending"} ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("graded")}
            className={`rounded-lg px-3 py-1.5 transition-colors ${
              statusFilter === "graded" ? "bg-emerald-600 text-white shadow-xs" : "text-muted hover:text-ink"
            }`}
          >
            {isAr ? "تم اعتمادها" : "Graded"} ({gradedCount})
          </button>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="border-line bg-surface text-ink focus:border-primary h-10 rounded-xl border px-3 text-xs font-bold focus:outline-none"
          >
            <option value="all">{isAr ? "جميع المواد الدراسية" : "All Courses"}</option>
            <option value="التصميم المنطقي">التصميم المنطقي (Digital Logic)</option>
            <option value="هياكل البيانات">هياكل البيانات والخوارزميات</option>
            <option value="البرمجة كائنية">البرمجة كائنية التوجه (OOP)</option>
          </select>
        </div>
      </div>

      {/* Submissions Table */}
      <div className="border-line bg-surface overflow-hidden rounded-2xl border shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-line bg-bg text-muted border-b font-bold">
                <th className="px-4 py-3.5 text-start">{t.student || (isAr ? "الطالب" : "Student")}</th>
                <th className="px-4 py-3.5 text-start">
                  {t.assignment || (isAr ? "المادة والتكليف" : "Course & Assignment")}
                </th>
                <th className="px-4 py-3.5 text-start">{t.submittedAt || (isAr ? "تاريخ التسليم" : "Submitted At")}</th>
                <th className="px-4 py-3.5 text-start">{t.score || (isAr ? "الدرجة" : "Score")}</th>
                <th className="px-4 py-3.5 text-start">{t.status || (isAr ? "الحالة" : "Status")}</th>
                <th className="px-4 py-3.5 text-end">{isAr ? "الإجراء" : "Action"}</th>
              </tr>
            </thead>
            <tbody className="divide-line text-ink divide-y font-medium">
              {filtered.map((sub) => (
                <tr key={sub.id} className="hover:bg-bg transition-colors">
                  <td className="px-4 py-3.5">
                    <div className="flex flex-col">
                      <span className="text-ink font-bold">{sub.studentName}</span>
                      <span className="text-muted text-[11px]">
                        <bdi dir="ltr">{sub.studentEmail}</bdi>
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-col">
                      <span className="text-ink font-bold">{sub.assignmentTitle}</span>
                      <span className="text-muted text-[11px]">{sub.courseTitle}</span>
                    </div>
                  </td>
                  <td className="text-muted px-4 py-3.5">{sub.submittedAt}</td>
                  <td className="px-4 py-3.5">
                    {sub.currentScore !== undefined ? (
                      <span className="font-mono text-xs font-black text-emerald-600">
                        {sub.currentScore} / {sub.maxScore}
                      </span>
                    ) : (
                      <span className="text-muted font-mono">— / {sub.maxScore}</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    {sub.status === "pending" && (
                      <span className="inline-flex rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-600">
                        {isAr ? "بانتظار التصحيح" : "Pending"}
                      </span>
                    )}
                    {sub.status === "graded" && (
                      <span className="inline-flex rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-600">
                        {isAr ? "تم الرصد" : "Graded"}
                      </span>
                    )}
                    {sub.status === "revision_requested" && (
                      <span className="inline-flex rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] font-bold text-red-600">
                        {isAr ? "طلب إعادة" : "Revision"}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-end">
                    <button
                      type="button"
                      onClick={() => handleOpenGrading(sub)}
                      className="bg-primary rounded-lg px-3 py-1 text-[11px] font-bold text-white shadow-2xs hover:opacity-90"
                    >
                      {sub.status === "pending" ? (isAr ? "تصحيح ورصد" : "Grade") : isAr ? "مراجعة" : "Review"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Grading Drawer / Modal */}
      {selectedSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="border-line bg-surface flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border shadow-2xl">
            {/* Header */}
            <div className="border-line flex items-center justify-between border-b p-5">
              <div>
                <h3 className="text-ink text-base font-bold">{selectedSub.assignmentTitle}</h3>
                <p className="text-muted text-xs">
                  {selectedSub.studentName} · {selectedSub.courseTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSub(null)}
                className="text-muted hover:bg-bg hover:text-ink flex size-8 items-center justify-center rounded-lg"
              >
                ✕
              </button>
            </div>

            {/* Content Body */}
            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              {/* Student text submission */}
              <div>
                <label className="text-muted mb-1 block font-bold">
                  {isAr ? "إجابة الطالب والحل:" : "Student Answer:"}
                </label>
                <div className="border-line bg-bg text-ink rounded-xl border p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap">
                  {selectedSub.submissionText}
                </div>
              </div>

              {/* Attachment if present */}
              {selectedSub.attachmentName && (
                <div className="border-line bg-surface flex items-center justify-between rounded-xl border p-3 shadow-2xs">
                  <div className="flex items-center gap-2">
                    <svg
                      className="text-primary size-5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                    <span className="text-ink font-mono text-xs font-bold">{selectedSub.attachmentName}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => showToast(isAr ? "تم تحميل الملف للمعاينة" : "File opened")}
                    className="border-line text-primary hover:bg-primary/5 rounded-lg border px-2.5 py-1 text-[11px] font-bold"
                  >
                    {isAr ? "معاينة الملف" : "Download"}
                  </button>
                </div>
              )}

              {/* Score input */}
              <div className="border-line bg-bg/50 rounded-xl border p-4">
                <div className="flex items-center justify-between">
                  <label className="text-ink font-bold">{isAr ? "الدرجة المستحقة:" : "Assigned Score:"}</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={selectedSub.maxScore}
                      value={gradeInput}
                      onChange={(e) => setGradeInput(e.target.value === "" ? "" : Number(e.target.value))}
                      className="border-line bg-surface text-ink focus:border-primary h-10 w-24 rounded-lg border text-center font-mono text-sm font-bold focus:outline-none"
                    />
                    <span className="text-muted font-mono font-bold">/ {selectedSub.maxScore}</span>
                  </div>
                </div>
              </div>

              {/* Feedback templates and field */}
              <div>
                <label className="text-muted mb-1 block font-bold">
                  {isAr ? "ملاحظات التقييم والتوجيه للطالب:" : "Instructor Feedback:"}
                </label>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {QUICK_FEEDBACKS.map((fb) => (
                    <button
                      key={fb}
                      type="button"
                      onClick={() => setFeedbackInput(fb)}
                      className="border-line bg-bg text-muted hover:border-primary hover:text-ink rounded-lg border px-2 py-1 text-[10px] font-medium"
                    >
                      + {fb.slice(0, 30)}...
                    </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  value={feedbackInput}
                  onChange={(e) => setFeedbackInput(e.target.value)}
                  placeholder={
                    isAr ? "اكتب ملاحظاتك للطالب أو نقاط القوة والتطوير..." : "Write feedback for the student..."
                  }
                  className="border-line bg-surface text-ink placeholder:text-muted focus:border-primary w-full rounded-xl border p-3 text-xs focus:outline-none"
                />
              </div>
            </div>

            {/* Footer Actions */}
            <div className="border-line flex items-center justify-between border-t p-4">
              <button
                type="button"
                onClick={() => handleSaveGrade("revision_requested")}
                className="rounded-xl border border-red-500/30 px-3.5 py-2 text-xs font-bold text-red-600 hover:bg-red-500/5"
              >
                {t.returnToStudent || (isAr ? "إعادة للتعديل" : "Request Revision")}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedSub(null)}
                  className="border-line text-muted hover:text-ink rounded-xl border px-4 py-2 text-xs font-bold"
                >
                  {isAr ? "إلغاء" : "Cancel"}
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveGrade("graded")}
                  className="bg-primary rounded-xl px-5 py-2 text-xs font-bold text-white shadow-xs hover:opacity-90"
                >
                  {t.approveGrade || (isAr ? "اعتماد ورصد الدرجة" : "Approve Grade")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
