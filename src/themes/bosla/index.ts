import type { ThemeModule } from "../contracts";
import { manifest } from "./manifest";
import { AppShell } from "./components/AppShell";
import { AuthLayout } from "./components/AuthLayout";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { InfoPage } from "./components/InfoPage";
import { TrackList } from "./components/TrackList";

const theme: ThemeModule = {
  manifest,
  slots: { Header, Hero, TrackList, Footer, InfoPage, AuthLayout, AppShell },
};
export default theme;
