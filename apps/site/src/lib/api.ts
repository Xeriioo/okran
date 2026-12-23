import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import type { Loader } from "astro/loaders";
import { z } from "astro/zod";

/**
 * The API reference, read from the `openapi.json` CI keeps in step with the
 * server. One entry per group of calls, everything already in HTML.
 */

const field = z.object({
  description: z.string(),
  name: z.string(),
  required: z.boolean(),
  type: z.string(),
});
const operation = z.object({
  about: z.string(),
  access: z.string(),
  answer: z.string().optional(),
  body: z.array(field),
  description: z.string(),
  example: z.string(),
  id: z.string(),
  method: z.string(),
  parameters: z.array(field.extend({ place: z.string() })),
  path: z.string(),
  responses: z.array(z.object({ description: z.string(), status: z.string() })),
  title: z.string(),
});
export const apiSchema = z.object({
  description: z.string(),
  operations: z.array(operation),
  title: z.string(),
});
export type Operation = z.infer<typeof operation>;
export type Field = z.infer<typeof field>;

interface Schema {
  $ref?: string;
  additionalProperties?: Schema | boolean;
  allOf?: Schema[];
  description?: string;
  enum?: unknown[];
  example?: unknown;
  format?: string;
  items?: Schema;
  oneOf?: Schema[];
  properties?: Record<string, Schema>;
  required?: string[];
  type?: string | string[];
}
interface Content {
  content?: Record<string, { example?: unknown; schema?: Schema }>;
  description?: string;
}
interface Call {
  description?: string;
  operationId: string;
  parameters?: {
    description?: string;
    example?: unknown;
    in: string;
    name: string;
    required?: boolean;
    schema?: Schema;
  }[];
  requestBody?: Content;
  responses: Record<string, Content>;
  security?: Record<string, unknown>[];
  summary: string;
  tags: string[];
}
interface Description {
  components: { schemas: Record<string, Schema> };
  paths: Record<string, Record<string, Call>>;
  tags: { description: string; name: string }[];
}

/** The order of the menu, and names for readers. The rest follows, as is. */
const GROUPS: Record<string, { description?: string; title: string }> = {
  shares: { title: "Shares" },
  uploads: {
    description: "Sending a large file in pieces, and resuming it",
    title: "Resumable uploads",
  },
  requests: { title: "File requests" },
  webhooks: { title: "Webhooks" },
  tokens: { title: "API keys" },
  auth: { title: "Accounts and sign-in" },
  sessions: { title: "Sessions" },
  preferences: { title: "Preferences" },
  admin: { title: "Administration" },
  system: { title: "Health and capabilities" },
  speed: { description: "Measuring a connection", title: "Speed test" },
};
/** Names for the calls whose `operationId` says too little on its own. */
const NAMES: Record<string, string> = {
  begin_totp: "Set up an authenticator app",
  callback: "Provider callback",
  capabilities: "Capabilities",
  confirm_totp: "Confirm the authenticator app",
  decide_share: "Approve a share",
  disable_totp: "Turn two-step verification off",
  health: "Health check",
  identities: "List linked providers",
  link: "Link a provider",
  login: "Sign in",
  login_code: "Finish a two-step sign-in",
  logout: "Sign out",
  manage_share: "Describe a share to its owner",
  mfa_status: "Two-step verification status",
  provider: "List sign-in providers",
  pwned_range: "Look up breached passwords",
  register: "Create an account",
  revoke: "Revoke token",
  session: "Current session",
  start: "Start a provider sign-in",
  unlink: "Unlink a provider",
};
const nameOf = (id: string) => {
  const words = id.replace(/^admin_/u, "").replaceAll("_", " ");
  return (
    NAMES[id] ??
    (words.charAt(0).toUpperCase() + words.slice(1))
      .replace(/\b(?:mfa|oidc|url)\b/u, (word) => word.toUpperCase())
      .replace(" any ", " ")
  );
};
const VERBS = ["POST", "GET", "HEAD", "PUT", "PATCH", "DELETE"];
const ORDER = Object.keys(GROUPS);
export const rank = (id: string) =>
  ORDER.includes(id) ? ORDER.indexOf(id) : ORDER.length;

