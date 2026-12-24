import { EXAMPLE_HOST } from "./host";

/** One call as every language has to write it. */
export interface Request {
  /** The JSON body. Any other type sends a file, or a form. */
  body: unknown;
  headers: string[][];
  method: string;
  path: string;
  query: string[][];
  /** Whether it takes an API key. */
  signed: boolean;
  type?: string;
}

/** The file is the one the address names, if it does. */
const fileOf = ({ query }: Request) =>
  query.find(([name]) => name === "filename")?.[1] ?? "holiday.jpg";
const FORM = "application/x-www-form-urlencoded";
const FORM_BODY = "logout_token=TOKEN";
const JSON_TYPE = "application/json";

const address = ({ path, query }: Request) => {
  const filled = path.replaceAll(/\{(?<name>\w+)\}/gu, (_, name: string) =>
    name.toUpperCase()
  );
  const search = new URLSearchParams(query).toString();
  return `https://${EXAMPLE_HOST}${filled}${search && `?${search}`}`;
};
const headersOf = ({ headers, type }: Request) => [
  ...(type ? [["Content-Type", type]] : []),
  ...headers,
];
const indent = (code: string, by: string) => code.replaceAll("\n", `\n${by}`);

function curl(request: Request): string {
  const { body, method, signed, type } = request;
  // Named only where curl would not choose it by itself
  const flag = { GET: "", HEAD: " -I" }[method] ?? ` -X ${method}`;
  const lines = [`curl${flag} "${address(request)}"`];
  if (signed) {
    lines.push('-H "Authorization: Bearer $OKRAN_TOKEN"');
  }
  for (const [name, value] of headersOf(request)) {
    lines.push(`-H "${name}: ${value}"`);
  }
  if (type === JSON_TYPE) {
    const text = JSON.stringify(body, null, 2);
    lines.push(`-d '${text.replaceAll("'", String.raw`'\''`)}'`);
  } else if (type === FORM) {
    lines.push(`-d "${FORM_BODY}"`);
  } else if (type) {
    lines.push(`--data-binary @${fileOf(request)}`);
  }
  return lines.join(" \\\n  ");
}

function javascript(request: Request): string {
  const { body, method, signed, type } = request;
  const headers = [
    ...(signed
      ? [`Authorization: \`Bearer \${process.env.OKRAN_TOKEN}\`,`]
      : []),
    ...headersOf(request).map(([name, value]) => `"${name}": "${value}",`),
  ];
  const lines = method === "GET" ? [] : [`method: "${method}",`];
  if (headers.length > 0) {
    lines.push(`headers: {\n  ${headers.join("\n  ")}\n},`);
  }
  if (type === JSON_TYPE) {
    lines.push(`body: JSON.stringify(${JSON.stringify(body, null, 2)}),`);
  } else if (type === FORM) {
    lines.push(`body: "${FORM_BODY}",`);
  } else if (type) {
    lines.push("body: file,");
  }
  const options = lines.map((line) => `  ${indent(line, "  ")}`).join("\n");
  const url = `"${address(request)}"`;
  return options
    ? `const response = await fetch(${url}, {\n${options}\n});`
    : `const response = await fetch(${url});`;
}

/** JSON as Python writes it. */
const pythonValue = (value: unknown) =>
  JSON.stringify(value, null, 4).replaceAll(
    /(?<before>^|[[:,]\s*|\n\s*)(?<word>true|false|null)(?=\s*(?:[,\]}]|$))/gu,
    (_, before: string, word: string) =>
      before + { false: "False", null: "None", true: "True" }[word]
  );

function python(request: Request): string {
  const { body, method, signed, type } = request;
  const headers = [
    ...(signed
      ? [`"Authorization": f"Bearer {os.environ['OKRAN_TOKEN']}",`]
      : []),
    ...headersOf(request)
      .filter(([, value]) => value !== JSON_TYPE)
      .map(([name, value]) => `"${name}": "${value}",`),
  ];
  const lines = [`"${address(request)}",`];
  if (headers.length > 0) {
    lines.push(`headers={\n    ${headers.join("\n    ")}\n},`);
  }
  if (type === JSON_TYPE) {
    lines.push(`json=${pythonValue(body)},`);
  } else if (type === FORM) {
    lines.push(`data="${FORM_BODY}",`);
  } else if (type) {
    lines.push(`data=open("${fileOf(request)}", "rb"),`);
  }
  const parts = lines.map((line) => `    ${indent(line, "    ")}`).join("\n");
  return `${signed ? "import os\n" : ""}import requests\n\nresponse = requests.${method.toLowerCase()}(\n${parts}\n)`;
}

