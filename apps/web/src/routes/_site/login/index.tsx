import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod/mini";

import { capabilitiesQueryOptions } from "@/hooks/use-capabilities";
import { providersQueryOptions } from "@/hooks/use-identity-providers";

import { LoginForm } from "./-components/login-form";

/**
 * Pages that need a sign-in (the admin panel included) send users here with the address
 * they wanted.
 */
const searchSchema = z.object({
  /**
   * An invite code is carried through to `start`; the server spends it only when the
   * account is created.
   */
  invite: z.optional(z.string()),
  /**
   * The code the server sends back when a provider sign-in fails; the parameter name is
   * the same for every provider.
   */
  oidc_error: z.optional(z.string()),
  redirect: z.optional(z.string()),
});

export const Route = createFileRoute("/_site/login/")({
  component: RouteComponent,
  /**
   * Which ways in there are decides what comes first, so the page waits for both
   * answers instead of rearranging itself. Neither has to succeed.
   */
  loader: ({ context: { queryClient } }) =>
    Promise.allSettled([
      queryClient.ensureQueryData(capabilitiesQueryOptions),
      queryClient.ensureQueryData(providersQueryOptions),
    ]),
  validateSearch: searchSchema,
});

function RouteComponent() {
  return <LoginForm />;
}
