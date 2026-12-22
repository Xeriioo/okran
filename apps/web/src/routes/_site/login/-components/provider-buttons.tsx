import { Button } from "@tessera/ui/components/button";
import { Skeleton } from "@tessera/ui/components/skeleton";

import { ProviderIcon } from "@/components/provider-icon";
import { useProviders } from "@/hooks/use-identity-providers";
import { startSignIn } from "@/lib/api/identity-provider";
import * as m from "@/paraglide/messages";

/**
 * One button per provider; those with `enabled` false are not drawn.
 *
 * A failed query (including the 404 when accounts are off) draws nothing:
 * password sign-in is still there, and an error here would make the whole
 * page look broken.
 */
export function ProviderButtons({
  invite,
  returnTo,
}: {
  invite?: string;
  /**
   * The path on this site to return to after signing in; the same as password sign-in's
   * `?redirect=`.
   */
  returnTo?: string;
}) {
  const { data, isPending } = useProviders();

  if (isPending) {
    return <Skeleton className="h-11 w-full" />;
  }

  return data
    ?.filter((provider) => provider.enabled)
    .map((provider) => (
      <Button
        key={provider.provider}
        className="w-full"
        // Navigate instead of submitting a form: the server answers 303 and the
        // browser follows it to the provider.
        onClick={() => startSignIn(provider.provider, { invite, returnTo })}
        type="button"
        variant="outline"
      >
        <ProviderIcon provider={provider.provider} />
        {m.auth_continue_with({ provider: provider.display_name })}
      </Button>
    ));
}
