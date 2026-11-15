import Link from "next/link";
import type { z } from "zod";
import type { inlineSchema } from "@shared/lesson-body";

type InlineSpan = z.infer<typeof inlineSchema>;

export function InlineRenderer({ content }: { content: InlineSpan[] }) {
  return (
    <>
      {content.map((span, idx) => {
        let node: React.ReactNode = span.text;

        if (span.code) {
          node = (
            <code className="bg-surface-2 text-ink border-line rounded border px-1.5 py-0.5 font-mono text-[0.9em]">
              {node}
            </code>
          );
        }
        if (span.bold) {
          node = <strong className="text-ink font-bold">{node}</strong>;
        }
        if (span.italic) {
          node = <em className="italic">{node}</em>;
        }
        if (span.ltr) {
          node = (
            <bdi dir="ltr" className="inline-block font-sans">
              {node}
            </bdi>
          );
        }
        if (span.href) {
          const isInternal = /^\/(ar|en)\//.test(span.href);
          if (isInternal) {
            node = (
              <Link href={span.href} className="text-primary font-medium underline-offset-2 hover:underline">
                {node}
              </Link>
            );
          } else {
            node = (
              <a
                href={span.href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary inline-flex items-center gap-0.5 font-medium underline-offset-2 hover:underline"
              >
                <span>{node}</span>
                <span className="text-[10px] opacity-70">↗</span>
              </a>
            );
          }
        }

        return <span key={idx}>{node}</span>;
      })}
    </>
  );
}
