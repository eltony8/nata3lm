import type { ThemeManifest } from "../contracts";

export const manifest: ThemeManifest = {
  id: "console",
  name: { ar: "كونسول", en: "Console" },
  description: {
    ar: "تصميم تطبيق عصري بأسلوب لوحة التحكم: قايمة جانبية بنفسجية فخمة، عناصر كبسولية، وبطاقات إحصائية متقدمة.",
    en: "Modern LMS app-like console theme with royal purple sidebar navigation, pill controls, and rich dashboard cards.",
  },
  defaults: {
    primary: "#70007C",
    secondary: "#E11D48",
    background: "#F8F6FB",
    text: "#1E1B2E",
    font: "alexandria-tajawal",
    radius: "xl",
    buttonStyle: "pill",
    headerStyle: "sidebar",
    footerStyle: "minimal",
    cardStyle: "row",
    mode: "light",
  },
  headerStyles: ["sidebar"],
  footerStyles: ["minimal"],
  cardStyles: ["row"],
};
