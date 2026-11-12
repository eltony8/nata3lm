"use client";
import { useMemo, useSyncExternalStore } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { python } from "@codemirror/lang-python";
import { javascript } from "@codemirror/lang-javascript";
import { sql } from "@codemirror/lang-sql";
import { getServerThemeSnapshot, getThemeSnapshot, subscribeTheme } from "@/components/blocks/shared/theme";

const langs = { python, javascript, sql } as const;

/** CodeMirror 6, always LTR inside the RTL page, following the site theme. */
export function CodeEditor({
  value,
  onChange,
  lang,
  label,
  minHeight = "220px",
}: {
  value: string;
  onChange: (v: string) => void;
  lang: keyof typeof langs;
  label: string;
  minHeight?: string;
}) {
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot);
  const extensions = useMemo(() => [langs[lang]()], [lang]);
  return (
    <div dir="ltr" className="border-line overflow-hidden rounded-2xl border text-[15px]" aria-label={label}>
      <CodeMirror
        value={value}
        onChange={onChange}
        extensions={extensions}
        theme={theme}
        minHeight={minHeight}
        basicSetup={{
          lineNumbers: true,
          foldGutter: false,
          highlightActiveLine: true,
          autocompletion: true,
          tabSize: lang === "python" ? 4 : 2,
        }}
        aria-label={label}
      />
    </div>
  );
}
