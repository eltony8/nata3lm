"use client";

/** Downloads a table as CSV (UTF-8 with BOM so Excel shows Arabic correctly). Built in the browser. */
export function CsvButton({
  filename,
  head,
  rows,
  label,
}: {
  filename: string;
  head: string[];
  rows: (string | number)[][];
  label: string;
}) {
  const download = () => {
    const esc = (v: string | number) => {
      const s = String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [head, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <button
      type="button"
      onClick={download}
      disabled={!rows.length}
      className="border-line text-ink hover:bg-surface-2 min-h-[36px] rounded-[var(--radius-control)] border px-3 text-xs font-bold disabled:opacity-40"
    >
      ⬇ {label}
    </button>
  );
}
