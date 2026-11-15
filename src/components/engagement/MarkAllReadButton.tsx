"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { markNotificationsRead } from "@/server/modules/engagement/controller/engagement.controller";

export function MarkAllReadButton({ locale }: { locale: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      className="border-line text-ink min-h-[40px] rounded-[var(--radius-control)] border px-3 text-sm font-bold disabled:opacity-50"
      onClick={async () => {
        setBusy(true);
        await markNotificationsRead();
        setBusy(false);
        router.refresh();
      }}
    >
      {locale === "ar" ? "علّم الكل كمقروء" : "Mark all as read"}
    </button>
  );
}
