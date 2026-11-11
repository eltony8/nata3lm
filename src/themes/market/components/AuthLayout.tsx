import Link from "next/link";
import type { AuthLayoutProps } from "../../contracts";
import { Logo } from "./Logo";

export function AuthLayout({ dict, locale, title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="bg-surface-2 flex min-h-[calc(100vh-64px)] flex-col items-center justify-center px-4 py-12 sm:px-6">
      <div className="w-full max-w-[420px]">
        {/* Header with Logo */}
        <div className="mb-6 flex flex-col items-center text-center">
          <Link href={`/${locale}`} className="text-ink mb-3 flex items-center gap-2.5 no-underline">
            <Logo size={36} />
            <div className="flex flex-col text-start">
              <span className="font-display text-xl font-extrabold">{dict.brand}</span>
              <span className="text-primary text-[10px] font-bold tracking-widest uppercase">
                {locale === "ar" ? "ماركت" : "Market"}
              </span>
            </div>
          </Link>
          <h1 className="font-display text-ink text-2xl font-bold">{title}</h1>
          {subtitle && <p className="text-muted mt-1.5 text-xs leading-relaxed">{subtitle}</p>}
        </div>

        {/* Card */}
        <div className="border-line bg-surface rounded-[var(--radius-card)] border p-6 shadow-xs sm:p-8">
          {children}
        </div>
      </div>
    </div>
  );
}
