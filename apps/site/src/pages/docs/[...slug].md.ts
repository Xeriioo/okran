import type { APIRoute, InferGetStaticPropsType } from "astro";
import { getCollection } from "astro:content";

import type { Field, Operation } from "@/lib/api";

/** Each page as it was written, for a reader that is a program. */
export async function getStaticPaths() {
  const [guides, notes, api] = await Promise.all([
    getCollection("guides"),
    getCollection("internals", ({ id }) => id !== "readme"),
    getCollection("api"),
  ]);
  return [
    ...guides.map(({ body = "", data, id }) => ({
      params: { slug: id },
      props: {
        text: `# ${data.title}\n\n${data.description}\n\n${body}`,
      },
    })),
    ...notes.map(({ body = "", id }) => ({
      params: { slug: `internals/${id}` },
      props: { text: body },
    })),
    ...api.flatMap(({ data, id }) =>
      data.operations.map((call) => ({
        params: { slug: `api/${id}/${call.id}` },
        props: { text: write(call).replace(/^## /u, "# ") },
      }))
    ),
    ...api.map(({ data, id }) => ({
      params: { slug: `api/${id}` },
      props: {
        text: [
          `# ${data.title}`,
          data.description,
          ...data.operations.map(write),
        ].join("\n\n"),
      },
    })),
  ];
}

const plain = (html: string) =>
  html
    .replaceAll(/<\/?code>/gu, "`")
    .replaceAll(/<[^>]+>/gu, "")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");

function write(call: Operation): string {
  const list = (fields: Field[], by = ""): string[] =>
    fields.flatMap(
      ({ children, choices, description, name, required, type }) => [
        [
          `${by}- \`${name}\` (${type}${required ? ", required" : ""})`,
          plain(description),
          choices && `One of: ${choices.join(", ")}.`,
        ]
          .filter(Boolean)
          .join(" "),
        ...list(children ?? [], `${by}  `),
      ]
    );
  return [
    `## ${call.title}`,
    `\`${call.method} ${call.path}\` (${call.access})`,
    plain(call.about),
    ...(call.parameters.length > 0
      ? [`Parameters:\n\n${list(call.parameters).join("\n")}`]
      : []),
    ...(call.body.length > 0 ? [`Body:\n\n${list(call.body).join("\n")}`] : []),
    `Responses:\n\n${call.answers
      .flatMap(({ description, fields, status }) => [
        `- ${status}: ${plain(description)}`,
        ...list(fields, "  "),
      ])
      .join("\n")}`,
  ].join("\n\n");
}

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = ({
  props,
}) => new Response(`${props.text.trim()}\n`);
