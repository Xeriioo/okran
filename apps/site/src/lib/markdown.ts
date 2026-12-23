import type { ShikiConfig } from "astro";
import { defineHastPlugin, defineMdastPlugin } from "satteri";
import type { HastContent } from "satteri";

import { EXAMPLE_HOST } from "./host";

/**
 * What the guides get on top of plain Markdown, so that they stay readable as
 * they are on GitHub:
 *
 * - a fence with `title="compose.yml"` shows the name of the file;
 * - fences with `tab="Docker"` one after the other become tabs, and the choice
 *   is kept from page to page;
 * - `okran-server` commands get such tabs by themselves, as each kind of
 *   installation runs them in its own way;
 * - `share.example.com` becomes the reader's own address once they give it;
 * - in a table of settings, each row has its own link and knows the name of its
 *   environment variable.
 */

type Transformer = NonNullable<ShikiConfig["transformers"]>[number];
type Element = Extract<HastContent, { type: "element" }>;

const TITLE = /\btitle="(?<value>[^"]+)"/u;
const TAB = /\btab="(?<value>[^"]+)"/u;
const SETTING = /^\.?[a-z][a-z0-9_]*(?:\.[a-z0-9_]+)*$/u;

/** Carries what a fence says after its language over to its `<pre>`. */
export const fenceDetails: Transformer = {
  name: "fence-details",
  pre(node) {
    const meta = this.options.meta?.__raw ?? "";
    const title = TITLE.exec(meta)?.groups?.value;
    const tab = TAB.exec(meta)?.groups?.value;
    if (title) {
      node.properties.dataTitle = title;
    }
    if (tab) {
      node.properties.dataTab = tab;
    }
  },
};

/** How each installation runs a server command. */
const SETUPS: [name: string, prefix: string][] = [
  ["Docker", "docker exec -it okran "],
  ["Compose", "docker compose exec okran "],
  ["Binary", ""],
];

export const serverCommands = defineMdastPlugin({
  code(node, ctx) {
    const lines = node.value.split("\n");
    if (
      node.lang !== "sh" ||
      node.meta ||
      !lines.every((line) => line.startsWith("okran-server "))
    ) {
      return;
    }
    ctx.replaceNode(
      node,
      SETUPS.map(([name, prefix]) => ({
        lang: "sh",
        meta: `tab="${name}"`,
        type: "code" as const,
        value: lines.map((line) => prefix + line).join("\n"),
      }))
    );
  },
  name: "server-commands",
});

const element = (
  tagName: string,
  properties: Element["properties"],
  children: HastContent[] = []
): Element => ({ children, properties, tagName, type: "element" }) as Element;
const text = (value: string): HastContent => ({ type: "text", value });
const isElement = (node: unknown, tagName: string): node is Element =>
  (node as Element).type === "element" && (node as Element).tagName === tagName;
const read = (node: Element, name: string) => {
  const value = node.properties?.[name];
  return typeof value === "string" ? value : undefined;
};
const attribute = (node: Element, name: "Tab" | "Title") =>
  read(node, `data${name}`) ?? read(node, `data-${name.toLowerCase()}`);

function frame(pre: Element, extra: Element["properties"] = {}): Element {
  const title = attribute(pre, "Title");
  return element("figure", { className: ["code"], ...extra }, [
    ...(title ? [element("figcaption", {}, [text(title)])] : []),
    pre,
    element(
      "button",
      { ariaLabel: "Copy", className: ["copy"], type: "button" },
      []
    ),
  ]);
}

function tabs(blocks: Element[]): Element {
  const names = blocks.map((block) => attribute(block, "Tab") ?? "");
  // Ways to install and languages are two choices, each kept on its own
  const code = names.includes("curl");
  return element(
    "div",
    { className: ["tabs"], dataChoice: code ? "language" : "setup" },
    [
      element(
        "div",
        {
          ariaLabel: code ? "Language" : "How Okran is installed",
          role: "tablist",
        },
        names.map((name, index) =>
          element(
            "button",
            {
              ariaSelected: index === 0 ? "true" : "false",
              dataTab: name,
              role: "tab",
              tabIndex: index === 0 ? 0 : -1,
              type: "button",
            },
            [text(name)]
          )
        )
      ),
      ...blocks.map((block, index) =>
        frame(block, {
          ariaLabel: names[index],
          dataTab: names[index],
          ...(index > 0 && { hidden: true }),
          role: "tabpanel",
        })
      ),
    ]
  );
}

