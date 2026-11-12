"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import { cn } from "@/components/blocks/shared/cn";

/**
 * Drives a step-by-step animation: index 0 … count-1.
 * Reduced motion: playing still works (steps change), components just skip transitions.
 */
export function usePlayer(count: number, { interval = 1100 }: { interval?: number } = {}) {
  const [index, setIndex] = useState(0);
  const [wantsPlay, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const last = Math.max(0, count - 1);
  const atEnd = index >= last;
  // playback stops by itself at the last step
  const playing = wantsPlay && !atEnd;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!playing) return;
    timer.current = setTimeout(() => setIndex((i) => Math.min(i + 1, last)), interval / speed);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [playing, index, last, interval, speed]);

  const play = useCallback(() => {
    setIndex((i) => (i >= last ? 0 : i));
    setPlaying(true);
  }, [last]);
  const pause = useCallback(() => setPlaying(false), []);
  const step = useCallback(() => {
    setPlaying(false);
    setIndex((i) => Math.min(i + 1, last));
  }, [last]);
  const back = useCallback(() => {
    setPlaying(false);
    setIndex((i) => Math.max(i - 1, 0));
  }, []);
  const reset = useCallback(() => {
    setPlaying(false);
    setIndex(0);
  }, []);
  /** jump to a step (e.g. when a new operation starts) */
  const goTo = useCallback(
    (i: number, autoplay = false) => {
      setIndex(Math.max(0, Math.min(i, last)));
      setPlaying(autoplay);
    },
    [last],
  );

  return { index, playing, atEnd, count, speed, setSpeed, play, pause, step, back, reset, goTo };
}

export type Player = ReturnType<typeof usePlayer>;

const btn =
  "grid size-10 place-items-center rounded-xl border border-line bg-surface text-ink transition-colors hover:bg-surface-2 disabled:opacity-35 disabled:pointer-events-none";

/** Play / Pause / Step / Reset. Buttons are laid out LTR like a media player. */
export function PlayerControls({ player, className, label }: { player: Player; className?: string; label?: string }) {
  const reduce = useReducedMotion();
  const { index, count, playing, atEnd } = player;
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <div dir="ltr" className="flex items-center gap-1.5" role="group" aria-label="التحكم في الخطوات">
        <button
          type="button"
          className={btn}
          onClick={player.reset}
          aria-label="من الأول"
          disabled={index === 0 && !playing}
        >
          <RotateCcw className="size-4" />
        </button>
        <button
          type="button"
          className={btn}
          onClick={player.back}
          aria-label="الخطوة اللي فاتت"
          disabled={index === 0}
        >
          <SkipBack className="size-4" />
        </button>
        <button
          type="button"
          onClick={playing ? player.pause : player.play}
          aria-label={playing ? "وقّف" : atEnd ? "شغّل من الأول" : "شغّل"}
          className="bg-brand grid size-11 place-items-center rounded-xl text-white shadow-[0_8px_20px_-10px_rgb(79_70_229/0.8)]"
        >
          {playing ? <Pause className="size-5" /> : <Play className="size-5 translate-x-px" />}
        </button>
        <button type="button" className={btn} onClick={player.step} aria-label="الخطوة اللي بعدها" disabled={atEnd}>
          <SkipForward className="size-4" />
        </button>
      </div>
      <span className="text-muted text-sm tabular-nums" aria-live="polite">
        {label ?? "خطوة"} {Math.min(index + 1, count)} من {count}
      </span>
      {!reduce && (
        <label className="text-muted ms-auto flex items-center gap-1.5 text-xs">
          السرعة
          <select
            value={player.speed}
            onChange={(e) => player.setSpeed(Number(e.target.value))}
            className="border-line bg-surface rounded-lg border px-1.5 py-1"
          >
            <option value={0.5}>0.5×</option>
            <option value={1}>1×</option>
            <option value={2}>2×</option>
          </select>
        </label>
      )}
    </div>
  );
}

/** Common frame for every visualization: title, the widget, and a text description (also read by screen readers). */
export function VizFrame({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <figure className={cn("border-line bg-surface shadow-card my-6 rounded-3xl border p-4 md:p-5", className)}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <b className="text-[17px]">{title}</b>
      </div>
      <div data-pagefind-ignore>{children}</div>
      <figcaption className="text-muted mt-3 text-sm leading-relaxed">{description}</figcaption>
    </figure>
  );
}

/** Shown in place of a widget when its props are wrong (the author sees why). */
export function VizError({ title, message }: { title: string; message: string }) {
  return (
    <div
      role="alert"
      className="my-6 rounded-2xl border border-rose-500/50 bg-[color-mix(in_srgb,var(--mistake)_8%,var(--surface))] p-4 text-sm"
    >
      <b>{title}:</b> {message}
    </div>
  );
}
