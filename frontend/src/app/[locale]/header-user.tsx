import Link from "next/link";
import { getCurrentUser } from "@/server/auth/session";

export async function HeaderUser({
  locale,
  signInHref,
  signInLabel,
}: {
  locale: string;
  signInHref: string;
  signInLabel: string;
}) {
  const user = await getCurrentUser();

  if (user) {
    const firstName = user.name.split(" ")[0] || user.name;
    return (
      <Link
        href={`/${locale}/app`}
        className="bg-primary text-primary-ink inline-flex min-h-11 items-center rounded-[var(--radius-control)] px-4 font-bold no-underline"
      >
        {firstName}
      </Link>
    );
  }

  return (
    <Link
      href={signInHref}
      className="bg-primary text-primary-ink inline-flex min-h-11 items-center rounded-[var(--radius-control)] px-4 font-bold no-underline"
    >
      {signInLabel}
    </Link>
  );
}
