import { getCollection } from "astro:content";

import { rank } from "./api";

export interface Page {
  description?: string;
  href: string;
  title: string;
}
export interface Group {
  /** The drawing it has in `dot-icon.astro`. */
  icon: string;
  name: string;
  pages: Page[];
}

/** Every guide in reading order: the menu and "next" follow it. */
const GUIDES: [name: string, icon: string, ids: string[]][] = [
  ["Start", "start", ["install", "reverse-proxy", "upgrade", "backup"]],
  ["Share", "share", ["share", "encryption", "requests", "collaborate"]],
  ["Tools", "tools", ["terminal", "api"]],
  ["People", "people", ["users", "sign-in", "limits"]],
  [
    "Run the server",
    "server",
    ["storage", "email", "webhooks", "scanning", "appearance"],
  ],
  ["Reference", "reference", ["settings", "server-cli"]],
];

/** Where each note from the repository's `docs/` goes. */
const POLICIES = new Set(["privacy", "content-policy"]);

export function titleOf(body = "", id = ""): string {
  return (
    /^# (?<title>.+)$/mu.exec(body)?.groups?.title?.replaceAll("`", "") ?? id
  );
}

export async function getMenu(): Promise<Group[]> {
  const [entries, internals, api] = await Promise.all([
    getCollection("guides"),
    getCollection("internals"),
    getCollection("api"),
  ]);
  const guides = new Map(
    entries.map((entry) => [entry.id, entry.data] as const)
  );
  const notes = internals
    .filter(({ id }) => id !== "readme")
    .map(({ body, id }) => ({
      href: `/docs/internals/${id}`,
      id,
      title: titleOf(body, id),
    }));
  const named = new Set(GUIDES.flatMap((group) => group[2]));
  for (const id of guides.keys()) {
    if (!named.has(id)) {
      throw new Error(`The guide "${id}" is missing from the menu in docs.ts`);
    }
  }
  const groups = GUIDES.map(([name, icon, ids]) => ({
    icon,
    name,
    pages: ids.map((id) => {
      const guide = guides.get(id);
      if (!guide) {
        throw new Error(
          `docs.ts lists the guide "${id}", which does not exist`
        );
      }
      return {
        description: guide.description,
        href: `/docs/${id}`,
        title: guide.title,
      };
    }),
  }));
  return [
    ...groups,
    {
      icon: "api",
      name: "API reference",
      pages: api
        .toSorted((a, b) => rank(a.id) - rank(b.id))
        .map(({ data, id }) => ({
          href: `/docs/api/${id}`,
          title: data.title,
        })),
    },
    {
      icon: "inside",
      name: "How it works inside",
      pages: notes.filter(({ id }) => !POLICIES.has(id)),
    },
    {
      icon: "policies",
      name: "Policies",
      pages: notes.filter(({ id }) => POLICIES.has(id)),
    },
  ];
}
