import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { defineCollection } from "astro:content";

import { apiSchema, openapi } from "./lib/api";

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

/** Every call the server answers, from the description it is tested against. */
const api = defineCollection({
  loader: openapi("../../openapi.json"),
  schema: apiSchema,
});

export const collections = { api, guides, internals };
