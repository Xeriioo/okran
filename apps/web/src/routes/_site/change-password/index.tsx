import { IconLock } from "@tabler/icons-react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import * as z from "zod/mini";

import { AuthCard } from "@/components/auth-card";
import { ChangePasswordForm } from "@/components/change-password-form";
import { requireAuth } from "@/lib/route-guard";
import { safeRedirect } from "@/lib/safe-redirect";
import * as m from "@/paraglide/messages";

const searchSchema = z.object({
  /** Where to go afterwards; may be a full URL sent from the admin panel. */
  redirect: z.optional(z.string()),
});

/**
 * The only page reachable when a password change is required
 * (`must_change_password`); the root guard and the global error handler both
 * send users here. Anyone else may use it too, though they normally use the
 * section on the account page.
 */
export const Route = createFileRoute("/_site/change-password/")({
  beforeLoad: ({ context, location }) =>
    requireAuth(context.queryClient, location.href),
  component: ChangePasswordPage,
  validateSearch: searchSchema,
});

function ChangePasswordPage() {
  const { account } = Route.useRouteContext();
  const search = Route.useSearch();
  const navigate = useNavigate();

  const handleSuccess = () => {
    const target = safeRedirect(search.redirect, window.location.origin);
    if (target) {
      navigate({ href: target });
      return;
    }
    navigate({ to: "/" });
  };

  return (
    <AuthCard
      description={
        account.must_change_password
          ? m.change_password_required_description()
          : m.user_password_description()
      }
      icon={IconLock}
      title={m.change_password_title()}
    >
      <ChangePasswordForm onSuccess={handleSuccess} variant="page" />
    </AuthCard>
  );
}
