import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";

const SITE_URL = process.env.SITE_URL || "https://open-ats-killer.jaldekoa.workers.dev";

export default defineConfig({
  site: SITE_URL,
  integrations: [react()],
  prefetch: { prefetchAll: true, defaultStrategy: "hover" },
  vite: {
    plugins: [tailwindcss()],
    server: {
      port: 4321,
      proxy: {
        "/api": "http://127.0.0.1:8000",
      },
    },
  },
});
