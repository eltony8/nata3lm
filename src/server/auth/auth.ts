import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { isLocale, type Locale } from "@/i18n/config";
import { db, type Db } from "@/server/db/client";
import * as schema from "@/server/db/schema";
import { sendEmail } from "@/server/integrations/email";
import { deviceLimitApplies } from "@/server/permissions";
import { assignInitialRoles, countActiveSessions, getUserRoles } from "@/server/services/users.service";
import { getSetting } from "@/server/services/settings.service";

const requireVerification = process.env.AUTH_REQUIRE_EMAIL_VERIFICATION !== "false";
import { authEmail } from "./emails";

/** Error codes the UI translates (see dictionaries → auth.errors). */
export const AUTH_ERRORS = { deviceLimit: "DEVICE_LIMIT", suspended: "ACCOUNT_SUSPENDED" } as const;

const localeOf = (user: object): Locale => {
  const value = (user as { locale?: unknown }).locale;
  return typeof value === "string" && isLocale(value) ? value : "ar";
};

const google =
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET }
    : undefined;

export const googleEnabled = Boolean(google);

/**
 * Production keeps Better Auth's limits: 30 requests/min per IP overall, and its stricter
 * built-in rules for sign-in, sign-up and password reset (brute-force protection).
 * AUTH_RATE_LIMIT_MAX raises every limit; it exists only for local load tests (tests/load).
 */
function rateLimitConfig() {
  const override = Number(process.env.AUTH_RATE_LIMIT_MAX);
  const base = { enabled: process.env.NODE_ENV === "production", window: 60, max: 30 };
  if (!Number.isFinite(override) || override <= 0) return base;
  const rule = { window: 60, max: override };
  return {
    ...base,
    max: override,
    customRules: {
      "/sign-in/email": rule,
      "/sign-up/email": rule,
      "/request-password-reset": rule,
      "/get-session": rule,
    },
  };
}

/** Exported for tests, which pass their own DB and no Next.js cookie plugin. */
export function createAuth(database: Db, options: { nextJs?: boolean } = { nextJs: true }) {
  return betterAuth({
    appName: "Nata3lm",
    baseURL: process.env.BETTER_AUTH_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(database, { provider: "pg", schema, usePlural: true }),
    user: {
      additionalFields: {
        locale: { type: "string", required: false, defaultValue: "ar", input: true },
        status: { type: "string", required: false, defaultValue: "active", input: false },
      },
    },
    emailAndPassword: {
      enabled: true,
      // On by default. AUTH_REQUIRE_EMAIL_VERIFICATION=false lets a first deploy run before an email
      // provider (Resend) is set up; turn it back on once RESEND_API_KEY is configured.
      requireEmailVerification: requireVerification,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: 60 * 60,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        await sendEmail(database, authEmail("reset", localeOf(user), user.email, user.name, url));
      },
    },
    emailVerification: {
      sendOnSignUp: requireVerification,
      sendOnSignIn: requireVerification,
      autoSignInAfterVerification: true,
      expiresIn: 60 * 60 * 24,
      sendVerificationEmail: async ({ user, url }) => {
        await sendEmail(database, authEmail("verify", localeOf(user), user.email, user.name, url));
      },
    },
    socialProviders: google ? { google } : {},
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
    },
    rateLimit: rateLimitConfig(),
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await assignInitialRoles(database, user.id, user.email);
          },
        },
      },
      session: {
        create: {
          before: async (session) => {
            const [user] = await database
              .select({ status: schema.users.status })
              .from(schema.users)
              .where(eq(schema.users.id, session.userId));
            if (user?.status === "suspended") {
              throw new APIError("FORBIDDEN", { message: AUTH_ERRORS.suspended, code: AUTH_ERRORS.suspended });
            }
            const userRoles = await getUserRoles(database, session.userId);
            if (deviceLimitApplies(userRoles)) {
              const active = await countActiveSessions(database, session.userId);
              if (active >= (await getSetting(database, "device_limit"))) {
                throw new APIError("FORBIDDEN", { message: AUTH_ERRORS.deviceLimit, code: AUTH_ERRORS.deviceLimit });
              }
            }
          },
        },
      },
    },
    plugins: options.nextJs ? [nextCookies()] : [],
  });
}

type Auth = ReturnType<typeof createAuth>;
const globalForAuth = globalThis as unknown as { __auth?: Auth };

/** Lazy so importing this module never needs DATABASE_URL (e.g. during type generation). */
export function auth(): Auth {
  globalForAuth.__auth ??= createAuth(db());
  return globalForAuth.__auth;
}
