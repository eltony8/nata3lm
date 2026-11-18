import type { ThemeManifest } from "../contracts";

export const manifest: ThemeManifest = {
  id: "waha",
  name: { ar: "واحة", en: "Waha" },
  description: {
    ar: "خلفية نعناعي هادية، بانرات خضرا غامقة بحواف مستديرة، أزرار خضرا ولمسة ليموني وأشكال هندسية بسيطة.",
    en: "A calm mint page, deep green rounded panels, green actions, a lime accent and simple geometric shapes.",
  },
  defaults: {
    primary: "#136F5F",
    secondary: "#E9F53E",
    background: "#FFFFFF",
    text: "#0B3B39",
    font: "alexandria-tajawal",
    radius: "md",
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
