"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string };

/** The longest link that matches the address is the current one, so sub-pages highlight correctly. */
export function currentHref(pathname: string, hrefs: string[]) {
  const clean = pathname.replace(/\/$/, "");
  return (
    hrefs.filter((href) => clean === href || clean.startsWith(`${href}/`)).sort((a, b) => b.length - a.length)[0] ??
    null
  );
}

/** Sidebar links. The shared layout can't know the page, so the browser address decides what's active. */
export function AppNavList({ items }: { items: Item[] }) {
  const active = currentHref(
    usePathname(),
    items.map((i) => i.href),
  );
  return (
    <ul className="flex flex-col gap-2">
      {items.map((item) => (
        <li key={item.href}>
          <Link
            href={item.href}
            aria-current={item.href === active ? "page" : undefined}
            className="aria-[current=page]:border-signal flex min-h-[44px] items-center gap-3 rounded-[var(--radius-control)] border-s-4 border-transparent px-4 text-sm font-semibold text-white/80 no-underline hover:bg-white/10 hover:text-white aria-[current=page]:bg-white/10 aria-[current=page]:text-white"
          >
            <span className="truncate">{item.label}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
