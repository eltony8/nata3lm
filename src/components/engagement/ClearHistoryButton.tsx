"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { clearHistory } from "@/server/modules/engagement/controller/engagement.controller";

export function ClearHistoryButton({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      className="border-line text-ink min-h-[40px] rounded-[var(--radius-control)] border px-3 text-sm font-bold disabled:opacity-50"
      onClick={async () => {
        if (!window.confirm(ar ? "تمسح السجل؟ تقدمك في الدروس هيفضل زي ما هو." : "Clear history? Your progress stays."))
          return;
        setBusy(true);
        await clearHistory();
        setBusy(false);
        router.refresh();
      }}
    >
      {ar ? "امسح السجل" : "Clear history"}
    </button>
  );
}
