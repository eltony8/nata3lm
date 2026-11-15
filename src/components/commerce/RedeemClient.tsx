"use client";

import { useState } from "react";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { redeemActivationCode } from "@/server/modules/commerce/controller/commerce.controller";

type RedeemClientProps = {
  locale: Locale;
  dict: Dictionary;
};

export function RedeemClient({ locale, dict }: RedeemClientProps) {
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;

    setSubmitting(true);
    setError(null);

    try {
      const res = await redeemActivationCode(code.trim());
      if (res.ok) {
        setSuccess(true);
      } else {
        const errKey = res.error?.replace("commerce.", "") as keyof typeof dict.errors.commerce;
        setError(dict.errors.commerce[errKey] || dict.errors.server);
      }
    } catch {
      setError(dict.errors.server);
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <div className="border-line bg-surface mx-auto max-w-md rounded-[var(--radius-card)] border p-8 text-center shadow-md">
        <div className="bg-signal-soft/40 text-signal-ink mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full text-3xl">
          ✓
        </div>
        <h2 className="font-display text-ink mb-2 text-2xl font-bold">{dict.redeem.successTitle}</h2>
        <p className="text-muted mb-8 text-sm leading-relaxed">{dict.redeem.successDesc}</p>
        <Link
          href={`/${locale}/app`}
          className="bg-primary hover:bg-primary-hover text-surface inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] px-8 py-3 text-sm font-bold no-underline transition-colors"
        >
          {dict.redeem.goToCourse}
        </Link>
      </div>
    );
  }

  return (
    <div className="border-line bg-surface mx-auto max-w-lg rounded-[var(--radius-card)] border p-8 shadow-xs">
      <div className="mb-6 text-center">
        <div className="bg-primary/10 text-primary mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full text-xl font-bold">
          🔑
        </div>
        <h1 className="font-display text-ink text-2xl font-extrabold">{dict.redeem.title}</h1>
        <p className="text-muted mt-2 text-sm leading-relaxed">{dict.redeem.description}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="code" className="sr-only">
            {dict.redeem.title}
          </label>
          <input
            id="code"
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={dict.redeem.placeholder}
            className="border-line bg-surface text-ink placeholder:text-muted/60 focus:border-primary block w-full rounded-[var(--radius-control)] border px-4 py-3.5 text-center font-mono text-lg font-bold tracking-wider uppercase transition-colors"
          />
        </div>

        {error && (
          <div className="rounded-[var(--radius-control)] bg-rose-500/10 p-3 text-center text-xs font-semibold text-rose-500">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || !code.trim()}
          className="bg-primary hover:bg-primary-hover text-surface flex min-h-[44px] w-full items-center justify-center rounded-[var(--radius-control)] px-6 py-3 text-center text-sm font-bold shadow-sm transition-colors disabled:opacity-50"
        >
          {submitting ? dict.redeem.redeeming : dict.redeem.submit}
        </button>
      </form>
    </div>
  );
}
