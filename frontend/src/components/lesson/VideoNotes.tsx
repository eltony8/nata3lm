"use client";

import { useState } from "react";

export type VideoNote = {
  id: string;
  timeSec: number;
  text: string;
  createdAt: string;
};

export function VideoNotes({
  lessonId,
  locale,
  lessonTitle,
}: {
  lessonId: string;
  locale: string;
  courseTitle: string;
  lessonTitle: string;
}) {
  const ar = locale === "ar";
  const storageKey = `nata3lm_notes_${lessonId}`;

  const [notes, setNotes] = useState<VideoNote[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [open, setOpen] = useState(false);
  const [inputText, setInputText] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Persist notes
  const saveNotes = (updated: VideoNote[]) => {
    setNotes(updated);
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch {
      // Ignore
    }
  };

  const addNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const newNote: VideoNote = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      timeSec: 0,
      text: inputText.trim(),
      createdAt: new Date().toISOString(),
    };

    saveNotes([newNote, ...notes]);
    setInputText("");
  };

  const deleteNote = (id: string) => {
    saveNotes(notes.filter((n) => n.id !== id));
  };

  const copyNote = (note: VideoNote) => {
    void navigator.clipboard.writeText(note.text);
    setCopiedId(note.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const exportNotes = () => {
    if (!notes.length) return;
    const content =
      `# ${lessonTitle}\n\n` +
      notes.map((n, i) => `${i + 1}. ${n.text} (${new Date(n.createdAt).toLocaleDateString(locale)})\n`).join("\n");
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `notes-${lessonTitle.replace(/\s+/g, "_")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-labelledby="notes-heading"
      className="border-line bg-surface rounded-[var(--radius-card)] border p-4 sm:p-5"
    >
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="flex items-center gap-2 text-start focus:outline-hidden"
        >
          <span className="bg-primary/10 text-primary flex size-8 items-center justify-center rounded-lg text-sm">
            📝
          </span>
          <div>
            <h3 id="notes-heading" className="text-ink text-sm font-bold sm:text-base">
              {ar ? "ملاحظاتي الدراسية في هذا الدرس" : "My Study Notes"}
            </h3>
            <p className="text-muted text-xs">
              {notes.length === 0
                ? ar
                  ? "سجّل نقاطك المهمة للمراجعة قبل الامتحان"
                  : "Keep track of key concepts for exam review"
                : ar
                  ? `${notes.length} ملاحظة محفوظة في جهازك`
                  : `${notes.length} notes saved locally`}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2">
          {notes.length > 0 && (
            <button
              type="button"
              onClick={exportNotes}
              className="border-line bg-surface hover:bg-surface-2 text-ink rounded-[var(--radius-control)] border px-2.5 py-1 text-xs font-semibold"
              title={ar ? "تصدير الملاحظات كملف" : "Export notes as file"}
            >
              📥 {ar ? "تصدير" : "Export"}
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-label={open ? (ar ? "طي الملاحظات" : "Collapse notes") : ar ? "فتح الملاحظات" : "Open notes"}
            className="text-muted hover:text-ink p-1 text-xs font-bold"
          >
            {open ? "▲" : "▼"}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-line mt-4 space-y-4 border-t pt-3">
          {/* Note Input */}
          <form onSubmit={addNote} className="flex gap-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={ar ? "اكتب فكرة أو قانون أو ملاحظة سريعة..." : "Write a key point or formula..."}
              className="border-line bg-surface text-ink placeholder:text-muted focus:border-primary flex-1 rounded-[var(--radius-control)] border px-3 py-2 text-xs focus:outline-hidden sm:text-sm"
            />
            <button
              type="submit"
              disabled={!inputText.trim()}
              className="bg-primary hover:bg-primary-hover text-surface rounded-[var(--radius-control)] px-4 py-2 text-xs font-bold transition-colors disabled:opacity-40"
            >
              {ar ? "حفظ" : "Save"}
            </button>
          </form>

          {/* Notes List */}
          {notes.length === 0 ? (
            <p className="text-muted py-2 text-center text-xs">
              {ar ? "لا توجد ملاحظات بعد. اكتب أول نقطة للمراجعة أعلاه!" : "No notes yet. Add your first note above!"}
            </p>
          ) : (
            <ul className="space-y-2">
              {notes.map((note) => (
                <li
                  key={note.id}
                  className="bg-surface-2/60 border-line flex items-start justify-between gap-3 rounded-[var(--radius-control)] border p-2.5 text-xs sm:text-sm"
                >
                  <p className="text-ink flex-1 leading-relaxed whitespace-pre-wrap">{note.text}</p>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => copyNote(note)}
                      className="text-muted hover:text-ink p-1 text-xs"
                      title={ar ? "نسخ" : "Copy"}
                    >
                      {copiedId === note.id ? "✓" : "📋"}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteNote(note.id)}
                      className="text-muted p-1 text-xs hover:text-rose-600"
                      title={ar ? "حذف" : "Delete"}
                    >
                      ✕
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
