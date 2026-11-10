"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Dictionary } from "@/i18n/dictionaries";
import { authClient } from "@/lib/auth-client";

export function CheckEmailActions({ email, locale, dict }: { email: string; locale: string; dict: Dictionary }) {
  const [cooldown, setCooldown] = useState(0);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((c) => (c > 1 ? c - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function handleResend() {
    if (cooldown > 0 || !email) return;
    setLoading(true);
    setSent(false);

    try {
      await authClient.sendVerificationEmail({
        email,
        callbackURL: `/${locale}/app`,
      } as Parameters<typeof authClient.sendVerificationEmail>[0]);
      setSent(true);
      setCooldown(60);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {sent && (
        <div
          role="status"
          className="border-line bg-primary-soft/60 text-ink rounded-[var(--radius-control)] border p-3 text-center text-sm font-medium"
        >
          {dict.auth.checkEmail.resendSuccess}
        </div>
      )}

      {email && (
        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0 || loading}
          className="border-line bg-surface text-ink hover:bg-surface-2 flex min-h-12 w-full cursor-pointer items-center justify-center rounded-[var(--radius-control)] border px-4 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60"
        >
          {cooldown > 0
            ? dict.auth.checkEmail.resendCooldown.replace("{seconds}", String(cooldown))
            : dict.auth.checkEmail.resend}
        </button>
      )}

      <div className="border-line border-t pt-4 text-center">
        <Link href={`/${locale}/auth/sign-in`} className="text-primary text-sm font-bold hover:underline">
          {dict.auth.checkEmail.backToSignIn}
        </Link>
      </div>
    </div>
  );
}
