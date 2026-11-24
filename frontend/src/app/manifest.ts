import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "نتعلم · منصة التعليم الجامعي والقدرات والتحصيلي",
    short_name: "نتعلم",
    description: "شرح محاضراتك وتدريب على امتحانك لمواد جامعتك والقدرات والتحصيلي",
    start_url: "/ar",
    scope: "/",
    display: "standalone",
    background_color: "#0f3d33",
    theme_color: "#0f3d33",
    orientation: "portrait",
    lang: "ar",
    dir: "rtl",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon.svg",
        sizes: "512x512",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
