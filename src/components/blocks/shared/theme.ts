/**
 * Light/dark for widgets that draw their own colors (code editor, Mermaid). The platform sets
 * `data-mode="light|dark|system"` on <html> from the active theme's options.
 */
export type Theme = "light" | "dark";

export function subscribeTheme(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-mode", "class"] });
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", cb);
  return () => {
    obs.disconnect();
    mq.removeEventListener("change", cb);
  };
}

export const getThemeSnapshot = (): Theme => {
  const mode = document.documentElement.dataset.mode;
  if (mode === "dark") return "dark";
  if (mode === "system") return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
};
export const getServerThemeSnapshot = (): Theme => "light";
