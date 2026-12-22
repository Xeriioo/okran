import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@tessera/ui/components/tabs";
import { cn } from "@tessera/ui/lib/utils";

import { MermaidDiagram } from "@/components/mermaid/mermaid-diagram";
import { SvgImage } from "@/components/svg-image";
import * as m from "@/paraglide/messages";

import { PreviewPlaceholder } from "./file-previews/preview-placeholder";
import { useScrollFade } from "./use-scroll-fade";
import type { TextContent } from "./use-text-content";

/** Languages that can be rendered: shown rendered by default, with a toggle back to the source. */
const RENDERABLE = new Set(["mermaid", "svg"]);
/** Tabs, runs of spaces and box drawing only line up in a fixed-width font. */
const ALIGNED = /\t| {3}|[\u2500-\u257F]/u;

/** The text, edge to edge under the ticket's heading. */
export function TextPreview({
  content,
  errorMessage,
  language,
}: {
  content: TextContent;
  errorMessage?: string;
  language?: string | null;
}) {
  if (content.status === "loading") {
    return (
      <div className="border-t [&>div]:border-b-0">
        <PreviewPlaceholder />
      </div>
    );
  }

  if (content.status !== "ready") {
    return (
      <p className="border-t px-5 py-6 text-muted-foreground text-sm sm:px-6">
        {content.status === "too-large"
          ? m.share_preview_too_large()
          : (errorMessage ?? m.share_preview_failed())}
      </p>
    );
  }

  if (!RENDERABLE.has(language ?? "")) {
    return (
      <div className="border-t">
        <Source content={content} language={language} />
      </div>
    );
  }

  return (
    <Tabs className="gap-0" defaultValue="preview">
      <TabsList className="mx-5 mb-4 sm:mx-6">
        <TabsTrigger className="px-3" value="preview">
          {m.code_tab_preview()}
        </TabsTrigger>
        <TabsTrigger className="px-3" value="source">
          {m.code_tab_edit()}
        </TabsTrigger>
      </TabsList>
      <TabsContent className="border-t" keepMounted value="preview">
        <RenderedPreview code={content.code} language={language ?? ""} />
      </TabsContent>
      <TabsContent className="border-t" keepMounted value="source">
        <Source content={content} language={language} />
      </TabsContent>
    </Tabs>
  );
}

function Source({
  content,
  language,
}: {
  content: Extract<TextContent, { status: "ready" }>;
  language?: string | null;
}) {
  const { fade, props } = useScrollFade();
  const isPlain = !language || language === "plaintext";
  if (isPlain && !ALIGNED.test(content.code)) {
    return (
      <div
        className={cn(
          "max-h-[52svh] overflow-auto whitespace-pre-wrap px-5 py-5 text-base leading-relaxed wrap-anywhere sm:px-6",
          fade
        )}
        {...props}
      >
        {content.code}
      </div>
    );
  }
  return (
    // Shiki HTML-escapes the tokenized source when it serializes, so this
    // cannot inject markup. That is what makes it safe here.
    <div
      {...props}
      className={cn(
        "max-h-[52svh] overflow-auto bg-muted/40 text-[0.8125rem] leading-relaxed dark:bg-background/40 [&_pre]:w-max [&_pre]:min-w-full [&_pre]:bg-transparent! [&_pre]:px-5 [&_pre]:py-4 sm:[&_pre]:px-6",
        fade
      )}
      // oxlint-disable-next-line react/no-danger -- trusted output of the Shiki highlighter, not user-supplied HTML
      dangerouslySetInnerHTML={{ __html: content.html }}
    />
  );
}

function RenderedPreview({
  code,
  language,
}: {
  code: string;
  language: string;
}) {
  if (language === "svg") {
    // Always through SvgImage (blob + <img>), never into the DOM: scripts in an SVG would run.
    return (
      <SvgImage
        alt={m.code_tab_preview()}
        className="h-64 rounded-none border-0 bg-muted/40 p-6 sm:h-[min(24rem,52svh)] dark:bg-background/40"
        source={code}
      />
    );
  }
  return (
    <MermaidDiagram
      className="h-[min(24rem,52svh)] [&_.rounded-md]:rounded-none [&_.rounded-md]:border-0"
      code={code}
      title={m.mermaid_diagram()}
    />
  );
}