function go(request: Request): string {
  const { body, method, signed, type } = request;
  const check = "if err != nil {\n\tlog.Fatal(err)\n}";
  const lines: string[] = [];
  let sent = "nil";
  if (type === JSON_TYPE) {
    lines.push(
      `body := strings.NewReader(\`${JSON.stringify(body, null, 2)}\`)`
    );
    sent = "body";
  } else if (type === FORM) {
    lines.push(`body := strings.NewReader("${FORM_BODY}")`);
    sent = "body";
  } else if (type) {
    lines.push(`body, err := os.Open("${fileOf(request)}")`, check);
    sent = "body";
  }
  lines.push(
    `request, err := http.NewRequest("${method}", "${address(request)}", ${sent})`,
    check
  );
  if (signed) {
    lines.push(
      'request.Header.Set("Authorization", "Bearer "+os.Getenv("OKRAN_TOKEN"))'
    );
  }
  for (const [name, value] of headersOf(request)) {
    lines.push(`request.Header.Set("${name}", "${value}")`);
  }
  lines.push(
    "",
    "response, err := http.DefaultClient.Do(request)",
    check,
    "defer response.Body.Close()"
  );
  return lines.join("\n");
}

/** JSON as PHP writes it. */
function phpValue(value: unknown, by = ""): string {
  if (typeof value === "string") {
    return `"${value.replaceAll(/["$\\]/gu, String.raw`\$&`)}"`;
  }
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  const inner = `${by}    `;
  const items = Array.isArray(value)
    ? value.map((item) => phpValue(item, inner))
    : Object.entries(value).map(
        ([key, item]) => `"${key}" => ${phpValue(item, inner)}`
      );
  return items.length > 0
    ? `[\n${items.map((item) => `${inner}${item},`).join("\n")}\n${by}]`
    : "[]";
}

function php(request: Request): string {
  const { body, method, signed, type } = request;
  const headers = [
    ...(signed ? ['"Authorization: Bearer " . getenv("OKRAN_TOKEN"),'] : []),
    ...headersOf(request).map(([name, value]) => `"${name}: ${value}",`),
  ];
  const lines = ["CURLOPT_RETURNTRANSFER => true,"];
  if (method === "HEAD") {
    lines.push("CURLOPT_NOBODY => true,", "CURLOPT_HEADER => true,");
  } else if (method !== "GET") {
    lines.push(`CURLOPT_CUSTOMREQUEST => "${method}",`);
  }
  if (headers.length > 0) {
    lines.push(`CURLOPT_HTTPHEADER => [\n    ${headers.join("\n    ")}\n],`);
  }
  if (type === JSON_TYPE) {
    lines.push(`CURLOPT_POSTFIELDS => json_encode(${phpValue(body)}),`);
  } else if (type === FORM) {
    lines.push(`CURLOPT_POSTFIELDS => "${FORM_BODY}",`);
  } else if (type) {
    lines.push(
      `CURLOPT_POSTFIELDS => file_get_contents("${fileOf(request)}"),`
    );
  }
  const options = lines.map((line) => `    ${indent(line, "    ")}`).join("\n");
  return `<?php\n$curl = curl_init("${address(request)}");\ncurl_setopt_array($curl, [\n${options}\n]);\n$answer = curl_exec($curl);`;
}

/** In the order of the tabs. The first one is what `tabs()` knows them by. */
export const LANGUAGES = [
  { id: "sh", name: "curl", write: curl },
  { id: "js", name: "JavaScript", write: javascript },
  { id: "python", name: "Python", write: python },
  { id: "go", name: "Go", write: go },
  { id: "php", name: "PHP", write: php },
];
