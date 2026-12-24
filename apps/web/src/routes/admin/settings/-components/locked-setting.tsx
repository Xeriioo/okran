import type { ComponentProps, ReactNode } from "react";
import { createContext, use } from "react";

import * as m from "@/paraglide/messages";

import { ReadOnlySetting } from "./read-only-setting";

const LockedFields = createContext<ReadonlySet<string>>(new Set());

/**
 * A settings form, knowing which of its fields the server's configuration fixes
 * (`server.locked_settings`). The field components read that by form field name
 * and draw themselves read-only, so no form has to decide field by field.
 */
export function SettingsForm({
  locked,
  ...props
}: ComponentProps<"form"> & {
  /** `useSettingsForm`'s `locked`. */
  locked: ReadonlySet<string>;
}) {
  return (
    <LockedFields value={locked}>
      <form {...props} />
    </LockedFields>
  );
}

/** Whether the field of this name, in the form around it, is locked. */
export function useLocked(name: string): boolean {
  return use(LockedFields).has(name);
}

/** A locked setting: the value in effect, and why it cannot be changed here. */
export function LockedSetting({
  label,
  value,
  description,
  error,
}: {
  label: string;
  /** Empty reads as not set; `null` shows no value at all. */
  value: string | null;
  description?: ReactNode;
  /**
   * A rule across two fields may be reported on the locked one, and without it
   * here Save would refuse with nothing on screen to say why.
   */
  error?: { message?: string };
}) {
  return (
    <ReadOnlySetting
      description={
        <>
          {description}
          {description && " "}
          {m.settings_locked()}
        </>
      }
      error={error}
      label={label}
      value={
        value?.trim() === ""
          ? m.settings_form_fields_sealed_placeholder_unset()
          : value
      }
    />
  );
}
