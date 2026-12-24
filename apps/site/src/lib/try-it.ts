/** Makes the call of the page for real, against the demo or the reader's server. */
import { DEMO } from "./site";

/** The part of an answer worth showing. The rest is counted. */
const SHOWN = 200_000;
/** What a server needs before this page may read its answers. */
const CORS = `OKRAN_SERVER__CORS_ALLOWED_ORIGINS='["${location.origin}"]'`;
const KEPT = "docs-try";

const find = <T extends HTMLElement>(selector: string) =>
  document.querySelector<T>(selector) as T;

const dialog = find<HTMLDialogElement>("#try");
const form = find<HTMLFormElement>("#try-form");
const host = find<HTMLInputElement>("#try-host");
const key = document.querySelector<HTMLInputElement>("#try-key");
const body = document.querySelector<HTMLTextAreaElement>("#try-body");
const file = document.querySelector<HTMLInputElement>("#try-file");
const wrong = find("#try-wrong");
const status = find("#try-status");
const output = find("#try-output");
const headers = find<HTMLDetailsElement>("#try-headers");
const fields = [
  ...form.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-name]"),
];
const { content, group = "", path = "", verb: method = "GET" } = form.dataset;

/**
 * What one call answers and the next one asks for, such as the code of the
 * share just made. For this tab only, as an API key is.
 */
const kept = JSON.parse(sessionStorage.getItem(KEPT) ?? "{}") as Record<
  string,
  string
>;
const keep = (values: Record<string, unknown>) => {
  for (const [name, value] of Object.entries(values)) {
    if (typeof value === "string" && value) {
      kept[name] = value;
    }
  }
  sessionStorage.setItem(KEPT, JSON.stringify(kept));
};
// Only what names a thing made here: an old filter would be a surprise
const nameOf = (name = "") =>
  /^(?:code|id|X-.+)$/u.test(name) ? `${group}.${name}` : undefined;

const isOwn = () => new FormData(form).get("server") === "own";
const origin = () => {
  if (!isOwn()) {
    return DEMO;
  }
  const address = host.value.trim().replace(/\/+$/u, "");
  return /^https?:\/\//u.test(address)
    ? address
    : `https://${address || host.placeholder}`;
};
const target = () => {
  const query = new URLSearchParams();
  let filled = path;
  for (const { dataset, value } of fields) {
    const text = value.trim();
    if (dataset.place === "path" && text) {
      filled = filled.replace(`{${dataset.name}}`, encodeURIComponent(text));
    } else if (dataset.place === "query" && text) {
      query.set(dataset.name ?? "", text);
    }
  }
  return `${origin()}${filled}${query.size > 0 ? `?${query}` : ""}`;
};
const refresh = () => {
  const own = isOwn();
  for (const part of form.querySelectorAll<HTMLElement>("[data-only]")) {
    part.hidden = (part.dataset.only === "own") !== own;
  }
  find("#try-address").textContent = target();
};

/** Colours JSON as the samples beside it are. */
const paint = (text: string) => {
  const parts =
    /(?<string>"(?:\\.|[^"\\])*")(?<colon>\s*:)?|\b(?<word>true|false|null)\b|(?<number>-?\d[\d.eE+-]*)/gu;
  const nodes: (Node | string)[] = [];
  let at = 0;
  for (const match of text.matchAll(parts)) {
    const { colon, string } = match.groups ?? {};
    const piece = document.createElement("span");
    const kind = string ? "string" : "value";
    piece.className = colon ? "name" : kind;
    piece.textContent = string ?? match[0];
    nodes.push(text.slice(at, match.index), piece, colon ?? "");
    at = match.index + match[0].length;
  }
  nodes.push(text.slice(at));
  output.replaceChildren(...nodes);
};
const say = (...lines: string[]) => {
  output.replaceChildren(
    ...lines.map((line, index) => {
      const text = document.createElement(index % 2 ? "code" : "p");
      text.textContent = line;
      return text;
    })
  );
};
const sizeOf = (bytes: number) =>
  bytes < 1000 ? `${bytes} B` : `${(bytes / 1000).toFixed(1)} KB`;

/** The line above the answer, and its headers. */
function announce(answer: Response, took: string) {
  const [line, facts] = status.querySelectorAll("strong, span");
  status.hidden = false;
  status.dataset.kind = answer.ok ? "good" : "bad";
  headers.hidden = false;
  if (line && facts) {
    line.textContent = `${answer.status} ${answer.statusText}`.trim();
    facts.textContent = took;
  }
  const list = headers.querySelector("pre");
  if (list) {
    list.textContent = [...answer.headers]
      .map(([name, value]) => `${name}: ${value}`)
      .join("\n");
  }
  return facts;
}

/** Read as it comes: events never end, and a download can be large. */
async function read(answer: Response, type: string) {
  const readable = /json|text|xml/u.test(type);
  const live = type.includes("event-stream");
  const decoder = new TextDecoder();
  const reader = answer.body?.getReader();
  let bytes = 0;
  let text = "";
  let chunk = await reader?.read();
  while (chunk && !chunk.done) {
    bytes += chunk.value.length;
    if (readable && text.length < SHOWN) {
      text += decoder.decode(chunk.value, { stream: true });
    }
    if (live) {
      output.textContent = text;
    }
    // One chunk after the other is the point
    // oxlint-disable-next-line no-await-in-loop
    chunk = await reader?.read();
  }
  return { bytes, text: readable ? text : undefined };
}

