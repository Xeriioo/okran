import type { APIRoute } from "astro";

import { getMenu } from "@/lib/docs";

/** The documentation's index for a program: https://llmstxt.org */
export const GET: APIRoute = async ({ site }) => {
  const menu = await getMenu();
  const groups = menu.map(
    ({ name, pages }) =>
      `## ${name}\n\n${pages
        .map(
          ({ description, href, title }) =>
            `- [${title}](${new URL(`${href}.md`, site)})${description ? `: ${description}` : ""}`
        )
        .join("\n")}`
  );
  return new Response(
    `# Okran\n\n> Self-hosted file sharing: one server with its web app, a command line and an HTTP API.\n\n${groups.join("\n\n")}\n`
  );
};
