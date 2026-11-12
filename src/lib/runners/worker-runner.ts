import { DEFAULT_TIMEOUT_MS, type RunOptions, type RunResult, type Runner, type RunnerLang } from "./types";

type Pending = {
  resolve: (r: RunResult) => void;
  timer: ReturnType<typeof setTimeout>;
  started: number;
};

/**
 * Runs code inside a dedicated Web Worker (never on the main thread).
 * On timeout the worker is terminated (that is the only way to stop an infinite loop)
 * and a fresh one is started for the next run.
 */
export class WorkerRunner implements Runner {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private pending = new Map<number, Pending>();
  private seq = 0;
  /** extra setup sent once after the worker starts (e.g. SQL schema) */
  private setup?: Record<string, unknown>;

  constructor(
    readonly lang: RunnerLang,
    private url: string,
    private type: WorkerType = "classic",
  ) {}

  configure(setup: Record<string, unknown>) {
    this.setup = setup;
    this.kill();
  }

  private start(): Promise<void> {
    if (this.ready) return this.ready;
    const w = new Worker(this.url, { type: this.type });
    this.worker = w;
    this.ready = new Promise<void>((resolve, reject) => {
      const onMsg = (e: MessageEvent) => {
        const m = e.data;
        if (m?.type === "ready") resolve();
        else if (m?.type === "init-error") reject(new Error(m.error));
        else if (m?.type === "result") this.finish(m.id, m.result);
      };
      w.addEventListener("message", onMsg);
      w.addEventListener("error", (e) => reject(new Error(e.message || "worker failed to start")));
      w.postMessage({ type: "init", setup: this.setup });
    }).catch((e) => {
      // let the next run try again (e.g. the network came back)
      this.kill();
      throw e;
    });
    return this.ready;
  }

  private finish(id: number, result: Omit<RunResult, "ms">) {
    const p = this.pending.get(id);
    if (!p) return;
    clearTimeout(p.timer);
    this.pending.delete(id);
    p.resolve({ ...result, ms: Math.round(performance.now() - p.started) });
  }

  private kill() {
    this.worker?.terminate();
    this.worker = null;
    this.ready = null;
  }

  warmUp() {
    return this.start();
  }

  async run(code: string, opts: RunOptions = {}): Promise<RunResult> {
    await this.start();
    const id = ++this.seq;
    const timeout = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    return new Promise<RunResult>((resolve) => {
      const started = performance.now();
      const timer = setTimeout(() => {
        this.pending.delete(id);
        this.kill(); // stops the runaway code; next run starts a new worker
        resolve({ stdout: "", timedOut: true, ms: timeout });
      }, timeout);
      this.pending.set(id, { resolve, timer, started });
      opts.signal?.addEventListener("abort", () => {
        clearTimeout(timer);
        this.pending.delete(id);
        this.kill();
        resolve({ stdout: "", error: "اتوقف", ms: Math.round(performance.now() - started) });
      });
      this.worker!.postMessage({ type: "run", id, code, stdin: opts.stdin ?? "" });
    });
  }
}
