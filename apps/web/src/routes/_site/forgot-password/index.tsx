import { createFileRoute } from "@tanstack/react-router";

import { ForgotPasswordForm } from "./-components/forgot-password-form";

export const Route = createFileRoute("/_site/forgot-password/")({
  component: RouteComponent,
});

function RouteComponent() {
  return <ForgotPasswordForm />;
}
