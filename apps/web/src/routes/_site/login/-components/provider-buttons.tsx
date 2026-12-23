import { PanelButton } from "@/components/panel-button";
import { ProviderIcon } from "@/components/provider-icon";
import type { Provider } from "@/hooks/use-identity-providers";
import { startSignIn } from "@/lib/api/identity-provider";
import * as m from "@/paraglide/messages";

/** One button per provider. A single one is the main action; several are equals. */
export function ProviderButtons({
  invite,
  providers,
  returnTo,
}: {
  invite?: string;
  providers: Provider[];
  /**
   * The path on this site to return to after signing in; the same as password sign-in's
   * `?redirect=`.
   */
  returnTo?: string;
}) {
  return providers.map(({ display_name: name, provider }) => (
    <PanelButton
      icon={<ProviderIcon provider={provider} />}
      key={provider}
      label={m.auth_continue_with({ provider: name })}
      // Navigate instead of submitting a form: the server answers 303 and the
      // browser follows it to the provider.
      onClick={() => startSignIn(provider, { invite, returnTo })}
      variant={providers.length === 1 ? "default" : "secondary"}
    />
  ));
}
