import { satteri, satteriHeadingIdsPlugin } from "@astrojs/markdown-satteri";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

import {
  callouts,
  codeFrames,
  exampleHost,
  fenceDetails,
  headingLinks,
  ownTitle,
  serverCommands,
  settingRows,
} from "./src/lib/markdown";

export default defineConfig({
  integrations: [react(), sitemap()],
  markdown: {
    processor: satteri({
      mdastPlugins: [serverCommands],
      hastPlugins: [
        ownTitle,
        callouts,
        exampleHost,
        settingRows,
        satteriHeadingIdsPlugin(),
        headingLinks,
        codeFrames,
      ],
    }),
    shikiConfig: { theme: "css-variables", transformers: [fenceDetails] },
  },
  prefetch: { defaultStrategy: "viewport", prefetchAll: true },
  site: "https://okran.app",
  trailingSlash: "never",
  build: { format: "file" },
  vite: { plugins: [tailwindcss()] },
});
