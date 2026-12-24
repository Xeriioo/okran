import { html } from "@codemirror/lang-html";
import { zodResolver } from "@hookform/resolvers/zod";
import type { components } from "@okran/api/schema";
import { Button } from "@okran/ui/components/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@okran/ui/components/field";
import { cn } from "@okran/ui/lib/utils";
import type { ReactCodeMirrorRef } from "@uiw/react-codemirror";
import { CircleAlert, LoaderCircle } from "lucide-react";
import { useRef } from "react";
import { Controller, useWatch } from "react-hook-form";

import { CHIP } from "@/components/admin/controls";
import { Surface } from "@/components/admin/section";
import { CodeEditor } from "@/components/code-editor";
import { useLayoutCheck } from "@/hooks/admin/use-og-card";
import { readSetting } from "@/hooks/admin/use-settings";
import { useSettingsForm } from "@/hooks/admin/use-settings-form";
import type { SettingsKeyMap } from "@/hooks/admin/use-settings-form";
import {
  LAYOUT_MAX_BYTES,
  PLACEHOLDERS,
  STARTER_LAYOUT,
  asSiteLanguage,
  layoutBytes,
} from "@/lib/admin/og-card";
import type { SiteLanguage } from "@/lib/admin/og-card";
import { ogCardSettingsSchema } from "@/lib/admin/settings-schema";
import type { OgCardSettingsValues } from "@/lib/admin/settings-schema";
import { asString } from "@/lib/admin/settings-values";
import * as m from "@/paraglide/messages";

import { SettingsForm } from "./locked-setting";
import { OgCardBuiltInNotice, OgCardPreview } from "./og-card-preview";
import { SettingsFormFooter } from "./settings-form-footer";
import { SettingsLoader } from "./settings-loader";

type Settings = components["schemas"]["SettingsResponse"];

const KEYS = {
  layout: "og.layout",
} satisfies SettingsKeyMap<OgCardSettingsValues>;

// Built once at module level: a new extensions array on each render makes
// CodeMirror reconfigure from scratch.
const EXTENSIONS = [html()];

/**
 * `og.layout`: the layout of the preview image a chat app shows for a share link.
 *
 * Editor, live preview and server validation share a page because they answer one
 * question: what the card will look like once saved.
 */
export function OgCardSettingsForm() {
  return (
    <SettingsLoader>
      {(settings) => (
        <OgCardFields
          defaultValues={initialValues(settings)}
          language={asSiteLanguage(readSetting(settings, "site.language"))}
        />
      )}
    </SettingsLoader>
  );
}

function initialValues(settings: Settings): OgCardSettingsValues {
  return { layout: asString(readSetting(settings, KEYS.layout), "") };
}

