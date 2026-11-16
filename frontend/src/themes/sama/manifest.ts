import type { ThemeManifest } from "../contracts";

export const manifest: ThemeManifest = {
  id: "sama",
  name: { ar: "سما", en: "Sama" },
  description: {
    ar: "صفحات بيضاء نظيفة، شريط كحلي للواجهة والفوتر، أزرار زرقاء ولمسة صفرا. البحث عن المادة أول حاجة في الصفحة.",
    en: "Clean white pages, a deep navy band for the hero and footer, sky-blue actions and a yellow accent. Subject search comes first.",
  },
  defaults: {
    primary: "#1769C4",
    secondary: "#FFC940",
    background: "#FFFFFF",
    text: "#0F2A44",
    font: "alexandria-tajawal",
    radius: "lg",
    buttonStyle: "solid",
    headerStyle: "bar",
    footerStyle: "columns",
    cardStyle: "cover",
    mode: "light",
  },
  headerStyles: ["bar"],
  footerStyles: ["columns"],
  cardStyles: ["cover"],
};
