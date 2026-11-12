"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string; current?: boolean };

/**
 * Phone/tablet navigation for LearnX (the sidebar and the header links only show from `lg`/`md`).
 * A menu button opens a side panel with the links and an optional footer (e.g. sign out).
 * Closes on link click, Escape, backdrop click and route change.
 */
export function MobileMenu({
  locale,
  items,
  sections = [],
  footer,
  className = "lg:hidden",
}: {
  locale: string;
  items: Item[];
  sections?: { title: string; items: Item[] }[];
  footer?: ReactNode;
  className?: string;
}) {
  const ar = locale === "ar";
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const link = (item: Item) => (
    <li key={item.href}>
      <Link
        href={item.href}
        aria-current={item.current ? "page" : undefined}
        onClick={() => setOpen(false)}
        className="flex min-h-[48px] items-center rounded-full px-5 text-sm font-bold text-purple-100 no-underline hover:bg-white/10 hover:text-white aria-[current=page]:bg-[#4c0560] aria-[current=page]:text-white"
      >
        {item.label}
      </Link>
    </li>
  );

  return (
    <div className={className}>
      <button
        type="button"
        aria-label={ar ? "افتح القائمة" : "Open menu"}
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="flex size-10 items-center justify-center rounded-full bg-[#f4f0fa] text-purple-900 hover:bg-purple-100"
      >
        <svg
          className="size-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>
      {open &&
        createPortal(
          <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label={ar ? "القائمة" : "Menu"}>
            <button
              type="button"
              aria-label={ar ? "اقفل القائمة" : "Close menu"}
              onClick={() => setOpen(false)}
              className="absolute inset-0 bg-black/40"
            />
            <nav className="absolute inset-y-0 start-0 flex w-72 max-w-[85vw] flex-col overflow-y-auto bg-gradient-to-b from-[#6b1484] via-[#610e78] to-[#510866] p-4 text-white shadow-2xl">
              <div className="mb-3 flex justify-end">
                <button
                  type="button"
                  aria-label={ar ? "اقفل القائمة" : "Close menu"}
                  onClick={() => setOpen(false)}
                  className="flex size-10 items-center justify-center rounded-full hover:bg-white/10"
                >
                  ✕
                </button>
              </div>
              <ul className="flex flex-col gap-1.5">{items.map(link)}</ul>
              {sections.map((s) => (
                <div key={s.title} className="mt-5 border-t border-purple-400/20 pt-4">
                  <p className="px-5 pb-2 text-[11px] font-extrabold tracking-wider text-purple-300 uppercase">
                    {s.title}
                  </p>
                  <ul className="flex flex-col gap-1.5">{s.items.map(link)}</ul>
                </div>
              ))}
              {footer && <div className="mt-auto border-t border-purple-400/20 pt-4">{footer}</div>}
            </nav>
          </div>,
          document.body,
        )}
    </div>
  );
}
