import type { ThemeModule } from "../contracts";
import { manifest } from "./manifest";
import { AppShell } from "./components/AppShell";
import { AuthLayout } from "./components/AuthLayout";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { TrackList } from "./components/TrackList";

const theme: ThemeModule = { manifest, slots: { Header, Hero, TrackList, Footer, AuthLayout, AppShell } };
export default theme;
