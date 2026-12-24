import { Button } from "@okran/ui/components/button";
import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@okran/ui/components/field";
import { Input } from "@okran/ui/components/input";
import { IconLoader2 } from "@tabler/icons-react";
import { useState } from "react";

import type { ReadResult } from "@/lib/admin/oidc-discovery";
import { readDiscovery } from "@/lib/admin/oidc-discovery";
import * as m from "@/paraglide/messages";

import { SettingsNotice } from "./form-fields";
import { ROW_LABEL } from "./row-styles";

/**
 * Paste a discovery URL, have the server read the document once, and fill the fields
 * below from it.
 *
 * Values are read, not derived from the URL: the document's `issuer` is authoritative
 * and the spec requires it to match the `iss` claim character for character. Trimming
 * the URL suffix usually gives the same answer, but it is a guess.
 *
 * The backend fetches it (see `lib/admin/oidc-discovery.ts`): many providers refuse
 * cross-origin reads from browsers, and if the server can fetch it, so can sign-in.
 *
 * Only issuer and scopes are filled in: the backend reads the endpoints from the same
 * document itself (see `discovery.rs`), and no field stores them. Client ID and secret
 * are issued separately in the provider's console and are not in the document.
 */
export function OidcDiscoveryField({
  issuer,
  scopes,
  onApply,
}: {
  issuer: string;
  scopes: string;
  onApply: (values: {
    issuer: string;
    scopes?: string;
    backchannelLogout: boolean;
    claimsSupported: string[] | null;
  }) => void;
}) {
  const [value, setValue] = useState("");
  const [result, setResult] = useState<ReadResult | null>(null);
  const [isReading, setIsReading] = useState(false);

  // Empty falls back to the Issuer below: a configured instance is here to
  // re-check, and should not have to paste it again.
  const target = value.trim() === "" ? issuer.trim() : value.trim();

  const handleRead = async () => {
    if (target === "" || isReading) {
      return;
    }
    setIsReading(true);
    const read = await readDiscovery(
      target,
      scopes.split(/\s+/u).filter(Boolean)
    );
    setIsReading(false);
    setResult(read);

    if (read.ok) {
      onApply({
        backchannelLogout: read.backchannelLogout,
        claimsSupported: read.claimsSupported,
        issuer: read.issuer,
        // Without scopes_supported, leave the user's scopes alone: undeclared is not unsupported.
        scopes: read.scopes ? read.scopes.join(" ") : undefined,
      });
    }
  };

  return (
    <div className="space-y-3">
      <Field>
        <FieldLabel className={ROW_LABEL} htmlFor="oidc-discovery-url">
          {m.settings_oidc_discovery_field_url_label()}
        </FieldLabel>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            autoComplete="off"
            className="sm:flex-1"
            id="oidc-discovery-url"
            onChange={(event) => setValue(event.target.value)}
            placeholder="https://auth.example.com/.well-known/openid-configuration"
            value={value}
          />
          <Button
            className="sm:w-auto"
            disabled={target === "" || isReading}
            onClick={handleRead}
            type="button"
            variant="outline"
          >
            {isReading ? (
              <IconLoader2 className="animate-spin" size={16} />
            ) : null}
            {m.settings_oidc_discovery_field_read_button()}
          </Button>
        </div>
        <FieldDescription>
          {m.settings_oidc_discovery_field_description()}
        </FieldDescription>
      </Field>

      {result ? <ReadMessage result={result} /> : null}
    </div>
  );
}

function ReadMessage({ result }: { result: ReadResult }) {
  if (!result.ok) {
    return <SettingsNotice tone="danger">{result.reason}</SettingsNotice>;
  }

  const missingEmail =
    result.supportedScopes !== null &&
    !result.supportedScopes.includes("email");

  return (
    <div className="space-y-3 text-sm">
      <output className="block">
        <p>{m.settings_oidc_discovery_field_read_success()}</p>
        <p className="text-muted-foreground">
          {result.supportedScopes
            ? m.settings_oidc_discovery_field_supported_scopes({
                scopes: result.supportedScopes.join(", "),
              })
            : m.settings_oidc_discovery_field_no_scopes_declared()}
        </p>
      </output>
      {/* Without an email there is no account to create, and the backend refuses every
          sign-in with no_address. Better said now than found at the first failed sign-in. */}
      {missingEmail && (
        <SettingsNotice tone="warning">
          {m.settings_oidc_discovery_field_missing_email()}
        </SettingsNotice>
      )}
    </div>
  );
}
