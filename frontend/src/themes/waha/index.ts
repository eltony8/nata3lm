import type { ThemeModule } from "../contracts";
import { AppShell } from "../sama/components/AppShell";
import { AuthLayout } from "../sama/components/AuthLayout";
import { CourseGrid } from "../sama/components/CourseGrid";
import { Footer } from "../sama/components/Footer";
import { InfoPage } from "../sama/components/InfoPage";
import { LessonLayout } from "../sama/components/LessonLayout";
import { CatalogHeader } from "./components/CatalogHeader";
import { CourseCard } from "./components/CourseCard";
import { CourseLanding } from "./components/CourseLanding";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { TrackList } from "./components/TrackList";
import { manifest } from "./manifest";

/** Waha restyles the public pages; app screens share Sama's layouts and take Waha's colors from the tokens. */
const theme: ThemeModule = {
  manifest,
  slots: {
    Header,
    Hero,
    TrackList,
    Footer,
    InfoPage,
    AuthLayout,
    AppShell,
    CourseCard,
    CourseGrid,
    CatalogHeader,
    CourseLanding,
    LessonLayout,
  },
};

export default theme;
