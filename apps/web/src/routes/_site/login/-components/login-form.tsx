import { zodResolver } from "@hookform/resolvers/zod";
import { Link, getRouteApi, useNavigate } from "@tanstack/react-router";
import { useLogin } from "@tessera/auth/hooks";
import { Button } from "@tessera/ui/components/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@tessera/ui/components/field";
import { Input } from "@tessera/ui/components/input";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { AuthCard } from "@/components/auth-card";
import { useCapabilities } from "@/hooks/use-capabilities";
import { useProviders } from "@/hooks/use-identity-providers";
import { apiErrorMessage } from "@/lib/api-error";
import { loginSchema } from "@/lib/api/auth-schema";
import type { LoginFormValues } from "@/lib/api/auth-schema";
import { oidcErrorMessage } from "@/lib/api/identity-provider";
import { safeRedirect } from "@/lib/safe-redirect";
import { isPasskeySupported } from "@/lib/webauthn";
import * as m from "@/paraglide/messages";

import { MfaCodeStep } from "./mfa-code-step";
import { PasskeySignInButton } from "./passkey-sign-in-button";
import { ProviderButtons } from "./provider-buttons";

/** Importing Route directly would create a cycle with index.tsx. */
const routeApi = getRouteApi("/_site/login/");

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const navigate = useNavigate();
  const search = routeApi.useSearch();
  const login = useLogin();
  const { data: capabilities } = useCapabilities();
  const providers = useProviders();
  const { control, handleSubmit } = useForm<LoginFormValues>({
    defaultValues: { identifier: "", password: "" },
    resolver: zodResolver(loginSchema),
  });

  // Set when the password was right and the account wants a code as well.
  const [ticket, setTicket] = useState<string | null>(null);

  const handleSignedIn = () => {
    const target = safeRedirect(search.redirect, window.location.origin);
    if (target) {
      navigate({ href: target });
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

  const formError = login.error ? apiErrorMessage(login.error) : null;

  // With registration closed, do not point at a dead end. If capabilities
  // cannot be read it shows anyway: a missing link is harder to notice than an
  // extra one.
  const canRegister = capabilities?.registration !== "closed";
  // Without any of these the card has nothing to put in its lower layer
  const hasOtherWays =
    canRegister ||
    isPasskeySupported() ||
    providers.isPending ||
    providers.data?.some((provider) => provider.enabled) === true;

  /*
   * When a provider sign-in fails the server sends the user back here with a
   * code. An unknown code (one the server added that we have not caught up
   * with) falls back to a generic sentence; a raw code means nothing to users.
   */
  const providerError = search.oidc_error
    ? (oidcErrorMessage(search.oidc_error) ?? m.oidc_error_generic())
    : null;

  return (
    <AuthCard
      className={className}
      {...props}
      description={
        ticket ? m.auth_mfa_description() : m.auth_sign_in_description()
      }
      stub={
        !ticket &&
        hasOtherWays && (
          <>
            <PasskeySignInButton onSignedIn={handleSignedIn} />
            <ProviderButtons
              invite={search.invite}
              returnTo={
                safeRedirect(search.redirect, window.location.origin) ??
                undefined
              }
            />
            {canRegister && (
              <p className="text-center text-muted-foreground text-sm">
                {m.auth_no_account()}{" "}
                <Link
                  className="text-foreground underline underline-offset-4"
                  to="/register"
                >
                  {m.auth_sign_up_link()}
                </Link>
              </p>
            )}
          </>
        )
      }
      title={ticket ? m.auth_mfa_title() : m.auth_welcome_back()}
    >
      {providerError ? (
        <p
          className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-destructive text-sm"
          role="alert"
        >
          {providerError}
        </p>
      ) : null}
      {ticket ? (
        <MfaCodeStep
          onRestart={handleRestart}
          onSignedIn={handleSignedIn}
          ticket={ticket}
        />
      ) : (
        <form onSubmit={onSubmit}>
          <FieldGroup>
            <Controller
              control={control}
              name="identifier"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="identifier">
                    {m.auth_username_or_email()}
                  </FieldLabel>
                  <Input
                    {...field}
                    aria-invalid={fieldState.invalid}
                    id="identifier"
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            <Controller
              control={control}
              name="password"
              render={({ field, fieldState }) => (
                <Field className="relative" data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="password">
                    {m.auth_password()}
                  </FieldLabel>
                  <Input
                    {...field}
                    aria-invalid={fieldState.invalid}
                    id="password"
                    type="password"
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                  {/*
                    After the input in the DOM so Tab goes
                    identifier -> password -> this link, but drawn
                    on the label row. Without mail this path cannot
                    work (the server answers 404), the same reason
                    the registration link is hidden. If capabilities
                    cannot be read it shows anyway: a missing link
                    is harder to notice than an extra one.
                  */}
                  {capabilities?.password_reset === false ? null : (
                    <Link
                      className="absolute top-0 right-0 w-auto! text-sm underline-offset-4 hover:underline"
                      to="/forgot-password"
                    >
                      {m.auth_forgot_password()}
                    </Link>
                  )}
                </Field>
              )}
            />

            <Field>
              {formError && <FieldError>{formError}</FieldError>}

              <Button
                className="w-full"
                disabled={login.isPending}
                type="submit"
              >
                {login.isPending ? m.auth_signing_in() : m.auth_sign_in()}
              </Button>
            </Field>
          </FieldGroup>
        </form>
      )}
    </AuthCard>
  );
}
