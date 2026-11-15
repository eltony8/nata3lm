import type { ThemeManifest } from "../contracts";

export const manifest: ThemeManifest = {
  id: "bosla",
  name: { ar: "بوصلة", en: "Bosla" },
  description: {
    ar: "مخطط وإشارة: خلفية مربعات زي ورق الرسم الهندسي، ومسار التقدم هو العنصر الأساسي.",
    en: "Blueprint and signal: a drafting-grid backdrop with the learning path as the signature element.",
  },
  defaults: {
    primary: "#4338CA",
    secondary: "#22D3EE",
    background: "#F5F7FB",
    text: "#101828",
    font: "alexandria-tajawal",
    radius: "lg",
    buttonStyle: "solid",
    headerStyle: "bar",
    footerStyle: "columns",
    cardStyle: "outlined",
    mode: "light",
  },
  headerStyles: ["bar"],
  footerStyles: ["columns"],
  cardStyles: ["outlined"],
};
