import { Link, useNavigate } from "@tanstack/react-router";
import type { components } from "@tessera/api/schema";
import { useConfirmRegistration } from "@tessera/auth/hooks";
import { buttonVariants } from "@tessera/ui/components/button";
import { cn } from "@tessera/ui/lib/utils";
import { useEffect, useMemo, useRef } from "react";

import { AuthCard } from "@/components/auth-card";
import * as m from "@/paraglide/messages";

type ErrorCode = components["schemas"]["ErrorBody"]["code"];

function errorContent(code: ErrorCode | undefined): {
  description: string;
  title: string;
} {
  switch (code) {
    // Missing, used or expired: one message for all three, as on the backend.
    // Telling them apart would tell whoever holds a used link something more.
    case "registration_link_unusable": {
      return {
        description: m.auth_register_confirm_link_unusable_description(),
        title: m.auth_register_confirm_link_unusable_title(),
      };
    }
    case "registration_closed": {
      return {
        description: m.auth_register_confirm_closed_description(),
        title: m.auth_register_confirm_closed_title(),
      };
    }
    // Taken while the link waited: the username clashed, or the email already
    // has an account (the backend folds the latter into
    // registration_link_unusable, but username_taken is a real 409).
    case "username_taken": {
      return {
        description: m.auth_register_confirm_taken_description(),
        title: m.auth_register_confirm_taken_title(),
      };
    }
    default: {
      return {
        description: m.auth_register_confirm_generic_description(),
        title: m.auth_register_confirm_generic_title(),
      };
    }
  }
}

export function RegisterConfirmForm({
  className,
  token,
  ...props
}: React.ComponentProps<"div"> & { token: string | null }) {
  const navigate = useNavigate();
  const confirmRegistration = useConfirmRegistration();
  // StrictMode runs effects twice; once a token is spent, never send it again.
  const requested = useRef(false);

  useEffect(() => {
    if (!token || requested.current) {
      return;
    }
    requested.current = true;
    confirmRegistration.mutate(
      { token },
      {
        onSuccess: () => {
          navigate({ to: "/" });
        },
      }
    );
    // confirmRegistration is a stable mutate object; rerun only when the token changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const content = useMemo(() => {
    if (!token) {
      return {
        description: m.auth_register_confirm_missing_token_description(),
        title: m.auth_register_confirm_missing_token_title(),
      };
    }
    if (confirmRegistration.isError) {
      const error = confirmRegistration.error as unknown as
        | components["schemas"]["ErrorBody"]
        | null;
      return errorContent(error?.code);
    }
    return null;
  }, [token, confirmRegistration.isError, confirmRegistration.error]);

  return (
    <AuthCard
      className={className}
      {...props}
      description={
        content
          ? content.description
          : m.auth_register_confirm_pending_description()
      }
      title={content ? content.title : m.auth_register_confirm_pending_title()}
    >
      {content ? (
        <Link
          className={cn(buttonVariants({ variant: "outline" }), "h-11 w-full")}
          to="/register"
        >
          {m.auth_register_confirm_retry()}
        </Link>
      ) : null}
    </AuthCard>
  );
}
