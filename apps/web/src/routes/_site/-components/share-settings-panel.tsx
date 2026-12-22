import { Label } from "@tessera/ui/components/label";
import { Switch } from "@tessera/ui/components/switch";
import { toast } from "@tessera/ui/components/toast";
import type { ShareSettings } from "@tessera/upload";
import { useState } from "react";

import { useCapabilities } from "@/hooks/use-capabilities";
import { apiErrorMessage } from "@/lib/api-error";
import { uploader } from "@/lib/uploader";
import * as m from "@/paraglide/messages";

import { ShareAliasField } from "./share-alias-field";
import { ShareExpiryField } from "./share-expiry-field";
import { SharePasswordField } from "./share-password-field";

/**
 * The settings after a change, for callers that keep them (the recent uploads list,
 * my shares).
 */
export interface ShareSettingsSnapshot {
  /** Minutes from now; `undefined` never expires. */
  expiresInMinutes?: number;
  burnAfterReading: boolean;
  hasPassword: boolean;
  /**
   * End-to-end encrypted with a key from a password. The share's password is
   * that key's token, so it can be neither changed nor removed.
   */
  passwordIsKey?: boolean;
  /** The readable end of the link, when it has one. */
  alias?: string;
}

/**
 * What can change after a share is created: expiry, burn-after-reading,
 * password, and the end of the link.
 *
 * Shared by the post-upload result screen and the later "manage share"
 * dialog, so the caller decides authorisation: an anonymous upload passes
 * `managementToken`, a signed-in user's own share passes none and uses the
 * session.
 *
 * Expiry and burn-after-reading update optimistically: the screen changes
 * first and reverts with an error on failure. The password needs typing and
 * a save, so `SharePasswordField` handles it.
 */
export function ShareSettingsPanel({
  code,
  managementToken,
  initial,
  onChange,
}: {
  code: string;
  managementToken?: string;
  initial: ShareSettingsSnapshot;
  onChange?: (snapshot: ShareSettingsSnapshot) => void;
}) {
  const capabilities = useCapabilities();
  const [expiresInMinutes, setExpiresInMinutes] = useState(
    initial.expiresInMinutes
  );
  const [burnAfterReading, setBurnAfterReading] = useState(
    initial.burnAfterReading
  );
  const [hasPassword, setHasPassword] = useState(initial.hasPassword);
  const [alias, setAlias] = useState(initial.alias);

  const applySettings = async (
    settings: ShareSettings,
    next: ShareSettingsSnapshot,
    rollback: () => void
  ) => {
    try {
      await uploader.updateShare(code, settings, managementToken);
      onChange?.(next);
    } catch (error) {
      rollback();
      toast.add({
        description: apiErrorMessage(error, m.common_try_again()),
        title: m.upload_result_update_failed(),
        type: "error",
      });
    }
  };

  const handleExpiryChange = (next: number | undefined) => {
    const previous = expiresInMinutes;
    setExpiresInMinutes(next);
    applySettings(
      { expiresInMinutes: next },
      { alias, burnAfterReading, expiresInMinutes: next, hasPassword },
      () => setExpiresInMinutes(previous)
    );
  };

  // `max_uses` counts retrievals from now, so turning it on after the share was opened
  // still allows one more.
  const handleBurnAfterReadingChange = (checked: boolean) => {
    setBurnAfterReading(checked);
    applySettings(
      { maxUses: checked ? 1 : undefined },
      { alias, burnAfterReading: checked, expiresInMinutes, hasPassword },
      () => setBurnAfterReading(!checked)
    );
  };

  const handlePasswordChange = (next: boolean) => {
    const kept = next ? alias : undefined;
    setHasPassword(next);
    setAlias(kept);
    onChange?.({
      alias: kept,
      burnAfterReading,
      expiresInMinutes,
      hasPassword: next,
    });
  };

  const handleAliasChange = (next: string | undefined) => {
    setAlias(next);
    onChange?.({
      alias: next,
      burnAfterReading,
      expiresInMinutes,
      hasPassword,
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <ShareExpiryField
        maxHours={capabilities.data?.max_expiry_hours}
        minutes={expiresInMinutes}
        onChange={handleExpiryChange}
      />

      <div className="flex items-center justify-between gap-2">
        <Label
          className="font-normal text-sm"
          htmlFor="share-result-burn-after-reading"
        >
          {m.upload_settings_burn_after_reading()}
        </Label>
        <Switch
          checked={burnAfterReading}
          id="share-result-burn-after-reading"
          onCheckedChange={handleBurnAfterReadingChange}
        />
      </div>

      {initial.passwordIsKey ? (
        <p className="text-sm">{m.upload_result_password_is_key()}</p>
      ) : (
        <SharePasswordField
          code={code}
          hasAlias={alias !== undefined}
          initialHasPassword={initial.hasPassword}
          managementToken={managementToken}
          onChange={handlePasswordChange}
        />
      )}

      <ShareAliasField
        alias={alias}
        code={code}
        hasPassword={hasPassword}
        managementToken={managementToken}
        onChange={handleAliasChange}
      />
    </div>
  );
}

/** The same link with another end. The key after `#`, if there is one, stays. */
export function linkEndingIn(shortUrl: string, end: string): string {
  const url = new URL(shortUrl);
  url.pathname = `/s/${end}`;
  return url.toString();
}

/**
 * Stores "minutes from now" as an absolute time: by the time the list is opened the next
 * day, a relative time is wrong.
 */
export function expiresAtFrom(minutes: number | undefined): string | null {
  if (minutes === undefined || minutes === 0) {
    return null;
  }
  return new Date(Date.now() + minutes * 60 * 1000).toISOString();
}
