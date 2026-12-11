import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Football Teams",
    short_name: "Football",
    description: "Rate players and make fair, balanced football teams.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#09090b",
    theme_color: "#09090b",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Make teams", url: "/teams", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Matches", url: "/matches", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
