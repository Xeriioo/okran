import { getCollection } from "astro:content";

export interface Page {
  href: string;
  title: string;
}
export interface Group {
  name: string;
  pages: Page[];
}

/** Every guide in reading order: the menu and "next" follow it. */
const GUIDES: [string, string[]][] = [
  ["Start", ["install", "reverse-proxy", "upgrade", "backup"]],
  ["Share", ["share", "encryption", "requests", "collaborate"]],
  ["Tools", ["terminal", "extension", "api"]],
  ["People", ["users", "sign-in", "limits"]],
  [
    "Run the server",
    ["storage", "email", "webhooks", "scanning", "appearance"],
  ],
  ["Reference", ["settings", "server-cli"]],
];

/** Where each note from the repository's `docs/` goes. */
const POLICIES = new Set(["privacy", "content-policy"]);

export function titleOf(body = "", id = ""): string {
  return (
    /^# (?<title>.+)$/mu.exec(body)?.groups?.title?.replaceAll("`", "") ?? id
  );
}

export async function getMenu(): Promise<Group[]> {
  const [entries, internals] = await Promise.all([
    getCollection("guides"),
    getCollection("internals"),
  ]);
  const guides = new Map(
    entries.map((entry) => [entry.id, entry.data.title] as const)
  );
  const notes = internals
    .filter(({ id }) => id !== "readme")
    .map(({ body, id }) => ({
      href: `/docs/internals/${id}`,
      id,
      title: titleOf(body, id),
    }));
  const named = new Set(GUIDES.flatMap(([, ids]) => ids));
  for (const id of guides.keys()) {
    if (!named.has(id)) {
      throw new Error(`The guide "${id}" is missing from the menu in docs.ts`);
    }
  }
  const groups = GUIDES.map(([name, ids]) => ({
    name,
    pages: ids.map((id) => {
      const title = guides.get(id);
      if (!title) {
        throw new Error(
          `docs.ts lists the guide "${id}", which does not exist`
        );
      }
      return { href: `/docs/${id}`, title };
    }),
  }));
  return [
    ...groups,
    {
      name: "How it works inside",
      pages: notes.filter(({ id }) => !POLICIES.has(id)),
    },
    {
      name: "Policies",
      pages: notes.filter(({ id }) => POLICIES.has(id)),
    },
  ];
}
