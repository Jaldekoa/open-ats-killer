import type { APIRoute } from "astro";

const PAGES = [
  { path: "/", priority: "1.0" },
  { path: "/editor/", priority: "0.8" },
  { path: "/linkedin/", priority: "0.8" },
  { path: "/match/", priority: "0.8" },
  { path: "/oferta/", priority: "0.8" },
];

export const GET: APIRoute = ({ site }) => {
  const urls = PAGES.map(
    ({ path, priority }) =>
      `  <url>\n    <loc>${new URL(path, site).href}</loc>\n    <changefreq>monthly</changefreq>\n    <priority>${priority}</priority>\n  </url>`,
  ).join("\n");
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
