"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Dictionary } from "@/i18n/dictionaries";
import { authClient } from "@/lib/auth-client";
import { AuthErrorMessage } from "../auth-error-message";

export function SignUpForm({
  locale,
  dict,
  googleEnabled,
}: {
  locale: string;
  dict: Dictionary;
  googleEnabled: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await authClient.signUp.email({
        email,
        password,
        name,
        locale,
        callbackURL: `/${locale}/app`,
      } as Parameters<typeof authClient.signUp.email>[0]);

      if (res.error) {
        const code = res.error.code || res.error.message || "UNKNOWN";
        setError(code);
      } else {
        router.push(`/${locale}/auth/check-email?email=${encodeURIComponent(email)}`);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || "UNKNOWN";
      setError(code);
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignUp() {
    await authClient.signIn.social({
      provider: "google",
      callbackURL: `/${locale}/app`,
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <AuthErrorMessage code={error} dict={dict} locale={locale} />

      {googleEnabled && (
        <>
          <button
            type="button"
            onClick={handleGoogleSignUp}
            className="border-line-strong bg-surface text-ink hover:bg-surface-2 flex min-h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-[var(--radius-control)] border px-4 text-sm font-bold transition-colors"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>{dict.auth.signUp.googleButton}</span>
          </button>

          <div className="flex items-center gap-3">
            <span className="border-line flex-1 border-t" />
            <span className="text-muted text-xs uppercase">{dict.auth.signUp.orDivider}</span>
            <span className="border-line flex-1 border-t" />
          </div>
        </>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="name" className="text-ink mb-1.5 block text-sm font-medium">
            {dict.auth.signUp.name}
          </label>
          <input
            id="name"
            type="text"
            name="name"
            required
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="border-line bg-surface text-ink focus:border-primary min-h-12 w-full rounded-[var(--radius-control)] border px-3.5 text-sm transition-colors focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="email" className="text-ink mb-1.5 block text-sm font-medium">
            {dict.auth.signUp.email}
          </label>
          <input
            id="email"
            type="email"
            name="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="border-line bg-surface text-ink focus:border-primary min-h-12 w-full rounded-[var(--radius-control)] border px-3.5 text-sm transition-colors focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="password" className="text-ink mb-1.5 block text-sm font-medium">
            {dict.auth.signUp.password}
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              name="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="border-line bg-surface text-ink focus:border-primary min-h-12 w-full rounded-[var(--radius-control)] border px-3.5 pe-12 text-sm transition-colors focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? dict.auth.signUp.hidePassword : dict.auth.signUp.showPassword}
              className="text-muted hover:text-ink absolute end-2.5 top-1/2 -translate-y-1/2 cursor-pointer p-1.5 text-xs font-semibold"
            >
              {showPassword ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24M1 1l22 22" />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              )}
            </button>
          </div>
          <p className="text-muted mt-1 text-xs">{dict.auth.signUp.passwordHint}</p>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="bg-primary text-primary-ink flex min-h-12 w-full cursor-pointer items-center justify-center rounded-[var(--radius-control)] px-4 text-sm font-bold transition-opacity hover:opacity-95 disabled:opacity-50"
        >
          {loading ? dict.auth.signUp.submitting : dict.auth.signUp.submit}
        </button>
      </form>

      <div className="border-line text-muted border-t pt-4 text-center text-sm">
        <span>{dict.auth.signUp.hasAccount} </span>
        <Link href={`/${locale}/auth/sign-in`} className="text-primary font-bold hover:underline">
          {dict.auth.signUp.signInLink}
        </Link>
      </div>
    </div>
  );
}
