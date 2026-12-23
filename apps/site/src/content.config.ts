import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { defineCollection } from "astro:content";

/** Guides, written for whoever installs, runs or uses Okran. */
const guides = defineCollection({
  loader: glob({ base: "./src/content/docs", pattern: "**/*.md" }),
  schema: z.object({
    /** One sentence, shown under the title and in search results. */
    description: z.string(),
    title: z.string(),
  }),
});

/** The notes on how Okran works inside, straight from the repository's `docs/`. */
const internals = defineCollection({
  loader: glob({ base: "../../docs", pattern: "*.md" }),
});

export const collections = { guides, internals };
