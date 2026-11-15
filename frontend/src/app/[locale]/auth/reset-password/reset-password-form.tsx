"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Dictionary } from "@/i18n/dictionaries";
import { authClient } from "@/lib/auth-client";
import { AuthErrorMessage } from "../auth-error-message";

export function ResetPasswordForm({ token, locale, dict }: { token: string; locale: string; dict: Dictionary }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!token) {
    return (
      <div className="flex flex-col gap-5 text-center">
        <div
          role="alert"
          className="border-line bg-primary-soft/60 text-ink rounded-[var(--radius-control)] border p-4 text-sm font-medium"
        >
          {dict.auth.resetPassword.invalidToken}
        </div>
        <div>
          <Link href={`/${locale}/auth/forgot-password`} className="text-primary text-sm font-bold hover:underline">
            {dict.auth.resetPassword.tryAgain}
          </Link>
        </div>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("PASSWORD_TOO_SHORT");
      return;
    }

    if (password !== confirmPassword) {
      setError(dict.auth.resetPassword.passwordMismatch);
      return;
    }

    setLoading(true);

    try {
      const res = await authClient.resetPassword({
        newPassword: password,
        token,
      });

      if (res.error) {
        setError(res.error.code || res.error.message || "INVALID_TOKEN");
      } else {
        router.push(`/${locale}/auth/sign-in?reset=success`);
      }
    } catch {
      setError("INVALID_TOKEN");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {error && <AuthErrorMessage code={error} dict={dict} locale={locale} />}

      <div>
        <label htmlFor="password" className="text-ink mb-1.5 block text-sm font-medium">
          {dict.auth.resetPassword.password}
        </label>
        <input
          id="password"
          type="password"
          name="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="border-line bg-surface text-ink focus:border-primary min-h-12 w-full rounded-[var(--radius-control)] border px-3.5 text-sm transition-colors focus:outline-none"
        />
        <p className="text-muted mt-1 text-xs">{dict.auth.signUp.passwordHint}</p>
      </div>

      <div>
        <label htmlFor="confirmPassword" className="text-ink mb-1.5 block text-sm font-medium">
          {dict.auth.resetPassword.confirmPassword}
        </label>
        <input
          id="confirmPassword"
          type="password"
          name="confirmPassword"
          required
          minLength={8}
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className="border-line bg-surface text-ink focus:border-primary min-h-12 w-full rounded-[var(--radius-control)] border px-3.5 text-sm transition-colors focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="bg-primary text-primary-ink flex min-h-12 w-full cursor-pointer items-center justify-center rounded-[var(--radius-control)] px-4 text-sm font-bold transition-opacity hover:opacity-95 disabled:opacity-50"
      >
        {loading ? dict.auth.resetPassword.submitting : dict.auth.resetPassword.submit}
      </button>

      <div className="border-line border-t pt-4 text-center">
        <Link href={`/${locale}/auth/sign-in`} className="text-primary text-sm font-bold hover:underline">
          {dict.auth.checkEmail.backToSignIn}
        </Link>
      </div>
    </form>
  );
}
