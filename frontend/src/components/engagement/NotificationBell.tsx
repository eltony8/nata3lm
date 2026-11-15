"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { listNotifications, markNotificationsRead } from "@/server/modules/engagement/controller/engagement.controller";

type Item = {
  id: number;
  kind: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  link: string | null;
  readAt: Date | string | null;
  createdAt: Date | string;
};

const POLL_MS = 60_000;

function ago(d: Date | string, ar: boolean) {
  const m = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60_000));
  if (m < 1) return ar ? "دلوقتي" : "now";
  if (m < 60) return ar ? `من ${m} دقيقة` : `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return ar ? `من ${h} ساعة` : `${h} h ago`;
  const d2 = Math.round(h / 24);
  return ar ? `من ${d2} يوم` : `${d2} d ago`;
}

/**
 * Notification bell (FR-093) for every theme's app header. Loads on the client (the shells
 * stay static), refreshes every minute and when the tab comes back. Links get the locale prefix.
 */
export function NotificationBell({ locale, className = "" }: { locale: string; className?: string }) {
  const ar = locale === "ar";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [unread, setUnread] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const res = await listNotifications({});
    if (res.ok) {
      setItems(res.data.items as Item[]);
      setUnread(res.data.unread);
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const id = setInterval(load, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const go = async (n: Item) => {
    setOpen(false);
    if (!n.readAt) {
      setUnread((u) => Math.max(0, u - 1));
      setItems((list) => list.map((x) => (x.id === n.id ? { ...x, readAt: new Date() } : x)));
      await markNotificationsRead([n.id]);
    }
    router.push(`/${locale}${n.link ?? "/app/notifications"}`);
  };

  const label = ar ? `الإشعارات${unread ? `: ${unread} جديد` : ""}` : `Notifications${unread ? `: ${unread} new` : ""}`;

  return (
    <div ref={panelRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => {
          setOpen((o) => !o);
          if (!open) void load();
        }}
        className="bg-surface-2 text-ink hover:bg-primary-soft relative flex size-10 items-center justify-center rounded-full"
      >
        <svg
          className="size-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>
        {unread > 0 && (
          <span
            data-testid="bell-count"
            className="absolute -end-0.5 -top-0.5 min-w-5 rounded-full bg-rose-600 px-1 text-center text-[11px] leading-5 font-bold text-white"
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      <span className="sr-only" aria-live="polite">
        {unread ? label : ""}
      </span>

      {open && (
        <div
          role="dialog"
          aria-label={ar ? "الإشعارات" : "Notifications"}
          className="border-line bg-surface absolute end-0 top-12 z-50 w-[min(92vw,360px)] overflow-hidden rounded-[var(--radius-card)] border shadow-xl"
        >
          <div className="border-line flex items-center justify-between border-b px-4 py-2">
            <span className="text-ink text-sm font-black">{ar ? "الإشعارات" : "Notifications"}</span>
            {unread > 0 && (
              <button
                type="button"
                className="text-primary text-xs font-bold"
                onClick={async () => {
                  setUnread(0);
                  setItems((l) => l.map((x) => ({ ...x, readAt: x.readAt ?? new Date() })));
                  await markNotificationsRead();
                }}
              >
                {ar ? "علّم الكل كمقروء" : "Mark all as read"}
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="text-muted px-4 py-8 text-center text-sm">
              {ar ? "مفيش إشعارات لسه." : "No notifications yet."}
            </p>
          ) : (
            <ul className="max-h-[60vh] overflow-y-auto">
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => go(n)}
                    className={`border-line hover:bg-surface-2 flex w-full flex-col gap-0.5 border-b px-4 py-3 text-start last:border-0 ${n.readAt ? "" : "bg-primary-soft"}`}
                  >
                    <span className="text-ink text-sm font-bold">{ar ? n.titleAr : n.titleEn}</span>
                    {(ar ? n.bodyAr : n.bodyEn) && (
                      <span className="text-muted line-clamp-2 text-xs">{ar ? n.bodyAr : n.bodyEn}</span>
                    )}
                    <span className="text-muted text-[11px]">{ago(n.createdAt, ar)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <a
            href={`/${locale}/app/notifications`}
            className="text-primary block border-t border-[var(--color-line)] px-4 py-2 text-center text-xs font-bold"
          >
            {ar ? "كل الإشعارات" : "All notifications"}
          </a>
        </div>
      )}
    </div>
  );
}