/** A plausible text for a field whose schema gives no example. */
const textFor = (name: string) => {
  if (name.endsWith("_at")) {
    return "2026-12-23T09:00:00Z";
  }
  return name === "id" ? "01K1ZQK9V8QF5S3T4M2N6P7R8S" : "...";
};

const escape = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
/** One paragraph of a Rust doc comment. Only `code` needs marking up. */
const inline = (value = "") =>
  escape(value.split("\n\n")[0]?.replaceAll("\n", " ") ?? "")
    .replaceAll(/\[(?<code>`[^`]+`)\](?:\([^)]*\))?/gu, "$<code>")
    .replaceAll(/`(?<code>[^`]+)`/gu, "<code>$<code></code>");
/** The responses are listed on their own, so the prose about them goes. */
const prose = (value = "") =>
  value
    .replace(/(?:^|\n)# Errors\n[\s\S]*?(?=\n# |$)/u, "")
    .replaceAll(/\[(?<code>`[^`]+`)\](?!\()/gu, "$<code>")
    // Under the name of the call, which is a second level heading
    .replaceAll(/^#(?= )/gmu, "###")
    .trim();

function reader(schemas: Record<string, Schema>) {
  const resolve = (schema: Schema): Schema => {
    const [only] = schema.allOf ?? [];
    const target = schema.$ref ?? only?.$ref;
    const found = target && schemas[target.split("/").at(-1) ?? ""];
    return found
      ? { ...found, description: schema.description ?? found.description }
      : schema;
  };
  const typeOf = (from: Schema | undefined): string => {
    if (!from) {
      return "any";
    }
    const schema = resolve(from);
    if (schema.enum) {
      return schema.enum.map((value) => JSON.stringify(value)).join(" | ");
    }
    if (schema.oneOf) {
      return [...new Set(schema.oneOf.map(typeOf))].join(" | ");
    }
    const names = [schema.type ?? "object"].flat();
    return names
      .map((name) => (name === "array" ? `${typeOf(schema.items)}[]` : name))
      .join(" | ");
  };
  const sample = (from: Schema | undefined, depth = 0, name = ""): unknown => {
    if (!from) {
      return null;
    }
    const schema = resolve(from);
    if (from.example !== undefined || schema.example !== undefined) {
      return from.example ?? schema.example;
    }
    if (schema.enum) {
      return schema.enum[0];
    }
    if (schema.oneOf?.[0]) {
      return sample(
        schema.oneOf.find((option) => option.type !== "null"),
        depth,
        name
      );
    }
    const types = new Set([schema.type ?? "object"].flat());
    // An optional value without an example is most often absent
    if (types.has("null")) {
      return null;
    }
    if (types.has("array")) {
      return depth > 3 ? [] : [sample(schema.items, depth + 1, name)];
    }
    if (types.has("object")) {
      return Object.fromEntries(
        depth > 3
          ? []
          : Object.entries(schema.properties ?? {}).map(([key, value]) => [
              key,
              sample(value, depth + 1, key),
            ])
      );
    }
    if (types.has("boolean")) {
      return false;
    }
    return types.has("string") ? textFor(name) : 0;
  };
  const fields = (from: Schema | undefined): Field[] => {
    const schema = from ? resolve(from) : {};
    return Object.entries(schema.properties ?? {}).map(([name, value]) => ({
      description: inline(value.description ?? resolve(value).description),
      name,
      required: schema.required?.includes(name) ?? false,
      type: typeOf(value),
    }));
  };
  return { fields, sample, typeOf };
}

function accessOf(security: Call["security"]): string {
  const ways = new Set((security ?? [{}]).flatMap((way) => Object.keys(way)));
  const open = !security || security.some((way) => !Object.keys(way).length);
  if (ways.has("bearer")) {
    return open ? "API key optional" : "API key";
  }
  return ways.has("session") ? "Browser session" : "Open";
}

/** How curl is told of the method, where it is not by name. */
const FLAGS: Record<string, string> = { GET: "", HEAD: " -I" };

function curlOf(
  method: string,
  path: string,
  call: Call,
  body: unknown
): string {
  const [type] = Object.keys(call.requestBody?.content ?? {});
  const lines = [
    `curl${FLAGS[method] ?? ` -X ${method}`} https://share.example.com${path.replaceAll(/\{(?<name>\w+)\}/gu, (_, name: string) => name.toUpperCase())}`,
  ];
  if (accessOf(call.security).startsWith("API key")) {
    lines.push('-H "Authorization: Bearer $OKRAN_TOKEN"');
  }
  if (type === "application/json") {
    lines.push(
      '-H "Content-Type: application/json"',
      `-d '${JSON.stringify(body, null, 2).replaceAll("'", String.raw`'\''`)}'`
    );
  } else if (type === "application/x-www-form-urlencoded") {
    lines.push('-d "logout_token=TOKEN"');
  } else if (type) {
    lines.push(`-H "Content-Type: ${type}"`, "--data-binary @FILE");
  }
  return lines.join(" \\\n  ");
}

/** What the examples in code have in common. */
function requestOf(path: string, call: Call) {
  const [type] = Object.keys(call.requestBody?.content ?? {});
  return {
    address: `https://share.example.com${path.replaceAll(/\{(?<name>\w+)\}/gu, (_, name: string) => name.toUpperCase())}`,
    signed: accessOf(call.security).startsWith("API key"),
    type,
  };
}
const indent = (code: string, by: number) =>
  code.replaceAll("\n", `\n${" ".repeat(by)}`);

function scriptOf(
  method: string,
  path: string,
  call: Call,
  body: unknown
): string {
  const { address, signed, type } = requestOf(path, call);
  const headers = [
    ...(signed
      ? [`Authorization: \`Bearer \${process.env.OKRAN_TOKEN}\`,`]
      : []),
    ...(type ? [`"Content-Type": "${type}",`] : []),
  ];
  const lines = [
    ...(method === "GET" ? [] : [`method: "${method}",`]),
    ...(headers.length > 0
      ? [`headers: {\n    ${headers.join("\n    ")}\n  },`]
      : []),
  ];
  if (type === "application/json") {
    lines.push(
      `body: JSON.stringify(${indent(JSON.stringify(body, null, 2), 2)}),`
    );
  } else if (type === "application/x-www-form-urlencoded") {
    lines.push('body: "logout_token=TOKEN",');
  } else if (type) {
    lines.push("body: file,");
  }
  return `const response = await fetch(\n  "${address}"${lines.length > 0 ? `,\n  {\n    ${lines.map((line) => indent(line, 2)).join("\n    ")}\n  }` : ""}\n);`;
}

/** JSON as Python writes it. */
const literal = (value: unknown) =>
  JSON.stringify(value, null, 4).replaceAll(
    /(?<before>^|[[:,]\s*|\n\s*)(?<word>true|false|null)(?=\s*(?:[,\]}]|$))/gu,
    (_, before: string, word: string) =>
      before + { false: "False", null: "None", true: "True" }[word]
  );

function pythonOf(
  method: string,
  path: string,
  call: Call,
  body: unknown
): string {
  const { address, signed, type } = requestOf(path, call);
  const lines = [`"${address}",`];
  const headers = [
    ...(signed
      ? [`"Authorization": f"Bearer {os.environ['OKRAN_TOKEN']}",`]
      : []),
    ...(type && type !== "application/json"
      ? [`"Content-Type": "${type}",`]
      : []),
  ];
  if (headers.length > 0) {
    lines.push(`headers={\n        ${headers.join("\n        ")}\n    },`);
  }
  if (type === "application/json") {
    lines.push(`json=${indent(literal(body), 4)},`);
  } else if (type === "application/x-www-form-urlencoded") {
    lines.push('data="logout_token=TOKEN",');
  } else if (type) {
    lines.push('data=open("FILE", "rb"),');
  }
  return `${signed ? "import os\n" : ""}import requests\n\nresponse = requests.${method.toLowerCase()}(\n    ${lines.join("\n    ")}\n)`;
}

const fence = (language: string, code: string) =>
  `\`\`\`${language}\n${code}\n\`\`\``;

type Render = (markdown: string) => Promise<string>;

async function describe(
  render: Render,
  { sample, fields, typeOf }: ReturnType<typeof reader>,
  [path, verb, call]: [path: string, verb: string, call: Call]
): Promise<Operation> {
  const method = verb.toUpperCase();
  const body = call.requestBody?.content?.["application/json"]?.schema;
  const [successful, success] =
    Object.entries(call.responses).find(([code]) => code.startsWith("2")) ?? [];
  const schema = success?.content?.["application/json"]?.schema;
  const good = schema && JSON.stringify(sample(schema), null, 2);
  const [description, example, answer] = await Promise.all([
    render(prose(call.description)),
    render(
      [
        ["sh", "curl", curlOf],
        ["js", "JavaScript", scriptOf],
        ["python", "Python", pythonOf],
      ]
        .map(([language, name, write]) =>
          fence(
            `${language as string} tab="${name as string}"`,
            (write as typeof curlOf)(method, path, call, sample(body))
          )
        )
        .join("\n\n")
    ),
    good && good !== "{}"
      ? render(fence(`json title="Response ${successful}"`, good))
      : undefined,
  ]);
  return {
    about: inline(call.summary),
    access: accessOf(call.security),
    answer,
    body: fields(body),
    description,
    example,
    id: call.operationId.replaceAll("_", "-"),
    method,
    parameters: (call.parameters ?? []).map((parameter) => ({
      description: inline(parameter.description),
      name: parameter.name,
      place: parameter.in,
      required: parameter.required ?? false,
      type: typeOf(parameter.schema),
    })),
    path,
    responses: Object.entries(call.responses).map(([status, response]) => ({
      description: inline(response.description),
      status,
    })),
    title: nameOf(call.operationId),
  };
}

/** What the group is named after comes first, then its parts. */
function arrange(id: string, operations: Operation[]): Operation[] {
  const own = ({ path }: Operation) =>
    path.startsWith(`/api/v1/${id}`) ? 0 : 1;
  return operations.toSorted(
    (a, b) =>
      own(a) - own(b) ||
      (a.path === b.path
        ? VERBS.indexOf(a.method) - VERBS.indexOf(b.method)
        : a.path.localeCompare(b.path, "en"))
  );
}

export function openapi(file: string): Loader {
  return {
    async load({ config, parseData, renderMarkdown, store, watcher }) {
      const url = new URL(file, config.root);
      const render: Render = async (markdown) => {
        const { html } = await renderMarkdown(markdown);
        return html;
      };
      const fill = async () => {
        const source = JSON.parse(await readFile(url, "utf-8")) as Description;
        const read = reader(source.components.schemas);
        const calls = Object.entries(source.paths).flatMap(([path, verbs]) =>
          Object.entries(verbs).map(
            ([verb, call]) => [path, verb, call] as [string, string, Call]
          )
        );
        const groups = Map.groupBy(calls, (call) => call[2].tags[0] ?? "other");
        const entries = await Promise.all(
          [...groups].map(async ([id, own]) => {
            const operations = await Promise.all(
              own.map((call) => describe(render, read, call))
            );
            const tag = source.tags.find(({ name }) => name === id);
            const about = GROUPS[id]?.description ?? tag?.description ?? id;
            const data = await parseData({
              data: {
                description: `${about}.`,
                operations: arrange(id, operations),
                title: GROUPS[id]?.title ?? id,
              },
              id,
            });
            return { data, id };
          })
        );
        store.clear();
        for (const entry of entries) {
          store.set(entry);
        }
      };
      await fill();
      watcher?.add(fileURLToPath(url));
      watcher?.on("change", async (changed) => {
        if (changed === fileURLToPath(url)) {
          await fill();
        }
      });
    },
    name: "openapi",
  };
}
