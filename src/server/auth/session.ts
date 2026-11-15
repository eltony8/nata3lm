import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { db } from "@/server/db/client";
import type { Actor, Role } from "@/server/common/permissions";
import { getUserRoles } from "@/server/modules/users/service/users.service";
import { auth } from "@/server/auth/auth";

export type CurrentUser = Actor & {
  name: string;
  email: string;
  emailVerified: boolean;
  locale: string;
  sessionId: string;
};

/**
 * Data access layer for the signed-in user. Reads the request, so call it only inside a
 * <Suspense> boundary (Cache Components) or in a server action.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const result = await auth().api.getSession({ headers: await headers() });
  if (!result) return null;
  const { user, session } = result;
  if ((user as { status?: string }).status === "suspended") return null;
  const roles: Role[] = await getUserRoles(db(), user.id);
  return {
    id: user.id,
    roles,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    locale: (user as { locale?: string }).locale ?? "ar",
    sessionId: session.id,
  };
}

/** Redirects to sign-in (coming back to `next`) when nobody is signed in. */
export async function requireUser(locale: Locale, next: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}/auth/sign-in?next=${encodeURIComponent(next)}`);
  return user;
}
