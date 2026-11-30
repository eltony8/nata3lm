import type { ComponentType, ReactNode } from "react";
import type { Locale } from "@shared/i18n";
import type { Dictionary } from "@/i18n/dictionaries";
import type { ThemeOptions } from "@shared/theme-options";

/**
 * Slot contracts: every theme renders the same props. Pages fetch data and pass these props;
 * a theme only decides how they look. Add a slot here first, then implement it in every theme
 * (or let it fall back to the default theme's component).
 */
export type SlotBase = { locale: Locale; dict: Dictionary; options: ThemeOptions };

export type NavLink = { href: string; label: string; current?: boolean };

export type FilterChip = {
  label: string;
  href: string;
  active?: boolean;
};

export type CourseCardData = {
  id: string;
  slug: string;
  kind: "university_subject" | "track_course" | "general" | string;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  code?: string | null;
  color: string;
  termLabel?: string | null;
  lessonCount: number;
  hasFreePreview: boolean;
  branchIds: string[];
  /** Optional extras (themes show what they have room for). */
  teacher?: { name: string; image: string | null } | null;
  priceHalalas?: number | null;
  oldPriceHalalas?: number | null;
  installments?: boolean;
  universityNameAr?: string | null;
  universityNameEn?: string | null;
};

export type HeaderProps = SlotBase & {
  links: NavLink[];
  /** Same page in the other language. */
  alternateHref: string;
  signInHref: string;
  userSlot?: ReactNode;
};

export type HeroProps = SlotBase & { primaryHref: string; secondaryHref: string };

export type TrackItem = { id: string; title: string; text: string; href: string };
export type TrackListProps = SlotBase & { title: string; items: TrackItem[] };

export type FooterProps = SlotBase & { links: NavLink[]; year: number };

export type InfoSection = { id: string; heading: string; paragraphs: string[]; bullets?: string[] };
export type FaqItem = { id: string; question: string; answer: string };
export type InfoPageProps = SlotBase & {
  title: string;
  intro: string;
  /** Shown as "آخر تحديث" / "Last updated". Optional (About has none). */
  updated?: string;
  sections: InfoSection[];
  faq?: FaqItem[];
};

export type AuthLayoutProps = SlotBase & {
  title: string;
  subtitle?: string;
  children: ReactNode;
};

export type AppShellProps = SlotBase & {
  user: { name: string; email: string };
  nav: NavLink[];
  isAdmin: boolean;
  /** Capabilities the signed-in user holds; themes use it only to hide links they cannot open. */
  capabilities?: readonly string[];
  children: ReactNode;
};

export type CourseCardProps = SlotBase & {
  course: CourseCardData;
  href?: string;
};

export type CourseGridProps = SlotBase & {
  courses: CourseCardData[];
  emptyMessage?: string;
};

export type CatalogHeaderProps = SlotBase & {
  title: string;
  subtitle?: string;
  breadcrumbs?: NavLink[];
  filterChips?: FilterChip[];
};

export type CourseLandingProps = SlotBase & {
  header: ReactNode;
  outline: ReactNode;
  cta: ReactNode;
  children?: ReactNode;
};

export type LessonLayoutProps = SlotBase & {
  outline: ReactNode;
  prevHref?: string | null;
  nextHref?: string | null;
  prevLocked?: boolean;
  nextLocked?: boolean;
  courseHref: string;
  courseTitle: string;
  children: ReactNode;
};

export type ThemeSlots = {
  Header: ComponentType<HeaderProps>;
  Hero: ComponentType<HeroProps>;
  TrackList: ComponentType<TrackListProps>;
  Footer: ComponentType<FooterProps>;
  InfoPage: ComponentType<InfoPageProps>;
  AuthLayout: ComponentType<AuthLayoutProps>;
  AppShell: ComponentType<AppShellProps>;
  CourseCard: ComponentType<CourseCardProps>;
  CourseGrid: ComponentType<CourseGridProps>;
  CatalogHeader: ComponentType<CatalogHeaderProps>;
  CourseLanding: ComponentType<CourseLandingProps>;
  LessonLayout: ComponentType<LessonLayoutProps>;
};

export type ThemeManifest = {
  id: string;
  name: { ar: string; en: string };
  description: { ar: string; en: string };
  /** Theme defaults; the admin's overrides are merged on top. */
  defaults: ThemeOptions;
  headerStyles: string[];
  footerStyles: string[];
  cardStyles: string[];
};

export type ThemeModule = { manifest: ThemeManifest; slots: Partial<ThemeSlots> };
