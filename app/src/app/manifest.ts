import type { MetadataRoute } from "next";

// Web app manifest: lets Android (and the Solana Mobile dApp Store) install the dashboard
// as an app, full screen, with the Leash icon.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Leash: on-chain spending limits for AI agents",
    short_name: "Leash",
    description:
      "Approve your AI agent's payments, set its limits and stop it, from your phone.",
    start_url: "/",
    display: "standalone",
    background_color: "#0a0c14",
    theme_color: "#0a0c14",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
