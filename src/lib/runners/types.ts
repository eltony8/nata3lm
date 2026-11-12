/**
 * Every code execution goes through a Runner. Phase 1: in-browser Workers (Python, JavaScript, SQL).
 * Phase 2: a "remote" runner (e.g. Judge0 behind the Spring Boot API) implements the same interface,
 * so lab content does not change.
 */
export type RunResult = {
  stdout: string;
  /** error message (stack/traceback) if the program crashed */
  error?: string;
  timedOut?: boolean;
  /** SQL only */
  table?: { columns: string[]; rows: (string | number | null)[][] };
  ms: number;
};

export type RunOptions = { stdin?: string; timeoutMs?: number; signal?: AbortSignal };

export interface Runner {
  readonly lang: RunnerLang;
  /** load the runtime ahead of time (e.g. Pyodide) */
  warmUp(): Promise<void>;
  run(code: string, opts?: RunOptions): Promise<RunResult>;
}

export type RunnerLang = "python" | "javascript" | "sql";

export const DEFAULT_TIMEOUT_MS = 5000;
