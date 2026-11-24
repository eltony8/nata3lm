/**
 * Cross-platform mobile bridge for Android, iOS, and PWA (Phase 3).
 * Detects native container, manages installation prompts, and bridges native capabilities.
 */

export interface MobilePlatformInfo {
  isNative: boolean;
  isAndroid: boolean;
  isiOS: boolean;
  isStandalone: boolean;
}

export function getMobilePlatform(): MobilePlatformInfo {
  if (typeof window === "undefined") {
    return { isNative: false, isAndroid: false, isiOS: false, isStandalone: false };
  }

  const userAgent = navigator.userAgent || "";
  const isAndroid = /Android/i.test(userAgent);
  const isiOS = /iPhone|iPad|iPod/i.test(userAgent);
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in navigator && (navigator as unknown as { standalone: boolean }).standalone === true);
  const isNative = /Nata3lmApp/i.test(userAgent) || isStandalone;

  return { isNative, isAndroid, isiOS, isStandalone };
}

/**
 * Native Haptic Feedback trigger (safe for web and native).
 */
export function triggerHaptic(type: "light" | "medium" | "heavy" = "light") {
  if (typeof window !== "undefined" && "vibrate" in navigator) {
    const duration = type === "light" ? 10 : type === "medium" ? 25 : 50;
    try {
      navigator.vibrate(duration);
    } catch {
      // Ignore vibration errors on unsupported hardware
    }
  }
}
