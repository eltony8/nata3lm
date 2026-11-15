import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { loadStudentsReport } from "@/server/modules/reports/controller/admin.queries";
import { TeachShell } from "@/components/assessment/TeachShell";
import { CsvButton } from "@/components/admin-reports/CsvButton";
import { Bars, Card, Forbidden, isForbidden, num, PageTitle, Stat, StatGrid } from "@/components/admin-reports/ui";

export const instant = false;

type Props = { params: Promise<{ locale: string }> };

export default async function StudentsReportPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface min-h-screen" />}>
      <Content locale={locale} />
    </Suspense>
  );
}

async function Content({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  const path = `/${locale}/admin/reports/students`;
  const user = await requireUser(locale, path);
  let r;
  try {
    r = await loadStudentsReport(user);
  } catch (e) {
    if (!isForbidden(e)) throw e;
    return (
      <TeachShell locale={locale} user={user} path={path}>
        <Forbidden locale={locale} />
      </TeachShell>
    );
  }
  const name = (x: { nameAr: string; nameEn: string }) => (ar ? x.nameAr : x.nameEn);
  const sections = [
    {
      key: "uni",
      title: ar ? "حسب الجامعة" : "By university",
      rows: r.byUniversity.map((x) => ({ label: name(x), value: x.students })),
    },
    {
      key: "branch",
      title: ar ? "حسب الفرع" : "By branch",
      rows: r.byBranch.map((x) => ({ label: name(x), value: x.students })),
    },
    {
      key: "track",
      title: ar ? "قدرات وتحصيلي" : "By track",
      rows: r.byTrack.map((x) => ({ label: name(x), value: x.students })),
    },
    {
      key: "course",
      title: ar ? "حسب المادة (مشتركين دلوقتي)" : "By subject (active)",
      rows: r.byCourse.map((x) => ({ label: ar ? x.titleAr : x.titleEn, value: x.students })),
    },
  ];

  return (
    <TeachShell locale={locale} user={user} path={path}>
      <PageTitle
        title={ar ? "الطلاب حسب الجامعة والفرع والمادة" : "Students by university, branch and subject"}
        back={{ href: `/${locale}/admin`, label: ar ? "← لوحة التحكم" : "← Dashboard" }}
      />
      <StatGrid>
        <Stat label={ar ? "كل الطلاب" : "All students"} value={num(r.totalStudents, locale)} />
        <Stat label={ar ? "كمّلوا بياناتهم" : "Completed profile"} value={num(r.withProfile, locale)} />
      </StatGrid>
      {sections.map((s) => (
        <Card
          key={s.key}
          title={s.title}
          actions={
            <CsvButton
              label="CSV"
              filename={`students-${s.key}.csv`}
              head={["name", "students"]}
              rows={s.rows.map((x) => [x.label, x.value])}
            />
          }
        >
          <Bars caption={s.title} rows={s.rows.slice(0, 30)} format={(v) => num(v, locale)} />
        </Card>
      ))}
    </TeachShell>
  );
}
