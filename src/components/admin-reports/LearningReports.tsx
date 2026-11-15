import type { Locale } from "@/i18n/config";
import type { courseProgressReport, videoReport } from "@/server/modules/reports/service/reports.service";
import { CsvButton } from "./CsvButton";
import { Card, num, pct, Stat, StatGrid, Table } from "./ui";

type Progress = Awaited<ReturnType<typeof courseProgressReport>>;
type Video = Awaited<ReturnType<typeof videoReport>>;

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Course progress (FR-102): completion per lesson, assessments, most-missed questions. */
export function ProgressReport({ locale, r }: { locale: Locale; r: Progress }) {
  const ar = locale === "ar";
  const kind = { quiz: ar ? "كويز" : "Quiz", exam: ar ? "امتحان" : "Exam", assignment: ar ? "واجب" : "Assignment" };
  return (
    <>
      <StatGrid>
        <Stat label={ar ? "الطلاب" : "Students"} value={num(r.students, locale)} />
        <Stat label={ar ? "الدروس" : "Lessons"} value={num(r.lessons, locale)} />
        <Stat label={ar ? "متوسط الإنجاز" : "Average completion"} value={`${r.avgCompletion}%`} />
      </StatGrid>
      <Card
        title={ar ? "الإنجاز لكل درس" : "Completion per lesson"}
        actions={
          <CsvButton
            label="CSV"
            filename="lesson-completion.csv"
            head={["lesson", "started", "completed"]}
            rows={r.perLesson.map((l) => [l.titleEn, l.started, l.completed])}
          />
        }
      >
        <Table
          head={[ar ? "الدرس" : "Lesson", ar ? "بدأوه" : "Started", ar ? "خلّصوه" : "Completed"]}
          rows={r.perLesson.map((l) => [ar ? l.titleAr : l.titleEn, num(l.started, locale), num(l.completed, locale)])}
        />
      </Card>
      <Card title={ar ? "الاختبارات والواجبات" : "Assessments"}>
        <Table
          empty={ar ? "مفيش اختبارات." : "No assessments."}
          head={[
            ar ? "الاسم" : "Name",
            ar ? "النوع" : "Type",
            ar ? "محاولات" : "Attempts",
            ar ? "طلاب" : "Students",
            ar ? "المتوسط" : "Average",
          ]}
          rows={r.assessments.map((a) => [
            ar ? a.titleAr : a.titleEn,
            kind[a.kind],
            a.kind === "assignment" ? num(a.submissions?.submitted ?? 0, locale) : num(a.attempts, locale),
            num(a.students, locale),
            a.kind === "assignment" ? String(a.submissions?.avgScore ?? "—") : pct(a.avgBps),
          ])}
        />
      </Card>
      <Card title={ar ? "أكتر أسئلة بيغلطوا فيها" : "Most-missed questions"}>
        <Table
          empty={ar ? "مفيش محاولات لسه." : "No attempts yet."}
          head={[ar ? "السؤال" : "Question", ar ? "اتحل" : "Seen", ar ? "غلط" : "Wrong"]}
          rows={r.mostMissed.map((q) => [
            <span key="p" dir="ltr" className="block">
              {q.promptEn}
            </span>,
            num(q.seen, locale),
            <b key="w">{pct(q.wrongBps)}</b>,
          ])}
        />
      </Card>
    </>
  );
}

/** Video views (FR-103): viewers, watch time, average reach, where they stopped. */
export function VideoReport({ locale, rows, showCourse }: { locale: Locale; rows: Video; showCourse: boolean }) {
  const ar = locale === "ar";
  const bucket = (d: Video[number]["dropOff"]) => {
    const total = d.q1 + d.q2 + d.q3 + d.q4 + d.done || 1;
    const parts = [
      { k: "0–25%", v: d.q1 },
      { k: "25–50%", v: d.q2 },
      { k: "50–75%", v: d.q3 },
      { k: "75–90%", v: d.q4 },
      { k: "90%+", v: d.done },
    ];
    return (
      <div
        className="flex h-3 w-32 overflow-hidden rounded-full"
        dir="ltr"
        title={parts.map((p) => `${p.k}: ${p.v}`).join(" · ")}
      >
        {parts.map((p, i) => (
          <span
            key={p.k}
            style={{ width: `${(p.v * 100) / total}%`, opacity: 0.3 + i * 0.17 }}
            className="bg-primary h-full"
          />
        ))}
        <span className="sr-only">{parts.map((p) => `${p.k}: ${p.v}`).join(", ")}</span>
      </div>
    );
  };
  return (
    <Card
      title={ar ? "مشاهدات الفيديو" : "Video views"}
      actions={
        <CsvButton
          label="CSV"
          filename="video-views.csv"
          head={[
            "course",
            "lesson",
            "viewers",
            "watch_seconds",
            "avg_reach_pct",
            "stopped_0_25",
            "25_50",
            "50_75",
            "75_90",
            "done",
          ]}
          rows={rows.map((v) => [
            v.courseTitleEn,
            v.lessonTitleEn,
            v.viewers,
            v.watchSeconds,
            Math.round(v.avgBps / 100),
            v.dropOff.q1,
            v.dropOff.q2,
            v.dropOff.q3,
            v.dropOff.q4,
            v.dropOff.done,
          ])}
        />
      }
    >
      <Table
        empty={ar ? "مفيش مشاهدات لسه." : "No views yet."}
        head={[
          ar ? "الدرس" : "Lesson",
          ar ? "مشاهدين" : "Viewers",
          ar ? "وقت المشاهدة" : "Watch time",
          ar ? "متوسط الوصول" : "Avg reach",
          ar ? "وقفوا فين" : "Where they stopped",
        ]}
        rows={rows.map((v) => [
          <span key="l" className="flex flex-col">
            <span className="font-bold">{ar ? v.lessonTitleAr : v.lessonTitleEn}</span>
            {showCourse && <span className="text-muted text-xs">{ar ? v.courseTitleAr : v.courseTitleEn}</span>}
          </span>,
          num(v.viewers, locale),
          <bdi key="t" dir="ltr">
            {mmss(v.watchSeconds)}
          </bdi>,
          pct(v.avgBps),
          bucket(v.dropOff),
        ])}
      />
    </Card>
  );
}
