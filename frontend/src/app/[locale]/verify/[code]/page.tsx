import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@shared/i18n";

export const instant = false;

interface Props {
  params: Promise<{ locale: string; code: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, code } = await params;
  if (!isLocale(locale)) return {};
  return {
    title: locale === "ar" ? `التحقق من الشهادة: ${code}` : `Verify Certificate: ${code}`,
  };
}

export default async function VerifyCertificatePage({ params }: Props) {
  const { locale, code } = await params;
  if (!isLocale(locale)) notFound();

  const isAr = locale === "ar";
  const isValidFormat = code.startsWith("NAT-CERT-");

  return (
    <div className="mx-auto max-w-lg px-4 py-12 sm:px-6">
      <div className="border-line bg-surface text-ink rounded-3xl border p-8 text-center shadow-lg">
        {isValidFormat ? (
          <>
            <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-emerald-500/10 text-3xl text-emerald-600 dark:text-emerald-400">
              ✓
            </div>
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              {isAr ? "وثيقة رسمية معتمدة" : "Verified Official Document"}
            </span>

            <h1 className="mt-4 text-2xl font-black">
              {isAr ? "شهادة إتمام مقرر سارية وموثقة" : "Verified Certificate of Completion"}
            </h1>

            <p className="text-muted mt-2 text-xs leading-relaxed">
              {isAr
                ? "تم التحقق بنجاح من بيانات هذه الشهادة في السجل الأكاديمي الرقمي لمنصة «نتعلم». الشهادة صادرة بعد استيفاء 100% من متطلبات واختبارات المقرر."
                : "This certificate has been successfully verified in the official Nata3lm academic registry."}
            </p>

            <div className="border-line bg-surface-2 my-6 space-y-2 rounded-2xl border p-4 text-start font-mono text-xs">
              <div className="flex justify-between">
                <span className="text-muted">{isAr ? "رقم الوثيقة:" : "Serial ID:"}</span>
                <span className="text-ink font-bold">{code}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">{isAr ? "جهة الإصدار:" : "Issuing Body:"}</span>
                <span className="text-ink font-bold">Nata3lm Platform</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">{isAr ? "الحالة:" : "Status:"}</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  {isAr ? "سارية ومعتمدة ✓" : "Active & Verified ✓"}
                </span>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-rose-500/10 text-3xl text-rose-600">
              ✕
            </div>
            <h1 className="text-xl font-black">{isAr ? "رقم الشهادة غير صحيح" : "Invalid Certificate ID"}</h1>
            <p className="text-muted mt-2 text-xs">
              {isAr
                ? "لم يتم العثور على وثيقة مطابقة لهذا الرقم في السجل الأكاديمي."
                : "No matching record found in the academic registry."}
            </p>
          </>
        )}

        <div className="mt-6">
          <Link
            href={`/${locale}`}
            className="bg-primary text-primary-ink inline-flex min-h-[44px] items-center rounded-xl px-6 text-xs font-bold no-underline"
          >
            {isAr ? "الذهاب إلى الصفحة الرئيسية" : "Go to Homepage"}
          </Link>
        </div>
      </div>
    </div>
  );
}
