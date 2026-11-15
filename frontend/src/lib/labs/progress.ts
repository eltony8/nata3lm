/**
 * Practice-lab progress (T-011), stored on this device only: which lab tasks a student passed.
 * Labs inside lessons are practice (FR-083), so this never reaches the server; lesson progress
 * itself goes through `saveProgress` (S9). Ported from the first site's `lib/progress.ts`.
 */
const STORAGE_KEY = "lab-progress:v1";

export type ProgressState = { completed: Record<string, true>; quiz: Record<string, number> };

const empty: ProgressState = { completed: {}, quiz: {} };
let state: ProgressState = empty;
let loaded = false;
const listeners = new Set<() => void>();

function load(): ProgressState {
  if (loaded) return state;
  loaded = true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ProgressState>;
      state = { completed: parsed.completed ?? {}, quiz: parsed.quiz ?? {} };
    }
  } catch {
    /* storage blocked or corrupt: start empty */
  }
  return state;
}

function save(next: ProgressState) {
  state = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable: progress lasts for this visit only */
  }
  listeners.forEach((l) => l());
}

export const sectionKey = (u: string, s: string, l: string, section: string) => `${u}/${s}/${l}/${section}`;
export const quizKey = (u: string, s: string, l: string) => `${u}/${s}/${l}/quiz`;

export function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      loaded = false;
      load();
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export const getSnapshot = () => load();
export const getServerSnapshot = () => empty;

export function markSectionComplete(key: string) {
  const s = load();
  if (s.completed[key]) return;
  save({ ...s, completed: { ...s.completed, [key]: true } });
}

export function saveQuizScore(key: string, percent: number) {
  const s = load();
  if ((s.quiz[key] ?? -1) >= percent) return;
  save({ ...s, quiz: { ...s.quiz, [key]: percent } });
}

export const isComplete = (s: ProgressState, key: string) => Boolean(s.completed[key]);
export const bestScore = (s: ProgressState, key: string): number | undefined => s.quiz[key];

/** Percent of the given section keys that are complete. */
export function percentDone(s: ProgressState, keys: string[]): number {
  if (keys.length === 0) return 0;
  return Math.round((keys.filter((k) => s.completed[k]).length / keys.length) * 100);
}
