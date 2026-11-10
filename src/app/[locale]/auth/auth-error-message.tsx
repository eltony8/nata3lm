import Link from "next/link";
import type { Dictionary } from "@/i18n/dictionaries";

export function AuthErrorMessage({
  code,
  dict,
  locale,
  onResend,
}: {
  code: string | null;
  dict: Dictionary;
  locale: string;
  onResend?: () => void;
}) {
  if (!code) return null;

  const authErrors = dict.auth.errors as Record<string, string>;
  const text = authErrors[code] ?? authErrors.UNKNOWN ?? code;

  return (
    <div
      role="alert"
      data-testid="auth-error"
      className="border-line-strong bg-primary-soft/40 text-ink rounded-[var(--radius-control)] border p-3.5 text-sm"
    >
      <p className="font-medium">{text}</p>
      {code === "DEVICE_LIMIT" && (
        <div className="mt-2 flex flex-wrap gap-3 text-xs">
          <Link href={`/${locale}/faq#device-limit`} className="text-primary font-bold underline">
            {(dict.footer.links as { faq?: string }).faq ?? (locale === "ar" ? "الأسئلة الشائعة" : "FAQ")}
          </Link>
        </div>
      )}
      {code === "EMAIL_NOT_VERIFIED" && onResend && (
        <div className="mt-2">
          <button type="button" onClick={onResend} className="text-primary cursor-pointer text-xs font-bold underline">
            {dict.auth.checkEmail.resend}
          </button>
        </div>
      )}
    </div>
  );
}
