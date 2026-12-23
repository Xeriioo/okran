import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

export default defineConfig({
  integrations: [react(), sitemap()],
  markdown: {
    shikiConfig: {
      defaultColor: false,
      themes: { dark: "vesper", light: "min-light" },
    },
  },
  prefetch: { defaultStrategy: "viewport", prefetchAll: true },
  site: "https://okran.app",
  trailingSlash: "never",
  build: { format: "file" },
  vite: { plugins: [tailwindcss()] },
});
