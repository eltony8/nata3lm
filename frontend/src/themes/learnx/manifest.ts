import type { ThemeManifest } from "../contracts";

export const manifest: ThemeManifest = {
  id: "learnx",
  name: { ar: "ليرن إكس", en: "LearnX" },
  description: {
    ar: "واجهة بنفسجية غنية وأنيقة مع شريط تنقل منحني، بطاقات بيضاء ناعمة، ولوحات إحصائية دائرية.",
    en: "Rich royal purple identity with pill navigation, rounded cards, and circular progress rings.",
  },
  defaults: {
    primary: "#6B1D8B",
    secondary: "#06B6D4",
    background: "#F8F6FC",
    text: "#1E1035",
    font: "alexandria-tajawal",
    radius: "xl",
    buttonStyle: "pill",
    headerStyle: "bar",
    footerStyle: "columns",
    cardStyle: "elevated",
    mode: "light",
  },
  headerStyles: ["bar"],
  footerStyles: ["columns"],
  cardStyles: ["elevated"],
};
