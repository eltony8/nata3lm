"use client";

import { useEffect, useState } from "react";
import { getMobilePlatform, triggerHaptic } from "@/lib/mobile-bridge";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function MobileAppBanner({ locale }: { locale: string }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [showIosInstructions, setShowIosInstructions] = useState(false);
  const [platform] = useState(() => getMobilePlatform());

  useEffect(() => {
    // If already running standalone or dismissed in this session, do not show
    if (
      platform.isStandalone ||
      typeof window === "undefined" ||
      sessionStorage.getItem("nata3lm_app_banner_dismissed")
    ) {
      return;
    }

    if (platform.isAndroid) {
      const handleBeforeInstall = (e: Event) => {
        e.preventDefault();
        setDeferredPrompt(e as BeforeInstallPromptEvent);
        setShowBanner(true);
      };
      window.addEventListener("beforeinstallprompt", handleBeforeInstall);
      return () => window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
    } else if (platform.isiOS) {
      // Show for iOS mobile users who aren't in standalone mode
      const timer = setTimeout(() => setShowBanner(true), 3000);
      return () => clearTimeout(timer);
    }
  }, [platform.isAndroid, platform.isiOS, platform.isStandalone]);

  async function handleInstall() {
    triggerHaptic("medium");
    if (platform.isAndroid && deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setShowBanner(false);
      }
      setDeferredPrompt(null);
    } else if (platform.isiOS) {
      setShowIosInstructions(true);
    }
  }

  function handleDismiss() {
    triggerHaptic("light");
    setShowBanner(false);
    sessionStorage.setItem("nata3lm_app_banner_dismissed", "1");
  }

  if (!showBanner) return null;

  const isAr = locale === "ar";

  return (
    <>
      <aside
        aria-label={isAr ? "تثبيت التطبيق" : "Install App"}
        className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-lg rounded-2xl border border-emerald-500/30 bg-[#07241e]/95 p-3.5 text-white shadow-2xl backdrop-blur-md transition-all sm:inset-x-auto sm:bottom-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-emerald-400/20 bg-emerald-600/30 p-2 shadow-inner">
              <svg width="24" height="24" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect width="36" height="36" rx="8" fill="#0f3d33" />
                <path d="M10 10L17 17" stroke="#F59E0B" strokeWidth="3.5" strokeLinecap="round" />
                <path d="M26 10L19 17" stroke="#10B981" strokeWidth="3.5" strokeLinecap="round" />
                <path d="M10 26L17 19" stroke="#3B82F6" strokeWidth="3.5" strokeLinecap="round" />
                <path d="M26 26L19 19" stroke="#EC4899" strokeWidth="3.5" strokeLinecap="round" />
                <circle cx="18" cy="18" r="2.5" fill="white" />
              </svg>
            </div>
            <div>
              <p className="text-xs font-black tracking-tight text-emerald-400">
                {isAr ? "تطبيق نتعلم للهاتف" : "Nata3lm Mobile App"}
              </p>
              <p className="text-xs leading-tight text-emerald-100/90">
                {isAr ? "تجربة أسرع بدون إعلانات وتنبيهات فورية" : "Faster experience, zero ads & instant alerts"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleInstall}
              className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-black text-emerald-950 shadow-md transition hover:bg-amber-300 active:scale-95"
            >
              {isAr ? "تثبيت" : "Install"}
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label={isAr ? "إغلاق" : "Close"}
              className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-emerald-300/70 hover:bg-white/10 hover:text-white"
            >
              ✕
            </button>
          </div>
        </div>
      </aside>

      {/* iOS Safari Installation Steps Modal */}
      {showIosInstructions && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 backdrop-blur-xs sm:items-center"
        >
          <div className="border-line bg-surface text-ink w-full max-w-sm rounded-3xl border p-6 text-center shadow-2xl">
            <div className="bg-primary-soft mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl text-2xl">
              📲
            </div>
            <h3 className="text-lg font-black">{isAr ? "تثبيت التطبيق على آيفون" : "Install on iPhone"}</h3>
            <p className="text-muted mt-1 text-xs leading-relaxed">
              {isAr
                ? "يمكنك تثبيت تطبيق نتعلم مباشرة دون الحاجة لمتجر App Store باتباع خطوتين:"
                : "Install Nata3lm directly in 2 easy steps:"}
            </p>

            <ol className="text-ink bg-surface-2 my-4 space-y-2.5 rounded-2xl p-3.5 text-start text-xs font-medium">
              <li className="flex items-center gap-2">
                <span className="bg-primary text-primary-ink flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold">
                  1
                </span>
                <span>
                  {isAr
                    ? "اضغط على زر المشاركة (Share) أسفل المتصفح ⎋"
                    : "Tap the Share icon at the bottom of Safari ⎋"}
                </span>
              </li>
              <li className="flex items-center gap-2">
                <span className="bg-primary text-primary-ink flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold">
                  2
                </span>
                <span>
                  {isAr ? "اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen)" : "Select 'Add to Home Screen'"}
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIosInstructions(false)}
              className="bg-primary text-primary-ink w-full cursor-pointer rounded-xl py-2.5 text-xs font-bold transition"
            >
              {isAr ? "فهمت" : "Got it"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