function OgCardFields({
  defaultValues,
  language,
}: {
  defaultValues: OgCardSettingsValues;
  language: SiteLanguage;
}) {
  const form = useSettingsForm<OgCardSettingsValues>({
    defaultValues,
    keys: KEYS,
    resolver: zodResolver(ogCardSettingsSchema),
  });
  const layout = useWatch({ control: form.control, name: "layout" });
  const isBuiltIn = layout.trim() === "";
  const locked = form.locked.has("layout");
  const canEdit = form.canWrite && !locked;

  const editorRef = useRef<ReactCodeMirrorRef>(null);

  const handleUseStarter = () =>
    form.setValue("layout", STARTER_LAYOUT, { shouldDirty: true });
  const handleClear = () => form.setValue("layout", "", { shouldDirty: true });

  // Inserted at the cursor, not appended: a placeholder nearly always goes inside some
  // div. The editor's own onChange takes over, so the form is still marked dirty.
  const handleInsert = (name: string) => {
    const view = editorRef.current?.view;
    if (!view) {
      return;
    }
    view.dispatch(view.state.replaceSelection(`{{${name}}}`));
    view.focus();
  };

  return (
    <SettingsForm locked={form.locked} onSubmit={form.submit}>
      <FieldGroup className="gap-4">
        {/*
          Editor on top, preview below. The settings content column is width-limited, and
          side by side the editor would get barely 200px, too narrow for a line of HTML;
          the preview scales from 1200×630, and below the editor it spans the column.
        */}
        <Controller
          control={form.control}
          name="layout"
          render={({ field }) => (
            <Surface className="pb-5">
              <Field className="min-w-0 gap-3">
                <div className="flex min-h-10 items-center justify-between gap-2">
                  <FieldLabel className="text-[0.9375rem]" id="og-layout-label">
                    {m.settings_og_layout_label()}
                  </FieldLabel>
                  {!isBuiltIn && canEdit && (
                    <Button
                      className={CHIP}
                      onClick={handleClear}
                      type="button"
                      variant="outline"
                    >
                      {m.settings_og_clear()}
                    </Button>
                  )}
                </div>
                <CodeEditor
                  editable={canEdit}
                  extensions={EXTENSIONS}
                  height="440px"
                  labelledBy="og-layout-label"
                  onBlur={field.onBlur}
                  onChange={field.onChange}
                  ref={editorRef}
                  value={field.value}
                />
                <LayoutStatus canWrite={canEdit} layout={layout} />
                <PlaceholderChips disabled={!canEdit} onInsert={handleInsert} />
                <FieldDescription>
                  {m.settings_og_layout_description()}
                  {locked && ` ${m.settings_locked()}`}
                </FieldDescription>
              </Field>
            </Surface>
          )}
        />

        {isBuiltIn ? (
          <OgCardBuiltInNotice
            canWrite={canEdit}
            onUseStarter={handleUseStarter}
          />
        ) : (
          <OgCardPreview language={language} layout={layout} />
        )}

        <SettingsFormFooter form={form} />
      </FieldGroup>
    </SettingsForm>
  );
}

function PlaceholderChips({
  disabled,
  onInsert,
}: {
  disabled: boolean;
  onInsert: (name: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <span className="text-muted-foreground">
        {m.settings_og_placeholders()}
      </span>
      {PLACEHOLDERS.map((name) => (
        <button
          className="rounded-sm py-1 font-mono underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
          disabled={disabled}
          key={name}
          onClick={() => onInsert(name)}
          type="button"
        >
          {`{{${name}}}`}
        </button>
      ))}
    </div>
  );
}

/**
 * The line under the editor: bytes used, and whether the server accepts it.
 *
 * Users without write permission cannot save or call validation (it needs
 * `settings:write`), so they only see the size.
 */
function LayoutStatus({
  layout,
  canWrite,
}: {
  layout: string;
  canWrite: boolean;
}) {
  const check = useLayoutCheck(layout, canWrite);
  const used = layoutBytes(layout);
  const isEmpty = layout.trim() === "";

  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 text-xs">
      <div aria-live="polite" className="min-w-0">
        {canWrite && !isEmpty && <CheckResult {...check} />}
      </div>
      <p
        className={cn(
          "shrink-0 tabular-nums",
          used > LAYOUT_MAX_BYTES ? "text-destructive" : "text-muted-foreground"
        )}
      >
        {m.settings_og_bytes({ max: LAYOUT_MAX_BYTES, used })}
      </p>
    </div>
  );
}

function CheckResult({
  isChecking,
  refusal,
}: {
  isChecking: boolean;
  refusal: string | null;
}) {
  if (isChecking) {
    return (
      <span className="flex items-center gap-1.5 text-muted-foreground">
        <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" />
        {m.settings_og_check_pending()}
      </span>
    );
  }
  if (refusal) {
    return (
      <span className="flex items-start gap-1.5 text-destructive">
        <CircleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
        {refusal}
      </span>
    );
  }
  return (
    <span className="text-muted-foreground">{m.settings_og_check_ok()}</span>
  );
}
