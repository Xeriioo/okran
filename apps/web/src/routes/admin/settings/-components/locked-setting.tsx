import { IconLock } from "@tabler/icons-react";
import type { ComponentProps, ReactNode } from "react";
import { createContext, use } from "react";

import { Notice } from "@/components/admin/notice";
import * as m from "@/paraglide/messages";

import { ReadOnlySetting } from "./read-only-setting";

const LockedFields = createContext<ReadonlySet<string>>(new Set());

/**
 * A settings form, knowing which of its fields the server's configuration fixes
 * (`server.locked_settings`). The field components read that by form field name
 * and draw themselves read-only, so no form has to decide field by field. The reason
 * is given once, above the form: a section is often locked whole, and the same sentence
 * under every row would bury what each setting does.
 */
export function SettingsForm({
  locked,
  children,
  ...props
}: ComponentProps<"form"> & {
  /** `useSettingsForm`'s `locked`. */
  locked: ReadonlySet<string>;
}) {
  return (
    <LockedFields value={locked}>
      <form {...props}>
        {locked.size > 0 && (
          <Notice icon={<IconLock />}>{m.settings_locked_notice()}</Notice>
        )}
        {children}
      </form>
    </LockedFields>
  );
}

/** Whether the field of this name, in the form around it, is locked. */
export function useLocked(name: string): boolean {
  return use(LockedFields).has(name);
}

/** A locked setting: the value in effect behind a lock, which `SettingsForm` explains. */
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
      description={description}
      error={error}
      label={label}
      locked
      value={
        value?.trim() === ""
          ? m.settings_form_fields_sealed_placeholder_unset()
          : value
      }
    />
  );
}
