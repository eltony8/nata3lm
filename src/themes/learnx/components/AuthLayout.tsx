import Link from "next/link";
import type { AuthLayoutProps } from "../../contracts";
import { Logo } from "./Logo";

export function AuthLayout({ children, title, subtitle, locale, dict }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f8f6fc] px-4 py-12">
      <div className="w-full max-w-md">
        {/* Brand header */}
        <div className="mb-8 text-center">
          <Link href={`/${locale}`} className="inline-flex items-center gap-2.5 text-purple-950 no-underline">
            <Logo size={42} />
            <span className="font-display text-2xl font-black">{dict.brand}</span>
          </Link>
          <h1 className="font-display mt-4 text-xl font-black text-purple-950">{title}</h1>
          {subtitle && <p className="mt-1.5 text-xs text-purple-800/60">{subtitle}</p>}
        </div>

        {/* Auth form card */}
        <div className="rounded-[24px] border border-purple-100 bg-white p-6 shadow-xl sm:p-8">{children}</div>
      </div>
    </div>
  );
}
