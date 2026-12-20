import type { APIRoute } from "astro";

export const GET: APIRoute = () =>
  new Response(
    JSON.stringify(
      {
        name: "Open ATS Killer",
        short_name: "ATS Killer",
        description: "Analiza, puntúa y mejora tu CV con la IA que elijas.",
        lang: "es",
        start_url: "/",
        display: "standalone",
        background_color: "#eef1f6",
        theme_color: "#0b1f3d",
        icons: [
          { src: "/favicon.svg", sizes: "any", type: "image/svg+xml" },
          { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
        ],
      },
      null,
      2,
    ),
    { headers: { "Content-Type": "application/manifest+json" } },
  );
