"use client";

import { useEffect, useState } from "react";
import {
  removePushSubscription,
  saveNotificationPrefs,
  savePushSubscription,
} from "@/server/modules/engagement/controller/engagement.controller";

type Pref = { kind: string; email: boolean; push: boolean };

const KIND_NAMES: Record<string, [string, string]> = {
  new_lesson: ["درس جديد في مادة مشترك فيها", "New lesson in my subjects"],
  installment_due: ["تذكير بميعاد القسط", "Installment reminders"],
  installment_overdue: ["قسط متأخر", "Overdue installment"],
  enrollment_locked: ["المادة اتقفلت", "Subject locked"],
  enrollment_unlocked: ["المادة فتحت تاني", "Subject unlocked"],
  payment_approved: ["تأكيد الدفع", "Payment approved"],
  payment_rejected: ["رفض الإيصال", "Receipt rejected"],
  refund_decided: ["قرار الاسترداد", "Refund decision"],
  assignment_graded: ["تصحيح الواجب", "Assignment graded"],
  question_answered: ["رد على سؤالي", "Answer to my question"],
  exam_published: ["اختبار أو واجب جديد", "New quiz, exam or assignment"],
  broadcast: ["إعلانات المنصة", "Announcements"],
};

/** Base64url VAPID key → Uint8Array for pushManager.subscribe. */
function keyBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Per-kind email/push switches (FR-093) and "turn on notifications on this device". */
export function NotificationSettings({
  locale,
  initial,
  vapidKey,
}: {
  locale: string;
  initial: Pref[];
  vapidKey: string | null;
}) {
  const ar = locale === "ar";
  const [prefs, setPrefs] = useState(initial);
  const [status, setStatus] = useState<string | null>(null);
  const [device, setDevice] = useState<"unknown" | "unsupported" | "off" | "on" | "blocked">("unknown");

  useEffect(() => {
    const check = async () => {
      if (!vapidKey || !("serviceWorker" in navigator) || !("PushManager" in window)) return setDevice("unsupported");
      if (Notification.permission === "denied") return setDevice("blocked");
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      setDevice(sub ? "on" : "off");
    };
    void check();
  }, [vapidKey]);

  const save = async (next: Pref[]) => {
    setPrefs(next);
    setStatus(null);
    const res = await saveNotificationPrefs(next);
    setStatus(res.ok ? (ar ? "اتحفظ" : "Saved") : ar ? "ماتحفظش" : "Not saved");
  };

  const enablePush = async () => {
    if (!vapidKey) return;
    const perm = await Notification.requestPermission();
    if (perm !== "granted") return setDevice(perm === "denied" ? "blocked" : "off");
    const reg = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(vapidKey) });
    const res = await savePushSubscription(sub.toJSON());
    setDevice(res.ok ? "on" : "off");
  };

  const disablePush = async () => {
    const reg = await navigator.serviceWorker.getRegistration("/sw.js");
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await removePushSubscription(sub.endpoint);
      await sub.unsubscribe();
    }
    setDevice("off");
  };

  const showPush = Boolean(vapidKey);
  const btn = "min-h-[44px] rounded-[var(--radius-control)] px-4 text-sm font-bold";

  return (
    <div className="flex flex-col gap-4">
      {showPush && (
        <section className="border-line bg-surface rounded-[var(--radius-card)] border p-4">
          <h2 className="text-ink text-base font-black">
            {ar ? "إشعارات على الجهاز ده" : "Notifications on this device"}
          </h2>
          <p className="text-muted mt-1 text-sm">
            {device === "on"
              ? ar
                ? "مفعّلة. هتوصلك حتى لو الموقع مقفول."
                : "On. You'll get them even when the site is closed."
              : device === "blocked"
                ? ar
                  ? "المتصفح مانع الإشعارات. فعّلها من إعدادات المتصفح للموقع ده."
                  : "Your browser blocks notifications for this site. Allow them in the browser settings."
                : device === "unsupported"
                  ? ar
                    ? "المتصفح ده مش بيدعم الإشعارات."
                    : "This browser doesn't support push notifications."
                  : ar
                    ? "مقفولة على الجهاز ده."
                    : "Off on this device."}
          </p>
          {device === "off" && (
            <button type="button" onClick={enablePush} className={`${btn} bg-primary text-primary-ink mt-3`}>
              {ar ? "فعّل الإشعارات على الجهاز ده" : "Turn on for this device"}
            </button>
          )}
          {device === "on" && (
            <button type="button" onClick={disablePush} className={`${btn} border-line text-ink mt-3 border`}>
              {ar ? "اقفلها على الجهاز ده" : "Turn off for this device"}
            </button>
          )}
        </section>
      )}

      <section className="border-line bg-surface rounded-[var(--radius-card)] border p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-ink text-base font-black">{ar ? "توصلك إزاي" : "How you get them"}</h2>
          <span className="text-muted text-xs" aria-live="polite">
            {status}
          </span>
        </div>
        <p className="text-muted mt-1 text-xs">
          {ar ? "الإشعارات جوه الموقع (الجرس) دايمًا شغالة." : "In-app notifications (the bell) are always on."}
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[320px] text-sm">
            <thead>
              <tr className="border-line border-b">
                <th scope="col" className="text-muted py-2 text-start text-xs">
                  {ar ? "النوع" : "Type"}
                </th>
                <th scope="col" className="text-muted w-20 py-2 text-xs">
                  {ar ? "إيميل" : "Email"}
                </th>
                {showPush && (
                  <th scope="col" className="text-muted w-20 py-2 text-xs">
                    {ar ? "الجهاز" : "Push"}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {prefs.map((p, i) => {
                const name = KIND_NAMES[p.kind]?.[ar ? 0 : 1] ?? p.kind;
                const toggle = (k: "email" | "push") => save(prefs.map((x, j) => (j === i ? { ...x, [k]: !x[k] } : x)));
                return (
                  <tr key={p.kind} className="border-line border-b last:border-0">
                    <th scope="row" className="text-ink py-2 text-start font-medium">
                      {name}
                    </th>
                    <td className="py-2 text-center">
                      <input
                        type="checkbox"
                        className="size-5"
                        checked={p.email}
                        onChange={() => toggle("email")}
                        aria-label={`${name}: ${ar ? "إيميل" : "email"}`}
                      />
                    </td>
                    {showPush && (
                      <td className="py-2 text-center">
                        <input
                          type="checkbox"
                          className="size-5"
                          checked={p.push}
                          onChange={() => toggle("push")}
                          aria-label={`${name}: ${ar ? "الجهاز" : "push"}`}
                        />
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