async function show(answer: Response, started: number) {
  const type = answer.headers.get("content-type") ?? "";
  const took = `${Math.round(performance.now() - started)} ms`;
  const facts = announce(answer, took);
  const { bytes, text } = await read(answer, type);
  if (facts) {
    facts.textContent = `${took}, ${sizeOf(bytes)}`;
  }
  if (bytes === 0) {
    say("The answer has no body.");
  } else if (text === undefined) {
    say(`${sizeOf(bytes)} of ${type || "unnamed content"}.`);
  } else if (type.startsWith("application/json") && bytes < SHOWN) {
    const parsed = JSON.parse(text) as unknown;
    paint(JSON.stringify(parsed, null, 2));
    if (answer.ok && parsed && typeof parsed === "object") {
      learn(parsed as Record<string, unknown>);
    }
  } else {
    output.textContent = text.slice(0, SHOWN);
  }
}

/** Keeps what the other calls of this group need. */
function learn(answer: Record<string, unknown>) {
  if (group === "uploads") {
    keep({ "uploads.id": answer.id, "uploads.X-Upload-Token": answer.token });
  }
  if (method === "POST" && typeof answer.code === "string") {
    keep({
      [`${group}.X-Share-Management-Token`]: answer.management_token,
      [`${group}.code`]: answer.code,
    });
    const link = status.querySelector("a");
    if (link && typeof answer.path === "string") {
      link.href = `${origin()}${answer.path}`;
      link.hidden = false;
    }
  }
}

let running: AbortController | null = null;
/** Where the answer is under the form, not beside it. */
const stacked = matchMedia("(width < 48rem)");
const send = form.querySelector<HTMLButtonElement>(".send");
const label = send?.querySelector("span");

/** What stops the call from being sent, and the field to blame. */
function problem(): [text: string, at: HTMLElement] | undefined {
  if (isOwn() && !host.value.trim()) {
    return ["Give the address of your server.", host];
  }
  const empty = fields.find((field) => field.required && !field.value.trim());
  if (empty) {
    return [`${empty.dataset.name} is required.`, empty];
  }
  if (content === "application/json" && body) {
    try {
      JSON.parse(body.value);
    } catch (error) {
      return [`The body is not JSON: ${(error as Error).message}`, body];
    }
  }
  return undefined;
}

/** The headers of the call. What names a thing made here is kept too. */
function prepared() {
  const sent = new Headers();
  const names: Record<string, string> = { key: key?.value.trim() ?? "" };
  // The key is for the reader's server: the demo never sees it
  if (names.key && isOwn()) {
    sent.set("Authorization", `Bearer ${names.key}`);
  }
  if (content) {
    sent.set("Content-Type", content);
  }
  for (const { dataset, value } of fields) {
    const text = value.trim();
    if (dataset.place === "header" && text) {
      sent.set(dataset.name ?? "", text);
    }
    const name = nameOf(dataset.name);
    if (name) {
      names[name] = text;
    }
  }
  keep(names);
  return sent;
}

/** Why there is no answer to show. */
function explain(error: unknown) {
  if ((error as Error).name === "AbortError") {
    // Events already on the screen stay there
    if (status.hidden) {
      say("Stopped before the answer came.");
    }
  } else if (isOwn()) {
    say(
      "Your server did not answer this page. Check the address, that it is https, and that the server lets this site call it:",
      CORS,
      "It takes Okran 1.2.0 or newer, and a restart."
    );
  } else {
    say("The demo did not answer. Try again in a minute.");
  }
}

const busy = (on: boolean) => {
  send?.toggleAttribute("data-busy", on);
  if (label) {
    label.textContent = on ? "Stop" : "Send";
  }
};

async function call() {
  const found = problem();
  wrong.textContent = found?.[0] ?? "";
  if (found) {
    // Beside the field to blame: the end of a long form is out of sight
    found[1].closest(".try-field, .try-body")?.after(wrong);
    found[1].focus();
    return;
  }
  const started = performance.now();
  running = new AbortController();
  busy(true);
  status.hidden = true;
  headers.hidden = true;
  status.querySelector("a")?.toggleAttribute("hidden", true);
  say("Waiting for the answer.");
  if (stacked.matches) {
    output.closest("section")?.scrollIntoView({ block: "start" });
  }
  try {
    const answer = await fetch(target(), {
      body: content ? (file?.files?.[0] ?? body?.value) : undefined,
      credentials: "omit",
      headers: prepared(),
      method,
      signal: running.signal,
    });
    await show(answer, started);
  } catch (error) {
    explain(error);
  }
  running = null;
  busy(false);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (running) {
    running.abort();
  } else {
    call();
  }
});
form.addEventListener("input", refresh);
form.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !running) {
    event.preventDefault();
    call();
  }
});
file?.addEventListener("change", () => {
  const [picked] = file.files ?? [];
  const name = file.nextElementSibling;
  if (name) {
    name.textContent = picked?.name ?? "Send a file instead";
  }
  body?.toggleAttribute("disabled", Boolean(picked));
  const filename = fields.find(({ dataset }) => dataset.name === "filename");
  if (picked && filename) {
    filename.value = picked.name;
  }
  refresh();
});

find("#open-try").addEventListener("click", () => {
  host.value ||= localStorage.getItem("docs-host") ?? "";
  if (key) {
    key.value ||= kept.key ?? "";
  }
  for (const field of fields) {
    field.value ||= kept[nameOf(field.dataset.name) ?? ""] ?? "";
  }
  refresh();
  dialog.showModal();
});
find("#close-try").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) {
    dialog.close();
  }
});
dialog.addEventListener("close", () => running?.abort());
