"use client";
import { useEffect, useRef } from "react";
import { Button } from "@/components/blocks/shared/Button";

/** Native <dialog>: focus is trapped and Esc cancels, for free. */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal?.();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      className="bg-surface text-ink border-line m-auto w-[min(92vw,420px)] rounded-3xl border p-5 shadow-2xl backdrop:bg-black/50"
    >
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="text-muted mt-2">{body}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onCancel}>
          إلغاء
        </Button>
        <Button size="sm" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
