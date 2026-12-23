import { zodResolver } from "@hookform/resolvers/zod";
import { IconShieldLock, IconTicket } from "@tabler/icons-react";
import { Link, getRouteApi, useNavigate } from "@tanstack/react-router";
import { useLogin } from "@tessera/auth/hooks";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { AuthCard } from "@/components/auth-card";
import { PanelButton } from "@/components/panel-button";
import { useCapabilities } from "@/hooks/use-capabilities";
import { useProviders } from "@/hooks/use-identity-providers";
import { apiErrorMessage } from "@/lib/api-error";
import { loginSchema } from "@/lib/api/auth-schema";
import type { LoginFormValues } from "@/lib/api/auth-schema";
import { oidcErrorMessage } from "@/lib/api/identity-provider";
import { safeRedirect } from "@/lib/safe-redirect";
import * as m from "@/paraglide/messages";

import { MfaCodeStep } from "./mfa-code-step";
import { PasskeySignInButton } from "./passkey-sign-in-button";
import { PasswordForm } from "./password-form";
import { ProviderButtons } from "./provider-buttons";
import { signInWays } from "./sign-in-ways";

/** Importing Route directly would create a cycle with index.tsx. */
const routeApi = getRouteApi("/_site/login/");

export function LoginForm() {
  const navigate = useNavigate();
  const search = routeApi.useSearch();
  const login = useLogin();
  const { data: capabilities } = useCapabilities();
  // A failed query (including the 404 when accounts are off) draws no button:
  // password sign-in is still there, and an error would make the page look broken.
  const { data: providerList } = useProviders();
  const { canRegister, foldsPassword, providers } = signInWays(
    capabilities,
    providerList
  );
  const { control, handleSubmit } = useForm<LoginFormValues>({
    defaultValues: { identifier: "", password: "" },
    resolver: zodResolver(loginSchema),
  });

  // Set when the password was right and the account wants a code as well.
  const [ticket, setTicket] = useState<string | null>(null);
  const [asksPassword, setAsksPassword] = useState(false);

  const returnTo = safeRedirect(search.redirect, window.location.origin);

  const handleSignedIn = () => {
    if (returnTo) {
      navigate({ href: returnTo });
      return;
    }
    navigate({ to: "/" });
  };

  const handleRestart = () => {
    setTicket(null);
    login.reset();
  };

  const onSubmit = handleSubmit((values) => {
    login.mutate(values, {
      onSuccess: (result) => {
        if (result.status === "mfa_required") {
          setTicket(result.challenge.ticket);
          return;
        }
        handleSignedIn();
      },
    });
  });

  if (ticket) {
    return (
      <AuthCard
        description={m.auth_mfa_description()}
        icon={IconShieldLock}
        title={m.auth_mfa_title()}
      >
        <MfaCodeStep
          onRestart={handleRestart}
          onSignedIn={handleSignedIn}
          ticket={ticket}
        />
      </AuthCard>
    );
  }

  /*
   * When a provider sign-in fails the server sends the user back here with a
   * code. An unknown code (one the server added that we have not caught up
   * with) falls back to a generic sentence; a raw code means nothing to users.
   */
  const providerError = search.oidc_error
    ? (oidcErrorMessage(search.oidc_error) ?? m.oidc_error_generic())
    : null;

  const providersLead = providers.length > 0;
  // What went wrong with a provider may well ask for the password instead
  const showsPassword =
    !foldsPassword || asksPassword || providerError !== null;
  const passkey = <PasskeySignInButton onSignedIn={handleSignedIn} />;
  const password = (
    <PasswordForm
      autoFocus={asksPassword}
      control={control}
      error={login.error ? apiErrorMessage(login.error) : null}
      main={providers.length !== 1}
      // Without mail this path cannot work: the server answers 404
      offersReset={capabilities?.password_reset !== false}
      onSubmit={onSubmit}
      pending={login.isPending}
    />
  );

  return (
    <AuthCard
      description={
        providerError && (
          <span className="text-destructive" role="alert">
            {providerError}
          </span>
        )
      }
      footer={
        // With registration closed, do not point at a dead end
        canRegister && (
          <>
            {m.auth_no_account()}{" "}
            <Link to="/register">{m.auth_sign_up_link()}</Link>
          </>
        )
      }
      icon={IconTicket}
      title={m.auth_welcome_back()}
    >
      {providersLead ? (
        <>
          <ProviderButtons
            invite={search.invite}
            providers={providers}
            returnTo={returnTo ?? undefined}
          />
          {passkey}
          {showsPassword ? (
            <div className="mt-1.5 border-t pt-5">{password}</div>
          ) : (
            <PanelButton
              className="h-10 text-muted-foreground text-sm"
              label={m.auth_use_password()}
              onClick={() => setAsksPassword(true)}
              variant="ghost"
            />
          )}
        </>
      ) : (
        <>
          {password}
          {passkey}
        </>
      )}
    </AuthCard>
  );
}
