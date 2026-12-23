import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod/mini";

import { RegisterConfirmForm } from "./-components/register-confirm-form";

const searchSchema = z.object({
  token: z.optional(z.string()),
});

export const Route = createFileRoute("/_site/register/confirm/")({
  component: RouteComponent,
  validateSearch: searchSchema,
});

function RouteComponent() {
  const { token } = Route.useSearch();
  return <RegisterConfirmForm token={token ?? null} />;
}
