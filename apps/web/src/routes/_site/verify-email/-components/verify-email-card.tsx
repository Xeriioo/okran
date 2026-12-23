import { IconCheck, IconMail, IconUnlink } from "@tabler/icons-react";
import type { Icon } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import type { components } from "@tessera/api/schema";
import { useSession } from "@tessera/auth/hooks";
import { useEffect, useRef } from "react";

import { AuthCard } from "@/components/auth-card";
import { PanelButton } from "@/components/panel-button";
import { useConfirmEmailVerification } from "@/hooks/use-account";
import { apiErrorMessage } from "@/lib/api-error";
import * as m from "@/paraglide/messages";

type ErrorBody = components["schemas"]["ErrorBody"];

/**
 * Confirms the token on load, without another click: following the link in the mail is
 * the action. Mail scanners that prefetch links only GET this page and run no JS, so
 * they cannot spend the token.
 */
export function VerifyEmailCard({ token }: { token: string | undefined }) {
  const confirm = useConfirmEmailVerification();
  const { mutate } = confirm;
  const { data: session } = useSession();

  // StrictMode runs effects twice and the token is single-use: a second call is always a 400.
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) {
      return;
    }
    started.current = true;
    mutate(token);
    // The token is a one-time credential and must not stay in the URL, where it ends up
    // in history, screenshots and Referer headers. Rewrite history directly instead of
    // calling navigate, so the router's search keeps the token (as in reset-password).
    window.history.replaceState(null, "", "/verify-email");
  }, [token, mutate]);

  const { description, icon, title } = describe(
    token,
    confirm.status,
    confirm.error as Partial<ErrorBody> | null
  );

  return (
    <AuthCard
      description={description}
      icon={icon}
      title={title}
      tone={confirm.isSuccess ? "success" : undefined}
    >
      {confirm.isPending ? null : <NextStep signedIn={Boolean(session)} />}
    </AuthCard>
  );
}

/** The mail is often opened on another device; signed out there, go to sign-in, not account settings. */
function NextStep({ signedIn }: { signedIn: boolean }) {
  return (
    <PanelButton
      label={signedIn ? m.user_verify_email_to_account() : m.auth_sign_in()}
      nativeButton={false}
      render={
        signedIn ? (
          <Link search={{ tab: "account" }} to="/user" />
        ) : (
          <Link to="/login" />
        )
      }
      type={undefined}
    />
  );
}

function describe(
  token: string | undefined,
  status: "idle" | "pending" | "success" | "error",
  error: Partial<ErrorBody> | null
): { description: string; icon: Icon; title: string } {
  // The token leaves the URL once the request starts, so "missing" only means
  // something before any request was made. After that, the status is the answer.
  if (!token && status === "idle") {
    return {
      description: m.user_verify_email_missing(),
      icon: IconUnlink,
      title: m.auth_error(),
    };
  }
  if (status === "success") {
    return {
      description: m.user_verify_email_done_description(),
      icon: IconCheck,
      title: m.user_verify_email_done(),
    };
  }
  if (status === "error") {
    // A 400 covers missing, used, expired and sent-to-an-old-address alike. The
    // server keeps them together, and so does this.
    return {
      description:
        error?.code === "verification_link_unusable"
          ? m.user_verify_email_unusable()
          : apiErrorMessage(error, m.common_try_again()),
      icon: IconUnlink,
      title: m.auth_error(),
    };
  }
  return {
    description: m.user_verify_email_pending(),
    icon: IconMail,
    title: m.user_verify_email_title(),
  };
}
