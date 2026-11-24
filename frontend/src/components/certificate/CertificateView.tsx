"use client";

import { useState } from "react";
import Link from "next/link";
import { triggerHaptic } from "@/lib/mobile-bridge";

interface CertificateViewProps {
  locale: string;
  studentName: string;
  courseTitle: string;
  courseSlug: string;
  certificateId: string;
  issuedDate: string;
  issuedHijri: string;
  isCompleted: boolean;
  percent: number;
  completedLessons: number;
  totalLessons: number;
}

export function CertificateView({
  locale,
  studentName,
  courseTitle,
  courseSlug,
  certificateId,
  issuedDate,
  issuedHijri,
  isCompleted,
  percent,
  completedLessons,
  totalLessons,
}: CertificateViewProps) {
  const [copied, setCopied] = useState(false);
  const isAr = locale === "ar";

  function handlePrint() {
    triggerHaptic("medium");
    window.print();
  }

  function handleCopyLink() {
    triggerHaptic("light");
    const url = window.location.href;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  }

  function handleShareWhatsApp() {
    triggerHaptic("light");
    const text = encodeURIComponent(
      `🎉 حصلت على شهادة إتمام مقرر «${courseTitle}» من منصة نتعلم التعليمية بنسبة إنجاز 100%!\nرابط التحقق من الشهادة:\n${window.location.href}`,
    );
    window.open(`https://wa.me/?text=${text}`, "_blank");
  }

  function handleShareLinkedIn() {
    triggerHaptic("light");
    const url = encodeURIComponent(window.location.href);
    window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${url}`, "_blank");
  }

  if (!isCompleted) {
    return (
      <div className="border-line bg-surface text-ink mx-auto max-w-xl rounded-3xl border p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-amber-500/10 text-3xl text-amber-600">
          ⏳
        </div>
        <h2 className="text-xl font-black">
          {isAr ? "لم تكتمل متطلبات الشهادة بعد" : "Certificate Requirements Pending"}
        </h2>
        <p className="text-muted mt-2 text-xs leading-relaxed">
          {isAr
            ? `أكملت ${completedLessons} من أصل ${totalLessons} درس (${percent}%). يلزم إنهاء كافة محاضرات المادة بنسبة 100% لإصدار شهادة الإتمام الرسمية.`
            : `You have completed ${completedLessons} of ${totalLessons} lessons (${percent}%). 100% completion is required to issue the official certificate.`}
        </p>

        <div className="my-6">
          <div className="bg-surface-2 h-3 overflow-hidden rounded-full">
            <div className="bg-primary h-full rounded-full transition-all" style={{ width: `${percent}%` }} />
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href={`/${locale}/courses/${courseSlug}`}
            className="bg-primary text-primary-ink inline-flex min-h-[44px] items-center rounded-xl px-6 text-xs font-bold no-underline shadow-sm"
          >
            {isAr ? "متابعة المذاكرة واستكمال الدروس" : "Continue Learning"}
          </Link>
          <Link
            href={`/${locale}/app/learning`}
            className="border-line bg-surface hover:bg-surface-2 text-ink inline-flex min-h-[44px] items-center rounded-xl border px-5 text-xs font-bold no-underline"
          >
            {isAr ? "العودة إلى موادي" : "Back to My Subjects"}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      {/* Control Actions Bar (Hidden on Print) */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/${locale}/app/learning`}
          className="text-muted hover:text-ink text-xs font-bold no-underline transition"
        >
          ← {isAr ? "العودة إلى موادي" : "Back to My Courses"}
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="bg-primary text-primary-ink inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl px-4 text-xs font-bold shadow-sm transition hover:opacity-90"
          >
            🖨️ {isAr ? "طباعة أو حفظ PDF" : "Print or Save PDF"}
          </button>
          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-500/20 dark:text-emerald-300"
          >
            💬 {isAr ? "واتساب" : "WhatsApp"}
          </button>
          <button
            type="button"
            onClick={handleShareLinkedIn}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-blue-500/40 bg-blue-500/10 px-3 py-1.5 text-xs font-bold text-blue-800 transition hover:bg-blue-500/20 dark:text-blue-300"
          >
            💼 {isAr ? "لينكد إن" : "LinkedIn"}
          </button>
          <button
            type="button"
            onClick={handleCopyLink}
            className="border-line bg-surface text-ink hover:bg-surface-2 inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition"
          >
            🔗 {copied ? (isAr ? "تم النسخ ✓" : "Copied ✓") : isAr ? "نسخ الرابط" : "Copy Link"}
          </button>
        </div>
      </div>

      {/* Official Certificate Paper Container */}
      <div
        id="certificate-paper"
        className="relative overflow-hidden rounded-3xl border-8 border-double border-amber-600/60 bg-[#fffdfa] p-8 text-neutral-900 shadow-2xl sm:p-14 dark:border-amber-500/50 dark:bg-[#101715] dark:text-neutral-100 print:m-0 print:border-8 print:p-8 print:shadow-none"
      >
        {/* Subtle Background Watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.035] dark:opacity-[0.05]"
        >
          <svg width="400" height="400" viewBox="0 0 36 36" fill="currentColor">
            <rect width="36" height="36" rx="8" />
            <circle cx="18" cy="18" r="8" />
          </svg>
        </div>

        {/* Certificate Header */}
        <header className="relative z-10 text-center">
          <div className="flex items-center justify-between border-b border-amber-500/30 pb-6">
            <div className="text-start">
              <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400">
                {isAr ? "المملكة العربية السعودية" : "Kingdom of Saudi Arabia"}
              </p>
              <p className="text-[10px] text-neutral-500 dark:text-neutral-400">
                {isAr ? "منظومة التعليم الرقمي الجامعي" : "Digital Higher Education System"}
              </p>
            </div>

            <div className="flex size-14 items-center justify-center rounded-2xl border border-amber-400/40 bg-gradient-to-br from-[#07241e] to-[#0f3d33] text-white shadow-md">
              <svg width="32" height="32" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect width="36" height="36" rx="8" fill="#0f3d33" />
                <path d="M10 10L17 17" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
                <path d="M26 10L19 17" stroke="#10B981" strokeWidth="3" strokeLinecap="round" />
                <path d="M10 26L17 19" stroke="#3B82F6" strokeWidth="3" strokeLinecap="round" />
                <path d="M26 26L19 19" stroke="#EC4899" strokeWidth="3" strokeLinecap="round" />
                <circle cx="18" cy="18" r="2.5" fill="white" />
              </svg>
            </div>

            <div className="text-end">
              <p className="text-sm font-black tracking-tight text-neutral-900 dark:text-neutral-100">
                {isAr ? "منصة نَتَعَلَّم" : "Nata3lm Platform"}
              </p>
              <p className="font-mono text-[10px] text-amber-700 dark:text-amber-400">{certificateId}</p>
            </div>
          </div>

          <div className="mt-8">
            <span className="inline-block rounded-full bg-amber-500/15 px-4 py-1 text-xs font-black tracking-wider text-amber-800 dark:text-amber-300">
              {isAr ? "شهادة إتمام واجتياز مقرر أكاديمي" : "CERTIFICATE OF COURSE COMPLETION"}
            </span>
            <h1 className="mt-4 font-serif text-3xl font-black tracking-tight text-neutral-900 sm:text-4xl dark:text-white">
              {isAr ? "شهادة تفوق وإنجاز" : "Certificate of Achievement"}
            </h1>
          </div>
        </header>

        {/* Certificate Body Text */}
        <main className="relative z-10 my-10 text-center">
          <p className="text-xs text-neutral-600 sm:text-sm dark:text-neutral-300">
            {isAr
              ? "تشهد إدارة منصة نتعلم التعليمية بأن الطالب / الطالبة الموقر:"
              : "This is to certify that the dedicated student:"}
          </p>

          <div className="my-5 inline-block border-b-2 border-amber-600/70 px-8 pb-2">
            <h2 className="font-serif text-2xl font-black text-amber-700 sm:text-3xl dark:text-amber-400">
              {studentName}
            </h2>
          </div>

          <p className="mx-auto max-w-2xl text-xs leading-relaxed text-neutral-600 sm:text-sm dark:text-neutral-300">
            {isAr
              ? "قد أتم/ت بنجاح واقتدار كافة المحاضرات والأنشطة والتطبيقات والاختبارات التفاعلية المقررة لمقرر:"
              : "has successfully completed all lectures, assignments, and interactive evaluations for the course:"}
          </p>

          <h3 className="my-4 text-xl font-black tracking-tight text-neutral-900 sm:text-2xl dark:text-white">
            « {courseTitle} »
          </h3>

          <p className="mx-auto max-w-lg text-xs text-neutral-500 dark:text-neutral-400">
            {isAr
              ? "بنسبة إكمال 100% مع الالتزام الكامل بمعايير النزاهة الأكاديمية والتقييم الذاتي المعتمد."
              : "with a 100% completion rate, meeting all required academic standards."}
          </p>
        </main>

        {/* Certificate Footer / Seals & Signatures */}
        <footer className="relative z-10 border-t border-amber-500/30 pt-6">
          <div className="grid grid-cols-1 items-center gap-6 text-center sm:grid-cols-3">
            {/* Issue Dates */}
            <div className="space-y-1 text-start text-xs text-neutral-600 sm:text-start dark:text-neutral-400">
              <p>
                <span className="font-bold text-neutral-900 dark:text-neutral-200">
                  {isAr ? "تاريخ الإصدار:" : "Issue Date:"}
                </span>{" "}
                {issuedDate}
              </p>
              <p>
                <span className="font-bold text-neutral-900 dark:text-neutral-200">{isAr ? "الموافق:" : "Hijri:"}</span>{" "}
                {issuedHijri}
              </p>
            </div>

            {/* Official Golden Stamp Seal */}
            <div className="flex flex-col items-center justify-center">
              <div className="relative flex size-20 items-center justify-center rounded-full border-4 border-amber-500/80 bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 p-1 font-black text-amber-950 shadow-lg">
                <div className="flex size-full flex-col items-center justify-center rounded-full border border-dashed border-amber-900/40 text-center text-[9px] leading-none">
                  <span>منصة نتعلم</span>
                  <span className="my-0.5 text-[12px]">★</span>
                  <span>معتمد رقمياً</span>
                </div>
              </div>
              <span className="mt-1.5 text-[10px] font-bold text-amber-700 dark:text-amber-400">
                {isAr ? "ختم الاعتماد الرقمي" : "Verified Digital Seal"}
              </span>
            </div>

            {/* Academic Director Signature */}
            <div className="space-y-1 text-end text-xs text-neutral-600 sm:text-end dark:text-neutral-400">
              <p className="font-serif text-base font-black text-neutral-900 italic dark:text-white">
                Nata3lm Academic Board
              </p>
              <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400">
                {isAr ? "الشؤون التعليمية والأكاديمية" : "Academic Affairs Division"}
              </p>
            </div>
          </div>

          <div className="mt-6 border-t border-amber-500/20 pt-3 text-center">
            <p className="font-mono text-[10px] text-neutral-400">
              {isAr
                ? `رقم التحقق الإلكتروني: ${certificateId} • للتحقق من مصداقية الشهادة قم بمسح الرمز أو زيارة nata3lm.com/verify`
                : `Verification ID: ${certificateId} • Verify at nata3lm.com/verify`}
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
