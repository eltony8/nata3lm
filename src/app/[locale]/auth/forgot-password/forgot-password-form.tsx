"use client";

import { useState } from "react";
import Link from "next/link";
import type { Dictionary } from "@/i18n/dictionaries";
import { authClient } from "@/lib/auth-client";

export function ForgotPasswordForm({ locale, dict }: { locale: string; dict: Dictionary }) {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email) return;
    setLoading(true);

    try {
      await authClient.requestPasswordReset({
        email,
        redirectTo: `/${locale}/auth/reset-password`,
      });
    } catch {
      // ignore
    } finally {
      setLoading(false);
      setSubmitted(true);
    }
  }

  if (submitted) {
    return (
      <div className="flex flex-col gap-5 text-center">
        <div
          role="status"
          className="border-line bg-primary-soft/60 text-ink rounded-[var(--radius-control)] border p-4 text-sm leading-[1.8]"
        >
          {dict.auth.forgotPassword.successNotice}
        </div>
        <div>
          <Link href={`/${locale}/auth/sign-in`} className="text-primary text-sm font-bold hover:underline">
            {dict.auth.forgotPassword.backToSignIn}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label htmlFor="email" className="text-ink mb-1.5 block text-sm font-medium">
          {dict.auth.forgotPassword.email}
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

      <button
        type="submit"
        disabled={loading}
        className="bg-primary text-primary-ink flex min-h-12 w-full cursor-pointer items-center justify-center rounded-[var(--radius-control)] px-4 text-sm font-bold transition-opacity hover:opacity-95 disabled:opacity-50"
      >
        {loading ? dict.auth.forgotPassword.submitting : dict.auth.forgotPassword.submit}
      </button>

      <div className="border-line border-t pt-4 text-center">
        <Link href={`/${locale}/auth/sign-in`} className="text-primary text-sm font-bold hover:underline">
          {dict.auth.forgotPassword.backToSignIn}
        </Link>
      </div>
    </form>
  );
}
