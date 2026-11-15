"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function SignOutButton({ label, locale }: { label: string; locale: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleSignOut() {
    setLoading(true);
    try {
      await fetch("/api/auth/sign-out", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      router.push(`/${locale}`);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={loading}
      className="border-line text-muted hover:text-ink hover:bg-surface-2 cursor-pointer rounded-[var(--radius-control)] border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50"
    >
      {label}
    </button>
  );
}
