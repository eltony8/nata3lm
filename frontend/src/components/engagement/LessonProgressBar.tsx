"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { saveProgress, setFavorite } from "@/server/modules/engagement/controller/engagement.controller";

/**
 * Lesson progress (FR-090) and favorite (FR-091) for a signed-in viewer. Records the visit on open
 * (history), the furthest point read (scroll depth of the lesson article) at most every 15 s and
 * when the tab is hidden, and "اتعلمت الدرس ده" marks it done.
 */
export function LessonProgressBar({
  locale,
  lessonId,
  initialDone,
  initialFavorite,
  coursePercent,
}: {
  locale: string;
  lessonId: string;
  initialDone: boolean;
  initialFavorite: boolean;
  coursePercent: number;
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const [done, setDone] = useState(initialDone);
  const [fav, setFav] = useState(initialFavorite);
  const [busy, setBusy] = useState(false);
  const readBps = useRef(0);
  const sentBps = useRef(-1);

  useEffect(() => {
    const article = document.querySelector("article");
    const measure = () => {
      if (!article) return;
      const rect = article.getBoundingClientRect();
      const total = rect.height - window.innerHeight * 0.4;
      const seen = window.innerHeight - rect.top;
      const bps = total <= 0 ? 10_000 : Math.round(Math.min(1, Math.max(0, seen / rect.height)) * 10_000);
      if (bps > readBps.current) readBps.current = bps;
    };
    const send = () => {
      if (readBps.current <= sentBps.current) return;
      sentBps.current = readBps.current;
      void saveProgress(lessonId, { readBps: readBps.current }).then((r) => {
        if (r.ok && r.data.completed) setDone(true);
      });
    };
    measure();
    // First call records the visit for "continue" and history.
    void saveProgress(lessonId, {});
    window.addEventListener("scroll", measure, { passive: true });
    const id = setInterval(send, 15_000);
    const onHide = () => {
      if (document.visibilityState === "hidden") send();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("scroll", measure);
      clearInterval(id);
      document.removeEventListener("visibilitychange", onHide);
      send();
    };
  }, [lessonId]);

  const btn = "min-h-[44px] rounded-[var(--radius-control)] px-4 text-sm font-bold disabled:opacity-60";

  return (
    <section
      aria-label={ar ? "تقدمك" : "Your progress"}
      className="border-line bg-surface flex flex-wrap items-center gap-3 rounded-[var(--radius-card)] border p-4"
    >
      {done ? (
        <span role="status" className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
          ✓ {ar ? "خلّصت الدرس ده" : "Lesson done"}
        </span>
      ) : (
        <button
          type="button"
          disabled={busy}
          className={`${btn} bg-primary text-primary-ink`}
          onClick={async () => {
            setBusy(true);
            const r = await saveProgress(lessonId, { complete: true, readBps: readBps.current });
            setBusy(false);
            if (r.ok) {
              setDone(true);
              router.refresh();
            }
          }}
        >
          {ar ? "اتعلمت الدرس ده" : "I've learned this lesson"}
        </button>
      )}
      <button
        type="button"
        aria-pressed={fav}
        className={`${btn} border-line text-ink border`}
        onClick={async () => {
          const next = !fav;
          setFav(next);
          const r = await setFavorite(lessonId, next);
          if (!r.ok) setFav(!next);
        }}
      >
        {fav ? "★" : "☆"} {ar ? (fav ? "في المفضلة" : "ضيف للمفضلة") : fav ? "In favorites" : "Add to favorites"}
      </button>
      <span className="text-muted ms-auto text-xs">
        {ar ? "إنجازك في المادة" : "Course progress"}: <bdi className="text-ink font-bold">{coursePercent}%</bdi>
      </span>
    </section>
  );
}
