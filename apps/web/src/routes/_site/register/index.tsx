import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod/mini";

import { RegisterForm } from "./-components/register-form";

/** Invite-only instances put the code in the link and prefill it, so it is never copied by hand. */
const searchSchema = z.object({
  invite: z.optional(z.string()),
});

export const Route = createFileRoute("/_site/register/")({
  component: RouteComponent,
  validateSearch: searchSchema,
});

function RouteComponent() {
  return <RegisterForm />;
}
