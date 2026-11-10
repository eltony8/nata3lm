import Link from "next/link";
import type { AuthLayoutProps } from "../../contracts";
import { Logo } from "./Logo";

export function AuthLayout({ dict, locale, title, subtitle, children }: AuthLayoutProps) {
  return (
    <div
      className="border-line bg-surface flex min-h-[calc(100vh-64px)] flex-col items-center justify-center bg-[length:32px_32px] px-4 py-12 sm:px-6"
      style={{
        backgroundImage:
          "linear-gradient(var(--color-grid) 1px, transparent 1px), linear-gradient(90deg, var(--color-grid) 1px, transparent 1px)",
      }}
    >
      <div className="w-full max-w-[440px]">
        <div className="mb-6 flex flex-col items-center text-center">
          <Link href={`/${locale}`} className="text-ink mb-4 flex items-center gap-2.5 no-underline">
            <Logo />
            <span className="font-display text-2xl font-extrabold">{dict.brand}</span>
          </Link>
          <h1 className="font-display text-ink text-2xl font-bold">{title}</h1>
          {subtitle && <p className="text-muted mt-2 text-sm leading-[1.7]">{subtitle}</p>}
        </div>

        <div className="border-line bg-surface rounded-[var(--radius-card)] border p-6 shadow-sm sm:p-8">
          {children}
        </div>
      </div>
    </div>
  );
}
