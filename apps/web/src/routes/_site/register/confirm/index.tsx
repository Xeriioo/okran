import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { RegisterConfirmForm } from "./-components/register-confirm-form";

const searchSchema = z.object({
  token: z.string().optional(),
});

export const Route = createFileRoute("/_site/register/confirm/")({
  component: RouteComponent,
  validateSearch: searchSchema,
});

function RouteComponent() {
  const { token } = Route.useSearch();
  return <RegisterConfirmForm token={token ?? null} />;
}
