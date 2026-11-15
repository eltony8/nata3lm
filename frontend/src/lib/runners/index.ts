import type { Runner, RunnerLang } from "./types";
import { WorkerRunner } from "./worker-runner";

export * from "./types";

/** Runtime versions loaded from the CDN by the workers (see public/workers). */
export const PYODIDE_VERSION = "314.0.7";
export const SQLJS_VERSION = "1.15.2";

const shared = new Map<RunnerLang, Runner>();

/** One runner per language for the whole page (Python takes seconds to load, so it is reused). */
export function getRunner(lang: RunnerLang): Runner {
  let r = shared.get(lang);
  if (!r) {
    r = new WorkerRunner(lang, `/workers/${lang}.js`, lang === "python" ? "module" : "classic");
    shared.set(lang, r);
  }
  return r;
}

/** SQL needs its own database per lab task (schema + seed data), so it is not shared. */
export function createSqlRunner(schema: string, seed = ""): WorkerRunner {
  const r = new WorkerRunner("sql", "/workers/sql.js");
  r.configure({ schema, seed });
  return r;
}

export const runnerLabel: Record<RunnerLang, string> = {
  python: "الـ Python",
  javascript: "الـ JavaScript",
  sql: "الـ SQL",
};
