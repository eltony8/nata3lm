import type { ThemeModule } from "../contracts";
import { manifest } from "./manifest";
import { AppShell } from "./components/AppShell";
import { AuthLayout } from "./components/AuthLayout";
import { CatalogHeader } from "./components/CatalogHeader";
import { CourseCard } from "./components/CourseCard";
import { CourseGrid } from "./components/CourseGrid";
import { CourseLanding } from "./components/CourseLanding";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { InfoPage } from "./components/InfoPage";
import { LessonLayout } from "./components/LessonLayout";
import { TrackList } from "./components/TrackList";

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