/** Frames every block of code, and joins neighbouring ones that are tabs. */
export const codeFrames = () => {
  const done = new WeakSet();
  return defineHastPlugin({
    element: {
      filter: ["pre"],
      visit(node, ctx) {
        const parent = ctx.parent(node);
        if (!("children" in parent) || done.has(parent)) {
          return;
        }
        done.add(parent);
        const children: HastContent[] = [];
        let open: Element[] = [];
        const close = () => {
          if (open.length > 0) {
            children.push(tabs(open));
            open = [];
          }
        };
        for (const child of parent.children as HastContent[]) {
          if (isElement(child, "pre")) {
            if (attribute(child, "Tab")) {
              open.push(child);
            } else {
              close();
              children.push(frame(child));
            }
          } else if (
            open.length === 0 ||
            (child as { type: string }).type !== "text" ||
            (child as { value: string }).value.trim()
          ) {
            close();
            children.push(child);
          }
        }
        close();
        ctx.setField(parent, "children", children);
      },
    },
    name: "code-frames",
  });
};

/** `> **Note.** …` is a callout, named by its first word. */
export const callouts = defineHastPlugin({
  element: {
    filter: ["blockquote"],
    visit(node, ctx) {
      const kind = /^\s*(?<kind>Note|Tip|Warning)\./u.exec(
        ctx.textContent(node)
      )?.groups?.kind;
      if (kind) {
        ctx.setProperty(node, "className", ["callout"]);
        ctx.setProperty(node, "dataKind", kind.toLowerCase());
      }
    },
  },
  name: "callouts",
});

/** The page shows its title itself; the notes also open with theirs. */
export const ownTitle = defineHastPlugin({
  element: {
    filter: ["h1"],
    visit(node, ctx) {
      ctx.removeNode(node);
    },
  },
  name: "own-title",
});

/** Marks the made-up address, for the reader to put theirs. */
export const exampleHost = defineHastPlugin({
  name: "example-host",
  text(node, ctx) {
    if (!node.value.includes(EXAMPLE_HOST)) {
      return;
    }
    const parts = node.value.split(EXAMPLE_HOST);
    ctx.replaceNode(
      node,
      parts.flatMap((part, index) => [
        ...(index > 0
          ? [element("span", { className: ["host"] }, [text(EXAMPLE_HOST)])]
          : []),
        ...(part ? [text(part)] : []),
      ])
    );
  },
});

/** `share.max_uses` is `OKRAN_SHARE__MAX_USES`; `.window_secs` its ending. */
export const variableOf = (setting: string) =>
  `${setting.startsWith(".") ? "" : "OKRAN_"}${setting.replaceAll(".", "__").toUpperCase()}`;

/** Gives each row of a table of settings a link and its variable's name. */
export const settingRows = defineHastPlugin({
  element: {
    filter: ["tr"],
    visit(node, ctx) {
      const table = ctx.parent(ctx.parent(node));
      const first = node.children.find((child) => isElement(child, "td"));
      if (
        !first ||
        !table ||
        !ctx.textContent(table).trimStart().startsWith("Name")
      ) {
        return;
      }
      const codes = first.children.filter((child) => isElement(child, "code"));
      const names = codes.map((code) => ctx.textContent(code));
      const [id] = names;
      if (!(id?.includes(".") && names.every((name) => SETTING.test(name)))) {
        return;
      }
      ctx.setProperty(node, "id", id);
      ctx.setProperty(node, "className", ["setting"]);
      ctx.setField(first, "children", [
        element(
          "a",
          { href: `#${id}` },
          names.flatMap((name) => [
            element("code", { className: ["by-name"] }, [text(name)]),
            element(
              "code",
              { className: ["by-variable"] },
              // A long name breaks between its words, not inside one
              variableOf(name)
                .split(/(?<=_)(?=[^_])/u)
                .flatMap((word) => [text(word), element("wbr", {})])
            ),
          ])
        ),
      ]);
    },
  },
  name: "setting-rows",
});

/** A link on each heading, for sharing the section. */
export const headingLinks = defineHastPlugin({
  element: {
    filter: ["h2", "h3", "h4"],
    visit(node, ctx) {
      const { id } = node.properties;
      if (typeof id === "string") {
        ctx.appendChild(
          node,
          element("a", {
            ariaLabel: "Link to this section",
            className: ["anchor"],
            href: `#${id}`,
          })
        );
      }
    },
  },
  name: "heading-links",
});
