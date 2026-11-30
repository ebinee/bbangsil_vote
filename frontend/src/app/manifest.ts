import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "동아리 투표",
    short_name: "투표",
    description: "동아리용 투표(설문) 시스템",
    start_url: "/",
    display: "standalone",
    background_color: "#fafafa",
    theme_color: "#4338ca",
    icons: [
      { src: "/icon-192", sizes: "192x192", type: "image/png" },
      { src: "/icon-512", sizes: "512x512", type: "image/png" },
      { src: "/icon-512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
