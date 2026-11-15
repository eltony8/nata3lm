import type { ThemeManifest } from "../contracts";

export const manifest: ThemeManifest = {
  id: "market",
  name: { ar: "ماركت", en: "Market" },
  description: {
    ar: "متجر تعليمي كثيف: قوايم فئات بارزة، كروت منظمة، وتجربة تصفح سريعة للشراء.",
    en: "Dense educational marketplace: prominent category rows, compact cards, and fast purchase-oriented browsing.",
  },
  defaults: {
    primary: "#047857",
    secondary: "#EA580C",
    background: "#F4F6F3",
    text: "#0F1B15",
    font: "alexandria-tajawal",
    radius: "sm",
    buttonStyle: "solid",
    headerStyle: "two-row",
    footerStyle: "columns",
    cardStyle: "dense",
    mode: "light",
  },
  headerStyles: ["two-row", "bar"],
  footerStyles: ["columns", "simple"],
  cardStyles: ["dense", "outlined"],
};
