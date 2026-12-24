import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import type { Loader } from "astro/loaders";
import { z } from "astro/zod";

import { LANGUAGES } from "./api-examples";
import type { Request } from "./api-examples";

/**
 * The API reference, read from the `openapi.json` CI keeps in step with the
 * server. One entry per group of calls, everything already in HTML.
 */

export interface Field {
  /** The fields of the object, or of each object in the list. */
  children?: Field[];
  /** The only values it takes. */
  choices?: string[];
  description: string;
  example?: string;
  name: string;
  required: boolean;
  type: string;
}
const field: z.ZodType<Field> = z.lazy(() =>
  z.object({
    children: z.array(field).optional(),
    choices: z.array(z.string()).optional(),
    description: z.string(),
    example: z.string().optional(),
    name: z.string(),
    required: z.boolean(),
    type: z.string(),
  })
);
const answer = z.object({
  description: z.string(),
  fields: z.array(field),
  /** The body, in HTML. Absent when there is none to show. */
  sample: z.string().optional(),
  status: z.string(),
  /** The media type, where it is not JSON. */
  type: z.string().optional(),
});
const operation = z.object({
  about: z.string(),
  access: z.string(),
  answers: z.array(answer),
  body: z.array(field),
  /** What the body is sent as, and an example of it for the console. */
  content: z.object({ sample: z.string(), type: z.string() }).optional(),
  description: z.string(),
  example: z.string(),
  id: z.string(),
  method: z.string(),
  parameters: z.array(z.intersection(field, z.object({ place: z.string() }))),
  path: z.string(),
  /** The part of its group it belongs to, in the groups that are long. */
  section: z.string().optional(),
  title: z.string(),
  /** Whether a page can make the call by itself, without a signed-in browser. */
  tryable: z.boolean(),
});
export const apiSchema = z.object({
  description: z.string(),
  operations: z.array(operation),
  title: z.string(),
});
export type Operation = z.infer<typeof operation>;

interface Schema {
  $ref?: string;
  additionalProperties?: Schema | boolean;
  allOf?: Schema[];
  description?: string;
  enum?: unknown[];
  example?: unknown;
  format?: string;
  items?: Schema;
  maxLength?: number;
  minLength?: number;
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
/** The parts of the long groups, by what the address looks like. */
const SECTIONS: Record<string, [name: string, path: RegExp][]> = {
  admin: [
    ["Accounts", /\/users/u],
    ["Invites", /\/invites/u],
    ["Roles", /\/(?:roles|permissions)/u],
    ["Shares", /\/shares/u],
    ["Settings", /\/settings/u],
    ["Storage", /\/storage/u],
    ["Statistics", /\/stats/u],
    ["Audit log", /\/audit-events/u],
    ["Server log", /\/logs/u],
    ["Webhooks", /\/webhooks/u],
    ["Malware scanner", /\/scanner/u],
  ],
  auth: [
    ["Signing in", /\/auth\/(?:login|logout|session)/u],
    ["Registration", /\/auth\/register/u],
    ["Your account", /\/account(?:$|\/email)/u],
    ["Passwords", /\/auth\/(?:password|pwned)/u],
    ["Two-step sign-in", /\/account\/mfa/u],
    ["Passkeys", /passkey/u],
    ["Signing in a program", /\/auth\/device/u],
    ["Identity providers", /\/auth\/(?:oidc|providers|\{provider\})/u],
  ],
  shares: [
    ["Reviews", /\/(?:comments|review|verdict)/u],
    ["Files", /\/files/u],
    ["Sending by mail", /recipients/u],
    ["Shares", /./u],
  ],
};
/** The order they are shown in, where it is not the one they are tried in. */
const SHOWN = ["Shares", "Files", "Reviews", "Sending by mail"];
const sectionOf = (group: string, path: string) =>
  SECTIONS[group]?.find(([, pattern]) => pattern.test(path))?.[0];
const placeOf = (group: string, section = "") =>
  group === "shares"
    ? SHOWN.indexOf(section)
    : (SECTIONS[group]?.findIndex(([name]) => name === section) ?? 0);

const VERBS = ["POST", "GET", "HEAD", "PUT", "PATCH", "DELETE"];
const ORDER = Object.keys(GROUPS);
export const rank = (id: string) =>
  ORDER.includes(id) ? ORDER.indexOf(id) : ORDER.length;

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
    const target = schema.$ref && schemas[schema.$ref.split("/").at(-1) ?? ""];
    const found = target
      ? { ...target, description: schema.description ?? target.description }
      : schema;
    if (!found.allOf) {
      return found;
    }
    // A struct flattened into another: their fields are one body
    const { allOf, ...own } = found;
    const parts = allOf.map(resolve);
    return {
      ...own,
      properties: Object.assign(
        {},
        ...parts.map(({ properties }) => properties),
        own.properties
      ) as Record<string, Schema>,
      required: [own, ...parts].flatMap(({ required = [] }) => required),
      type: "object",
    };
  };
  /** What a schema that may be absent is when it is there. */
  const present = (from: Schema): Schema => {
    const schema = resolve(from);
    const option = schema.oneOf?.find(({ type }) => type !== "null");
    return option
      ? {
          ...present(option),
          description: schema.description ?? option.description,
        }
      : schema;
  };
  const typeOf = (from: Schema | undefined): string => {
    if (!from) {
      return "any";
    }
    const schema = resolve(from);
    if (schema.enum) {
      return "string";
    }
    if (schema.oneOf) {
      return [...new Set(schema.oneOf.map(typeOf))].join(" or ");
    }
    return [schema.type ?? "object"]
      .flat()
      .map((name) =>
        name === "array" ? `list of ${typeOf(schema.items)}s` : name
      )
      .join(" or ");
  };
  const sample = (from: Schema | undefined, depth = 0, name = ""): unknown => {
    if (!from) {
      return null;
    }
    if (from.example !== undefined) {
      return from.example;
    }
    const schema = present(from);
    if (schema.example !== undefined) {
      return schema.example;
    }
    if (schema.enum) {
      return schema.enum[0];
    }
    const types = new Set([schema.type ?? "object"].flat());
    // An optional value without an example is most often absent
    if (types.has("null")) {
      return null;
    }
    if (types.has("array")) {
      return depth > 4 ? [] : [sample(schema.items, depth + 1, name)];
    }
    if (types.has("object")) {
      return Object.fromEntries(
        depth > 4
          ? []
          : Object.entries(schema.properties ?? {}).map(([key, value]) => [
              key,
              sample(value, depth + 1, key),
            ])
      );
    }
    return types.has("boolean") ? false : name;
  };
  const describeField = (
    name: string,
    from: Schema,
    required: boolean,
    depth = 0
  ): Field => {
    const schema = present(from);
    const inner = schema.items ? present(schema.items) : schema;
    const example = from.example ?? schema.example;
    const children = depth < 4 ? fields(inner, depth + 1) : [];
    const choices = (schema.enum ?? inner.enum)?.map(String);
    return {
      ...(children.length > 0 && { children }),
      ...(choices && { choices }),
      ...(["number", "string"].includes(typeof example) && {
        example: String(example),
      }),
      description: inline(from.description ?? schema.description),
      name,
      required,
      type: typeOf(from),
    };
  };
  const fields = (from: Schema | undefined, depth = 0): Field[] => {
    const schema = from ? present(from) : {};
    return Object.entries(schema.properties ?? {}).map(([name, value]) =>
      describeField(
        name,
        value,
        schema.required?.includes(name) ?? false,
        depth
      )
    );
  };
  /** The fields of a body, or of each thing in it when it is a list. */
  const bodyOf = (from: Schema | undefined): Field[] => {
    const schema = from ? present(from) : {};
    return fields(schema.items ?? schema);
  };
  return { bodyOf, describeField, sample, typeOf };
}

