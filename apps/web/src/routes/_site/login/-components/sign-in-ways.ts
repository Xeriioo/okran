import type { components } from "@tessera/api/schema";

import type { Provider } from "@/hooks/use-identity-providers";

type RegistrationPolicy = components["schemas"]["RegistrationPolicy"];

/**
 * What the sign-in page puts first. A provider the operator set up comes before
 * the password form. With sign-ups closed as well, nobody can make a password
 * account here, so the form waits behind a button: the few accounts that have
 * one can still use it.
 *
 * `capabilities` is undefined when it could not be read. Links that may lead
 * nowhere show then, since a missing one is harder to notice than an extra one.
 */
export function signInWays(
  capabilities?: { registration: RegistrationPolicy },
  providers?: Provider[]
) {
  const enabled = providers?.filter((provider) => provider.enabled) ?? [];
  const canRegister = capabilities?.registration !== "closed";
  return {
    canRegister,
    foldsPassword: enabled.length > 0 && !canRegister,
    providers: enabled,
  };
}
