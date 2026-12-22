import { useTheme } from "@tessera/ui/components/theme-provider";
import { useEffect, useState } from "react";

const MAX_PREVIEW_BYTES = 200_000;
/** Languages without a shiki grammar of their own borrow a similar one's highlighting. */
const HIGHLIGHT_ALIASES: Record<string, string> = { svg: "xml" };

export type TextContent =
  | { status: "loading" }
  | { status: "too-large" }
  | { status: "error" }
  | { status: "ready"; code: string; html: string };

/**
 * Fetches and highlights a text share. Held by the ticket rather than the
 * preview, since the stub's Copy button needs the text as well.
 */
export function useTextContent({
  language,
  sizeBytes,
  url,
}: {
  language?: string | null;
  sizeBytes?: number | null;
  /** Unset until there is a ticket to fetch with. */
  url?: string;
}): TextContent {
  const { resolvedTheme } = useTheme();
  const tooLarge = (sizeBytes ?? 0) > MAX_PREVIEW_BYTES;
  const [state, setState] = useState<TextContent>({ status: "loading" });

  useEffect(() => {
    if (tooLarge || !url) {
      return;
    }

    const controller = new AbortController();
    const theme = resolvedTheme === "dark" ? "dark-plus" : "light-plus";

    (async () => {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) {
          throw new Error(response.statusText);
        }
        const code = await response.text();
        const lang = language || "plaintext";
        const html = await highlight(
          code,
          HIGHLIGHT_ALIASES[lang] ?? lang,
          theme
        );
        setState({ code, html, status: "ready" });
      } catch {
        if (!controller.signal.aborted) {
          setState({ status: "error" });
        }
      }
    })();

    return () => controller.abort();
  }, [url, language, resolvedTheme, tooLarge]);

  return tooLarge ? { status: "too-large" } : state;
}

async function highlight(code: string, language: string, theme: string) {
  const { codeToHtml } = await import("@/lib/shiki");
  try {
    return await codeToHtml(code, { lang: language, theme });
  } catch {
    return await codeToHtml(code, { lang: "text", theme });
  }
}
