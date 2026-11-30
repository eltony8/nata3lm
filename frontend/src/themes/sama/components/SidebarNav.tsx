"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { currentHref } from "./AppNavList";
import { getAdminNavSections } from "./admin-nav";

export interface NavItem {
  href: string;
  label: string;
  icon?: string;
}

export interface NavSection {
  title: string;
  badge?: string;
  items: NavItem[];
}

interface SidebarNavProps {
  locale: string;
  mainItems: NavItem[];
  isAdmin: boolean;
  dict: Record<string, unknown>;
  /** Only show staff links the signed-in user can actually open. */
  capabilities?: readonly string[];
  variant?: "nutrigo" | "emerald" | "purple";
}

// SVG Icons mapping for every platform screen
function NavIcon({ name }: { name: string }) {
  switch (name) {
    case "dashboard":
    case "home":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <polyline points="9 22 9 12 15 12 15 22" />
        </svg>
      );
    case "learning":
    case "courses":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      );
    case "rewards":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="8" r="7" />
          <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88" />
        </svg>
      );
    case "wallet":
    case "payments":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <line x1="2" y1="10" x2="22" y2="10" />
        </svg>
      );
    case "notifications":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
      );
    case "reports":
    case "analytics":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <line x1="18" y1="20" x2="18" y2="10" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="6" y1="20" x2="6" y2="14" />
        </svg>
      );
    case "users":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "catalog":
    case "universities":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
          <path d="M6 12v5c3 3 9 3 12 0v-5" />
        </svg>
      );
    case "reviews":
    case "check":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      );
    case "products":
    case "box":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
          <line x1="12" y1="22.08" x2="12" y2="12" />
        </svg>
      );
    case "codes":
    case "ticket":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
          <path d="M13 5v2" />
          <path d="M13 17v2" />
          <path d="M13 11v2" />
        </svg>
      );
    case "activate":
    case "key":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="7.5" cy="15.5" r="5.5" />
          <path d="m21 2-9.6 9.6" />
          <path d="m15.5 7.5 3 3L22 7l-3-3" />
        </svg>
      );
    case "broadcast":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
        </svg>
      );
    case "themes":
    case "palette":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
          <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
          <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
          <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
          <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.563-2.512 5.563-5.563C22 6.5 17.5 2 12 2z" />
        </svg>
      );
    case "audit":
    case "shield":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
    case "submissions":
    case "grading":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
          <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
          <path d="m9 14 2 2 4-4" />
        </svg>
      );
    case "support":
    case "helpdesk":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
          <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
        </svg>
      );
    case "resellers":
    case "store":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <path d="M9 22V12h6v10" />
        </svg>
      );
    case "video":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polygon points="5 3 19 12 5 21 5 3" />
        </svg>
      );
    case "questions":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      );
    case "devices":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
          <line x1="8" y1="21" x2="16" y2="21" />
          <line x1="12" y1="17" x2="12" y2="21" />
        </svg>
      );
    case "account":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      );
    case "marketing":
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
          <polyline points="17 6 23 6 23 12" />
        </svg>
      );
    case "settings":
    default:
      return (
        <svg
          className="size-4 shrink-0 transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      );
  }
}

