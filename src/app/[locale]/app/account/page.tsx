import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { STAFF_ROLES } from "@/server/common/permissions";
import { DeleteAccount } from "@/components/account/DeleteAccount";

export const instant = false;

type Props = { params: Promise<{ locale: string }> };

export default async function AccountPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface-2 h-64 animate-pulse rounded-[var(--radius-card)]" />}>
      <Content locale={locale} />
    </Suspense>
  );
}

async function Content({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  const user = await requireUser(locale, `/${locale}/app/account`);
  const staff = user.roles.some((r) => STAFF_ROLES.includes(r));
  const links = [
    { href: `/${locale}/app/onboarding`, ar: "بياناتي (الجامعة والفرع)", en: "My profile (university, branch)" },
    { href: `/${locale}/app/devices`, ar: "الأجهزة المتسجلة", en: "Signed-in devices" },
    { href: `/${locale}/app/settings/notifications`, ar: "إعدادات الإشعارات", en: "Notification settings" },
    { href: `/${locale}/app/payments`, ar: "مدفوعاتي", en: "My payments" },
  ];

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <h1 className="font-display text-ink text-2xl font-black">{ar ? "حسابي" : "My account"}</h1>
      <section className="border-line bg-surface rounded-[var(--radius-card)] border p-5">
        <p className="text-ink font-bold">{user.name}</p>
        <p className="text-muted text-sm" dir="ltr">
          {user.email}
        </p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {links.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                className="border-line hover:border-primary text-ink flex min-h-[44px] items-center rounded-[var(--radius-control)] border px-3 text-sm font-bold no-underline"
              >
                {ar ? l.ar : l.en}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-[var(--radius-card)] border border-rose-200 bg-rose-50/40 p-5 dark:border-rose-900 dark:bg-rose-950/30">
        <h2 className="text-base font-black text-rose-800 dark:text-rose-200">
          {ar ? "مسح الحساب" : "Delete account"}
        </h2>
        {staff ? (
          <p className="text-muted mt-2 text-sm">
            {ar
              ? "ده حساب مدرس أو إدارة، ومسحه بيتم عن طريق الإدارة بس."
              : "This is a staff account; only the platform admins can delete it."}
          </p>
        ) : (
          <>
            <p className="text-muted mt-2 text-sm">
              {ar
                ? "بياناتك الشخصية هتتمسح، ومش هتقدر ترجع للحساب ولا للمواد اللي مشترك فيها."
                : "Your personal data is erased, and you lose this account and your subjects."}
            </p>
            <div className="mt-4">
              <DeleteAccount locale={locale} email={user.email} mode="self" />
            </div>
          </>
        )}
      </section>
    </div>
  );
}
