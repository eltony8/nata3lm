"use client";

import { useState } from "react";

export function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="border-line bg-surface-2 my-5 overflow-hidden rounded-xl border">
      {/* Top Header bar with language badge and copy button */}
      <div className="border-line bg-surface flex items-center justify-between border-b px-4 py-2 text-xs">
        <span className="text-muted font-mono text-[11px] font-bold uppercase">{language}</span>
        <button
          type="button"
          onClick={copy}
          className="text-muted hover:text-ink inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-semibold transition-colors"
          aria-label={copied ? "تم النسخ" : "نسخ الكود"}
        >
          {copied ? (
            <>
              <span className="text-emerald-600">✓</span>
              <span className="text-emerald-600">تم النسخ</span>
            </>
          ) : (
            <>
              <span>📋</span>
              <span>نسخ</span>
            </>
          )}
        </button>
      </div>

      {/* Code Area */}
      <pre
        dir="ltr"
        tabIndex={0}
        className="text-ink max-h-[500px] overflow-x-auto p-4 font-mono text-xs leading-relaxed focus:outline-none"
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}
