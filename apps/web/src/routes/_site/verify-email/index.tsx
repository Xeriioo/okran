import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { VerifyEmailCard } from "./-components/verify-email-card";

/**
 * The link in the verification mail opens here (see
 * apps/server/src/api/verification.rs). No sign-in needed.
 */
const searchSchema = z.object({
  token: z.string().optional(),
});

export const Route = createFileRoute("/_site/verify-email/")({
  component: RouteComponent,
  validateSearch: searchSchema,
});

function RouteComponent() {
  const { token } = Route.useSearch();

  return <VerifyEmailCard token={token} />;
}
