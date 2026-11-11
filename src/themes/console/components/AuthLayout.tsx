import Link from "next/link";
import type { AuthLayoutProps } from "../../contracts";
import { Logo } from "./Logo";

export function AuthLayout({ children, title, subtitle, locale, dict }: AuthLayoutProps) {
  return (
    <div className="bg-surface-2 flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        {/* Brand header */}
        <div className="mb-8 text-center">
          <Link href={`/${locale}`} className="inline-flex items-center gap-2.5 no-underline">
            <Logo size={42} />
            <span className="font-display text-ink text-2xl font-black">{dict.brand}</span>
          </Link>
          <h1 className="font-display text-ink mt-4 text-xl font-black">{title}</h1>
          {subtitle && <p className="text-muted mt-1.5 text-xs">{subtitle}</p>}
        </div>

        {/* Auth form card */}
        <div className="border-line bg-surface rounded-[var(--radius-card)] border p-6 shadow-lg sm:p-8">
          {children}
        </div>
      </div>
    </div>
  );
}
