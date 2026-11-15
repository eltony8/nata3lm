import { Terminal } from "lucide-react";

/**
 * <CodeRunner lang="java" output={"Hello\n3"}>
 * ```java
 * ...
 * ```
 * </CodeRunner>
 * The code (already highlighted at build time) next to its expected output. No execution in Phase 1.
 */
export function CodeRunner({
  lang,
  output,
  title,
  children,
}: {
  lang: string;
  output: string;
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <figure className="border-line my-6 overflow-hidden rounded-2xl border" dir="ltr">
      <div className="border-line bg-surface-2 flex items-center justify-between border-b px-4 py-2 text-sm">
        <span className="font-semibold">{title ?? "Code"}</span>
        <span className="text-muted font-mono text-xs uppercase">{lang}</span>
      </div>
      <div className="[&_pre]:!m-0 [&_pre]:!rounded-none [&_pre]:!border-0">{children}</div>
      <div className="border-line border-t bg-[var(--terminal-bg)] px-4 py-3 text-[var(--terminal-ink)]">
        <div className="mb-1 flex items-center gap-2 text-xs text-[var(--terminal-muted)]">
          <Terminal className="size-3.5" aria-hidden="true" /> Expected output
        </div>
        <pre className="!m-0 !border-0 !bg-transparent !p-0 font-mono text-sm whitespace-pre-wrap">{output}</pre>
      </div>
    </figure>
  );
}