export function SidebarNav({ locale, mainItems, isAdmin, capabilities = [], variant = "nutrigo" }: SidebarNavProps) {
  const visible = (capability?: string) => !capability || capabilities.includes(capability);
  const pathname = usePathname();
  const isAr = locale === "ar";
  const isPurple = variant === "purple";
  const isNutrigo = variant === "nutrigo";

  // Derive all active links
  const allHrefs = mainItems.map((i) => i.href);
  const activeHref = currentHref(pathname, allHrefs);

  // Auto-detect icon name from href
  const getIcon = (href: string) => {
    if (href.endsWith("/app") || href.endsWith("/admin")) return "dashboard";
    if (href.includes("/learning")) return "learning";
    if (href.includes("/rewards") || href.includes("/loyalty")) return "rewards";
    if (
      href.includes("/wallet") ||
      href.includes("/payments") ||
      href.includes("/topups") ||
      href.includes("/refunds") ||
      href.includes("/installments")
    )
      return "wallet";
    if (href.includes("/notifications")) return "notifications";
    if (href.includes("/teach/grading")) return "grading";
    if (href.includes("/teach/question-bank")) return "submissions";
    if (href.includes("/teach/packages")) return "products";
    if (href.includes("/teach/questions")) return "questions";
    if (href.endsWith("/teach") || href.includes("/teach/courses")) return "courses";
    if (href.includes("/redeem")) return "codes";
    if (href.includes("/onboarding")) return "catalog";
    if (href.includes("/devices")) return "devices";
    if (href.includes("/account")) return "account";
    if (href.includes("/marketing") || href.includes("/marketers")) return "marketing";
    if (href.includes("/users")) return "users";
    if (href.includes("/courses")) return "courses";
    if (href.includes("/catalog")) return "catalog";
    if (href.includes("/reviews") || href.includes("/revisions")) return "reviews";
    if (href.includes("/products")) return "products";
    if (href.includes("/codes") || href.includes("/coupons")) return "codes";
    if (href.includes("/activate")) return "activate";
    if (href.includes("/reports/video")) return "video";
    if (href.includes("/reports")) return "reports";
    if (href.includes("/broadcast") || href.includes("/site")) return "broadcast";
    if (href.includes("/submissions")) return "submissions";
    if (href.includes("/support")) return "support";
    if (href.includes("/resellers")) return "resellers";
    if (href.includes("/themes")) return "themes";
    if (href.includes("/audit")) return "audit";
    if (href.includes("/settings")) return "settings";
    return "dashboard";
  };

  const adminSections = getAdminNavSections(locale)
    .map((sec) => ({ ...sec, items: sec.items.filter((item) => visible(item.capability)) }))
    .filter((sec) => sec.items.length > 0);

  return (
    <div className="flex flex-col gap-5 text-xs">
      {/* 1. Student / Core Navigation Section */}
      <div>
        <p
          className={`px-3 pb-2 text-[10px] font-black tracking-wider uppercase ${
            isNutrigo ? "text-muted/80" : isPurple ? "text-purple-300/90" : "text-emerald-400/90"
          }`}
        >
          {isAdmin
            ? isAr
              ? "التدريس والحساب"
              : "Teaching & Account"
            : isAr
              ? "بوابة الطالب والتعلم"
              : "Core Learning"}
        </p>
        <ul className="flex flex-col gap-1">
          {mainItems.map((item) => {
            const isActive = item.href === activeHref || pathname === item.href;
            const iconName = item.icon || getIcon(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`group flex min-h-[42px] cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2 font-bold no-underline transition-all duration-200 ${
                    isNutrigo
                      ? isActive
                        ? "bg-lime text-lime-ink font-extrabold shadow-[0_2px_10px_rgba(184,233,89,0.35)]"
                        : "text-muted hover:bg-bg hover:text-ink"
                      : isActive
                        ? isPurple
                          ? "border-s-4 border-purple-400 bg-gradient-to-r from-purple-600/40 via-purple-500/25 to-transparent text-white shadow-[0_2px_12px_rgba(168,85,247,0.25)]"
                          : "border-s-4 border-emerald-400 bg-gradient-to-r from-emerald-600/40 via-emerald-500/25 to-transparent text-white shadow-[0_2px_12px_rgba(16,185,129,0.18)]"
                        : "text-white/75 hover:bg-white/[0.08] hover:text-white"
                  }`}
                >
                  <div
                    className={`flex size-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
                      isNutrigo
                        ? isActive
                          ? "text-lime-ink"
                          : "text-muted group-hover:text-ink"
                        : isActive
                          ? isPurple
                            ? "bg-purple-500/30 text-purple-200"
                            : "bg-emerald-500/30 text-emerald-300"
                          : isPurple
                            ? "bg-white/[0.06] text-white/70 group-hover:bg-purple-500/20 group-hover:text-purple-300"
                            : "bg-white/[0.06] text-white/70 group-hover:bg-emerald-500/20 group-hover:text-emerald-300"
                    }`}
                  >
                    <NavIcon name={iconName} />
                  </div>
                  <span className="truncate">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      {/* 2. Categorized Admin & Staff Sections */}
      {isAdmin && (
        <div className={`flex flex-col gap-4 border-t pt-4 ${isNutrigo ? "border-line" : "border-white/[0.08]"}`}>
          <div className="flex items-center justify-between px-3">
            <span
              className={`text-[11px] font-black tracking-wider uppercase ${isNutrigo ? "text-ink" : "text-amber-400"}`}
            >
              {isAr ? "لوحة الإدارة والعمليات" : "Staff & Administration"}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[9px] font-black ${
                isNutrigo ? "bg-coral-soft text-coral" : "bg-amber-500/20 text-amber-300"
              }`}
            >
              Admin
            </span>
          </div>

          {adminSections.map((sec) => (
            <div key={sec.title} className="flex flex-col gap-1">
              <p
                className={`px-3 pb-1 text-[10px] font-extrabold tracking-wider ${
                  isNutrigo ? "text-muted/75" : "text-white/50"
                }`}
              >
                {sec.title}
              </p>
              <ul className="flex flex-col gap-0.5">
                {sec.items.map((item) => {
                  const isActive =
                    pathname === item.href ||
                    (item.href !== `/${locale}/admin` && pathname.startsWith(`${item.href}/`));
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={isActive ? "page" : undefined}
                        className={`group flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-1.5 font-semibold no-underline transition-all duration-200 ${
                          isNutrigo
                            ? isActive
                              ? "bg-lime text-lime-ink font-bold shadow-[0_2px_8px_rgba(184,233,89,0.3)]"
                              : "text-muted hover:bg-bg hover:text-ink"
                            : isActive
                              ? isPurple
                                ? "border-s-3 border-purple-400 bg-purple-500/25 font-bold text-purple-200 shadow-2xs"
                                : "border-s-3 border-emerald-400 bg-emerald-500/25 font-bold text-emerald-200 shadow-2xs"
                              : "text-white/70 hover:bg-white/[0.07] hover:text-white"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div
                            className={`flex size-6 shrink-0 items-center justify-center rounded-md transition-colors ${
                              isNutrigo
                                ? isActive
                                  ? "text-lime-ink"
                                  : "text-muted group-hover:text-ink"
                                : isActive
                                  ? isPurple
                                    ? "text-purple-300"
                                    : "text-emerald-300"
                                  : isPurple
                                    ? "text-white/60 group-hover:text-purple-300"
                                    : "text-white/60 group-hover:text-emerald-300"
                            }`}
                          >
                            <NavIcon name={item.icon || getIcon(item.href)} />
                          </div>
                          <span className="truncate text-xs">{item.label}</span>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
