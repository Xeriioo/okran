import { Button } from "@tessera/ui/components/button";
import { Input } from "@tessera/ui/components/input";
import { Label } from "@tessera/ui/components/label";
import { Tabs, TabsList, TabsTrigger } from "@tessera/ui/components/tabs";
import { cn } from "@tessera/ui/lib/utils";
import { useState } from "react";
import type * as React from "react";

import { CHIP, FIELDS } from "@/components/admin/controls";
import { LoadError } from "@/components/admin/list-state";
import { Surface, SurfaceBar } from "@/components/admin/section";
import { useCardPreviews } from "@/hooks/admin/use-og-card";
import type { CardImage } from "@/hooks/admin/use-og-card";
import { CARD_STATES, SAMPLE_TITLE } from "@/lib/admin/og-card";
import type { CardState, SiteLanguage } from "@/lib/admin/og-card";
import * as m from "@/paraglide/messages";

import { ROW_LABEL } from "./form-fields";

interface OgCardPreviewProps {
  layout: string;
  language: SiteLanguage;
}

/**
 * The layout's live preview panel: state switcher, card and sample title, framed
 * together.
 *
 * All four states are drawn every time (see `useCardPreviews`), so switching is
 * instant. The sample title lives only in this component and is never saved: it is for
 * trying out the layout, not a setting.
 */
export function OgCardPreview({ layout, language }: OgCardPreviewProps) {
  const [title, setTitle] = useState(SAMPLE_TITLE);
  const [selected, setSelected] = useState<CardState>("open");
  const { engine, images, isStale } = useCardPreviews({
    language,
    layout,
    title,
  });

  const handleStateChange = (value: unknown) => {
    const next = CARD_STATES.find((state) => state === value);
    if (next) {
      setSelected(next);
    }
  };

  if (engine.status === "failed") {
    return (
      <PreviewPanel>
        <LoadError>
          {m.settings_og_engine_failed({ reason: engine.error })}
        </LoadError>
      </PreviewPanel>
    );
  }

  return (
    <PreviewPanel
      action={
        <Tabs
          className="max-w-full overflow-x-auto"
          onValueChange={handleStateChange}
          value={selected}
        >
          <TabsList aria-label={m.settings_og_states_label()}>
            {CARD_STATES.map((state) => (
              <TabsTrigger
                className={cn(
                  hasError(images[state]) && "text-destructive underline"
                )}
                key={state}
                value={state}
              >
                {stateLabel(state)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      }
    >
      <CardFrame
        busy={engine.status === "loading" || isStale}
        image={images[selected]}
        label={stateLabel(selected)}
        loadingText={
          engine.status === "loading"
            ? m.settings_og_engine_loading()
            : m.settings_og_drawing()
        }
      />

      {selected === "locked" && (
        <p className="text-muted-foreground text-xs/relaxed">
          {m.settings_og_locked_note()}
        </p>
      )}

      <div className="flex flex-col gap-1.5">
        <Label className={ROW_LABEL} htmlFor="og-sample-title">
          {m.settings_og_sample_title_label()}
        </Label>
        <Input
          aria-describedby="og-sample-title-hint"
          id="og-sample-title"
          onChange={(event) => setTitle(event.target.value)}
          value={title}
        />
        <p
          className="text-muted-foreground text-xs/relaxed"
          id="og-sample-title-hint"
        >
          {m.settings_og_sample_title_description()}
        </p>
      </div>

      <p className="text-muted-foreground text-xs/relaxed">
        {m.settings_og_preview_hint()}
      </p>
    </PreviewPanel>
  );
}

/**
 * Shown in the preview's place when there is no custom layout, instead of a blank:
 * the button to start goes where people look for the preview.
 */
export function OgCardBuiltInNotice({
  canWrite,
  onUseStarter,
}: {
  canWrite: boolean;
  onUseStarter: () => void;
}) {
  return (
    <PreviewPanel>
      <div className="flex flex-col items-start gap-3">
        <p className="max-w-[62ch] text-pretty text-muted-foreground text-sm">
          {m.settings_og_builtin_note()}
        </p>
        {canWrite && (
          <Button
            className={CHIP}
            onClick={onUseStarter}
            type="button"
            variant="outline"
          >
            {m.settings_og_use_starter()}
          </Button>
        )}
      </div>
    </PreviewPanel>
  );
}

/** The section below the editor, as wide as the editor is. */
function PreviewPanel({
  action,
  children,
}: {
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Surface
      aria-labelledby="og-preview-heading"
      className={cn("w-full gap-3 pb-5", FIELDS)}
    >
      <SurfaceBar action={action}>
        <h2 className="font-medium text-[0.9375rem]" id="og-preview-heading">
          {m.settings_og_preview_label()}
        </h2>
      </SurfaceBar>
      {children}
    </Surface>
  );
}

function CardFrame({
  image,
  label,
  busy,
  loadingText,
}: {
  image: CardImage | undefined;
  label: string;
  busy: boolean;
  loadingText: string;
}) {
  return (
    <figure className="relative aspect-1200/630 w-full overflow-hidden rounded-[0.8125rem] border bg-background">
      {image && "url" in image && (
        <img
          alt={m.settings_og_preview_alt({ state: label })}
          className={cn(
            "size-full object-contain transition-opacity",
            busy && "opacity-60"
          )}
          height={630}
          src={image.url}
          width={1200}
        />
      )}
      {image && "error" in image && (
        <p
          className="absolute inset-0 flex items-center justify-center p-6 text-center text-destructive text-sm"
          role="alert"
        >
          {m.settings_og_render_failed({ reason: image.error })}
        </p>
      )}
      {!image && (
        <p
          aria-live="polite"
          className="absolute inset-0 flex items-center justify-center text-muted-foreground text-sm"
        >
          {loadingText}
        </p>
      )}
    </figure>
  );
}

function hasError(image: CardImage | undefined): boolean {
  return image !== undefined && "error" in image;
}

function stateLabel(state: CardState): string {
  switch (state) {
    case "open": {
      return m.settings_og_state_open();
    }
    case "locked": {
      return m.settings_og_state_locked();
    }
    case "sealed": {
      return m.settings_og_state_sealed();
    }
    case "gone": {
      return m.settings_og_state_gone();
    }
    default: {
      throw new Error(`unknown card state: ${state satisfies never}`);
    }
  }
}
