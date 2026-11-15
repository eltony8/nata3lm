"use client";
import { useEffect, useRef, useState } from "react";

/** Student work per lab task, kept on this device only. Every access is wrapped: storage can be blocked. */
const KEY = (taskKey: string) => `labwork:v1:${taskKey}`;

export function loadWork<T>(taskKey: string): T | undefined {
  try {
    const raw = localStorage.getItem(KEY(taskKey));
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

export function saveWork(taskKey: string, value: unknown) {
  try {
    localStorage.setItem(KEY(taskKey), JSON.stringify(value));
  } catch {
    /* storage full or blocked: work lasts for this visit only */
  }
}

export function clearWork(taskKey: string) {
  try {
    localStorage.removeItem(KEY(taskKey));
  } catch {
    /* ignore */
  }
}

/**
 * useState that is restored from, and auto-saved to, this device (debounced).
 * Starts with `initial` on the server and first render, then loads the saved value after mount.
 */
export function useSavedWork<T>(taskKey: string, initial: T): [T, (v: T | ((p: T) => T)) => void, () => void] {
  const [value, setValue] = useState<T>(initial);
  const loaded = useRef(false);
  const initialRef = useRef(initial);

  useEffect(() => {
    const saved = loadWork<T>(taskKey);
    // restoring saved work once after mount is the intended effect here
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved !== undefined) setValue(saved);
    loaded.current = true;
  }, [taskKey]);

  useEffect(() => {
    if (!loaded.current) return;
    const t = setTimeout(() => saveWork(taskKey, value), 300);
    return () => clearTimeout(t);
  }, [taskKey, value]);

  const reset = () => {
    clearWork(taskKey);
    setValue(initialRef.current);
  };
  return [value, setValue, reset];
}
