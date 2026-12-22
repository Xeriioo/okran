import { Button } from "@tessera/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@tessera/ui/components/collapsible";
import { toast } from "@tessera/ui/components/toast";
import { ChevronDown } from "lucide-react";
import { useId, useRef, useState } from "react";

import { apiErrorMessage } from "@/lib/api-error";
import { uploader } from "@/lib/uploader";
import * as m from "@/paraglide/messages";

import { ALIAS_MAX, ALIAS_MIN, aliasFrom } from "./share-alias";

/**
 * The end of the link in words, `/s/holidays`. Words can be guessed, so it is
 * only offered once the share has a password.
 */
export function ShareAliasField({
  alias,
  code,
  hasPassword,
  managementToken,
  onChange,
}: {
  alias?: string;
  code: string;
  hasPassword: boolean;
  managementToken?: string;
  /** Called after a save succeeds; `undefined` when the code is back. */
  onChange: (alias: string | undefined) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  if (!hasPassword) {
    return (
      <p className="flex items-baseline justify-between gap-4 text-sm">
        <span className="shrink-0">{m.share_alias_label()}</span>
        <span className="text-right text-muted-foreground text-xs">
          {m.share_alias_needs_password()}
        </span>
      </p>
    );
  }

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    setDraft(alias ?? "");
    if (nextOpen) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  const save = async (next: string | null) => {
    setSaving(true);
    try {
      await uploader.updateShare(code, { alias: next }, managementToken);
      onChange(next ?? undefined);
      setOpen(false);
    } catch (error) {
      toast.add({
        description: apiErrorMessage(error, m.common_try_again()),
        title: m.upload_result_update_failed(),
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  // A hyphen may end what is still being typed, never what is saved
  const wanted = aliasFrom(draft).replace(/-$/u, "");
  const ready = wanted.length >= ALIAS_MIN && wanted !== alias && !saving;

  return (
    <Collapsible onOpenChange={handleOpenChange} open={open}>
      <CollapsibleTrigger
        className="group flex w-full items-center justify-between gap-4"
        render={<button aria-label={m.share_alias_label()} type="button" />}
      >
        <span className="shrink-0 text-sm">{m.share_alias_label()}</span>
        <span className="flex min-w-0 items-center gap-2">
          {alias && (
            <span className="truncate font-mono text-muted-foreground text-xs">
              {alias}
            </span>
          )}
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground transition-transform group-data-panel-open:rotate-180" />
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="flex flex-col gap-1.5 pt-2">
          <div className="flex items-center gap-1.5">
            <label
              className="flex h-8 min-w-0 flex-1 cursor-text items-center rounded-md border border-input bg-input/20 px-2 font-mono text-sm transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30 dark:bg-input/30"
              htmlFor={inputId}
            >
              <span className="shrink-0 text-muted-foreground">/s/</span>
              <input
                aria-label={m.share_alias_label()}
                autoCapitalize="none"
                autoComplete="off"
                autoCorrect="off"
                className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground/60"
                disabled={saving}
                id={inputId}
                maxLength={ALIAS_MAX}
                onChange={(event) => setDraft(aliasFrom(event.target.value))}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && ready) {
                    save(wanted);
                  }
                }}
                placeholder={m.share_alias_placeholder()}
                ref={inputRef}
                spellCheck={false}
                value={draft}
              />
            </label>
            <Button
              className="shrink-0"
              disabled={!ready}
              onClick={() => save(wanted)}
              size="sm"
              type="button"
            >
              {m.upload_result_password_save()}
            </Button>
          </div>
          {alias && (
            <Button
              className="w-fit px-0 text-muted-foreground hover:bg-transparent hover:underline"
              disabled={saving}
              onClick={() => save(null)}
              size="sm"
              type="button"
              variant="ghost"
            >
              {m.share_alias_remove()}
            </Button>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