function accessOf(security: Call["security"]): string {
  const ways = new Set((security ?? [{}]).flatMap((way) => Object.keys(way)));
  const open = !security || security.some((way) => !Object.keys(way).length);
  if (ways.has("bearer")) {
    return open ? "API key optional" : "API key";
  }
  return ways.has("session") ? "Browser session" : "Open";
}

const fence = (language: string, code: string) =>
  `\`\`\`${language}\n${code}\n\`\`\``;

type Render = (markdown: string) => Promise<string>;

async function describe(
  render: Render,
  { bodyOf, describeField, sample, typeOf }: ReturnType<typeof reader>,
  [path, verb, call]: [path: string, verb: string, call: Call]
): Promise<Operation> {
  const method = verb.toUpperCase();
  const access = accessOf(call.security);
  const [type] = Object.keys(call.requestBody?.content ?? {});
  const body = type ? call.requestBody?.content?.[type] : undefined;
  const isJson = type === "application/json";
  const example = isJson ? (body?.example ?? sample(body?.schema)) : undefined;
  const parameters = (call.parameters ?? []).map((parameter) => ({
    ...describeField(
      parameter.name,
      {
        ...parameter.schema,
        description: parameter.description,
        example: parameter.example ?? parameter.schema?.example,
      },
      parameter.required ?? false
    ),
    place: parameter.in,
    // Left out is how an optional one is absent
    type: typeOf(parameter.schema).replace(" or null", ""),
  }));
  const request: Request = {
    body: example,
    headers: parameters
      .filter(({ place, required }) => place === "header" && required)
      .map(({ example: value = "", name }) => [name, value]),
    method,
    path,
    query: parameters
      .filter(
        ({ name, place, required }) =>
          place === "query" && (required || name === "filename")
      )
      .map(({ example: value = "", name }) => [name, value]),
    signed: access.startsWith("API key"),
    type,
  };
  const [description, code, answers] = await Promise.all([
    render(prose(call.description)),
    render(
      LANGUAGES.map(({ id, name, write }) =>
        fence(`${id} tab="${name}"`, write(request))
      ).join("\n\n")
    ),
    Promise.all(
      Object.entries(call.responses).map(async ([status, response]) => {
        const [media, content] =
          Object.entries(response.content ?? {})[0] ?? [];
        const text =
          media === "application/json" &&
          JSON.stringify(content?.example ?? sample(content?.schema), null, 2);
        return {
          description: inline(response.description),
          // Every refusal has the same four, told on the page about errors
          fields: status.startsWith("2") ? bodyOf(content?.schema) : [],
          sample: text ? await render(fence("json", text)) : undefined,
          status,
          type: media === "application/json" ? undefined : media,
        };
      })
    ),
  ]);
  return {
    about: inline(call.summary),
    access,
    answers,
    body: isJson ? bodyOf(body?.schema) : [],
    content: type
      ? {
          sample: isJson ? JSON.stringify(example, null, 2) : "",
          type,
        }
      : undefined,
    description,
    example: code,
    id: call.operationId.replaceAll("_", "-"),
    method,
    parameters,
    path,
    section: sectionOf(call.tags[0] ?? "", path),
    title: nameOf(call.operationId),
    tryable:
      access !== "Browser session" &&
      !Object.keys(call.responses).some((status) => status.startsWith("3")),
  };
}

/** What the group is named after comes first, then its parts. */
function arrange(id: string, operations: Operation[]): Operation[] {
  const own = ({ path }: Operation) =>
    path.startsWith(`/api/v1/${id}`) ? 0 : 1;
  return operations.toSorted(
    (a, b) =>
      placeOf(id, a.section) - placeOf(id, b.section) ||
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
