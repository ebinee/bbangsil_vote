import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "빵실빵실",
    short_name: "빵실빵실",
    description: "빵실빵실 투표 시스템",
    start_url: "/",
    display: "standalone",
    background_color: "#f3e0bf",
    theme_color: "#fbf5e8",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
