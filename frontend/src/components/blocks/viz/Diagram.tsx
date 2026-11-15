"use client";
import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { getServerThemeSnapshot, getThemeSnapshot, subscribeTheme } from "@/components/blocks/shared/theme";

/**
 * <Diagram chart={`flowchart LR; A[Client] --> B[Server]`} />
 * Mermaid is loaded only on pages that use a diagram, and redraws when the theme changes.
 * Until it draws (or without JavaScript) the diagram source is shown as text.
 */
export function Diagram({ chart, title }: { chart: string; title?: string }) {
  const [svg, setSvg] = useState("");
  const [error, setError] = useState("");
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot);
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          theme: theme === "dark" ? "dark" : "default",
          fontFamily: "var(--font-sans)",
          securityLevel: "strict",
        });
        const out = await mermaid.render(`mmd-${id}-${theme}`, chart.trim());
        if (!cancelled) {
          setSvg(out.svg);
          setError("");
        }
      } catch (e) {
        if (!cancelled) setError((e as Error).message ?? "Mermaid error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [chart, theme, id]);

  return (
    <figure
      className="border-line bg-surface my-6 overflow-x-auto rounded-3xl border p-4"
      aria-label={title ?? "diagram"}
    >
      {svg ? (
        <div
          dir="ltr"
          className="flex justify-center [&_svg]:h-auto [&_svg]:max-w-full"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <pre dir="ltr" className="text-muted text-start font-mono text-sm whitespace-pre-wrap">
          {chart.trim()}
        </pre>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-[var(--mistake-ink)]">
          الرسمة فيها غلطة: {error}
        </p>
      )}
      {title && <figcaption className="text-muted mt-2 text-center text-sm">{title}</figcaption>}
    </figure>
  );
}
