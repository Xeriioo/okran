import { zodResolver } from "@hookform/resolvers/zod";
import { Link, getRouteApi, useNavigate } from "@tanstack/react-router";
import { useRegister } from "@tessera/auth/hooks";
import { Button, buttonVariants } from "@tessera/ui/components/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@tessera/ui/components/field";
import { Input } from "@tessera/ui/components/input";
import { cn } from "@tessera/ui/lib/utils";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { AuthCard } from "@/components/auth-card";
import { PasswordRequirements } from "@/components/password-requirements";
import { useCapabilities } from "@/hooks/use-capabilities";
import { usePasswordBreach } from "@/hooks/use-password-breach";
import { usePasswordPolicy } from "@/hooks/use-password-policy";
import { apiErrorMessage } from "@/lib/api-error";
import { registerSchemaFor } from "@/lib/api/auth-schema";
import type { RegisterFormValues } from "@/lib/api/auth-schema";
import { isBreachedPasswordError } from "@/lib/api/password-policy";
import * as m from "@/paraglide/messages";

/** Importing Route directly would create a cycle with index.tsx (as in login-form). */
const routeApi = getRouteApi("/_site/register/");

export function RegisterForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const navigate = useNavigate();
  const search = routeApi.useSearch();
  const registerAccount = useRegister();
  const policy = usePasswordPolicy();
  const { data: capabilities } = useCapabilities();
  // On a 202 (confirmation mail sent) this page shows a notice; null means not submitted
  // yet, or the account was created outright.
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  /*
   * A code is required only for invite-only registration. With registration
   * open the server ignores the field, so requiring it here would invent a
   * rule this instance does not have. If capabilities cannot be read, assume
   * open: the most permissive guess, and the server still refuses if a code
   * is needed.
   */
  const requireInvite = capabilities?.registration === "invite";
  const schema = useMemo(
    () => registerSchemaFor(policy, requireInvite),
    [policy, requireInvite]
  );
  const { control, handleSubmit, setError } = useForm<RegisterFormValues>({
    defaultValues: {
      email: "",
      // Prefilled from the link, so it need not be copied by hand.
      inviteCode: search.invite ?? "",
      password: "",
      username: "",
    },
    resolver: zodResolver(schema),
  });
  const password = useWatch({ control, name: "password" });
  const breached = usePasswordBreach(password, policy);

  const onSubmit = handleSubmit(({ inviteCode, ...values }) => {
    // The password field already shows the breach; the server would only refuse it again.
    if (breached) {
      return;
    }
    registerAccount.mutate(
      {
        ...values,
        // An empty string is not sent. The server ignores it when registration
        // is open, but an empty value would make the request log suggest a
        // code was given.
        invite_code: inviteCode.trim() === "" ? undefined : inviteCode.trim(),
      },
      {
        onError: (error) => {
          if (isBreachedPasswordError(error)) {
            setError("password", {
              message: m.auth_password_breached(),
              type: "server",
            });
          }
        },
        onSuccess: (account) => {
          // `account` is undefined when the server sent a confirmation link
          // instead of creating one outright, so there is nothing to sign in
          // to yet. Going to the sign-in page would suggest otherwise.
          if (account) {
            navigate({ to: "/" });
            return;
          }
          setPendingEmail(values.email);
        },
      }
    );
  });

  // A breached password is already reported on the password field.
  const formError =
    registerAccount.error && !isBreachedPasswordError(registerAccount.error)
      ? apiErrorMessage(registerAccount.error)
      : null;

  /*
   * With registration closed the form should not appear at all: letting
   * someone fill it in only to get a 403 delays what the server already knew.
   * Provider sign-in is unaffected (existing accounts still get in), so this
   * points to the sign-in page instead of only saying it is closed.
   */
  if (capabilities?.registration === "closed") {
    return <RegistrationClosed className={className} {...props} />;
  }

  if (pendingEmail) {
    return (
      <RegistrationPending
        className={className}
        email={pendingEmail}
        {...props}
      />
    );
  }

  return (
    <AuthCard
      className={className}
      {...props}
      description={m.auth_sign_up_description()}
      title={m.auth_create_account_title()}
    >
      <form onSubmit={onSubmit}>
        <FieldGroup>
          {/*
                    At the top: it decides whether one can register at all,
                    and finding a missing code after filling in the rest is
                    the worst order. Not drawn when registration is open.
                  */}
          {requireInvite && (
            <Controller
              control={control}
              name="inviteCode"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="invite-code">
                    {m.auth_invite_code()}
                  </FieldLabel>
                  <Input
                    {...field}
                    aria-invalid={fieldState.invalid}
                    autoComplete="off"
                    id="invite-code"
                  />
                  <FieldDescription>
                    {m.auth_invite_description()}
                  </FieldDescription>
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
          )}

          <Controller
            control={control}
            name="username"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="username">{m.auth_username()}</FieldLabel>
                <Input
                  {...field}
                  aria-invalid={fieldState.invalid}
                  autoComplete="username"
                  id="username"
                  placeholder="alice"
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            control={control}
            name="email"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="email">{m.auth_email()}</FieldLabel>
                <Input
                  {...field}
                  aria-invalid={fieldState.invalid}
                  autoComplete="email"
                  id="email"
                  placeholder="m@example.com"
                  type="email"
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
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="password">{m.auth_password()}</FieldLabel>
                <Input
                  {...field}
                  aria-invalid={fieldState.invalid}
                  autoComplete="new-password"
                  id="password"
                  type="password"
                />
                <PasswordRequirements
                  breached={breached}
                  invalid={fieldState.invalid}
                  policy={policy}
                  value={field.value}
                />
                {fieldState.error?.type === "server" && !breached && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Field>
            {formError && <FieldError>{formError}</FieldError>}

            <Button
              className="w-full"
              disabled={registerAccount.isPending}
              type="submit"
            >
              {registerAccount.isPending
                ? m.auth_creating_account()
                : m.auth_create_account()}
            </Button>

            <FieldDescription className="text-center">
              {m.auth_already_have_account()}{" "}
              <Link className="underline-offset-4 hover:underline" to="/login">
                {m.auth_sign_in_link()}
              </Link>
            </FieldDescription>
          </Field>
        </FieldGroup>
      </form>
    </AuthCard>
  );
}

/** After a 202, waiting for the user to click the confirmation link in their mail. */
function RegistrationPending({
  className,
  email,
  ...props
}: React.ComponentProps<"div"> & { email: string }) {
  return (
    <AuthCard
      className={className}
      {...props}
      description={m.auth_register_pending_description({ email })}
      title={m.auth_register_pending_title()}
    >
      <Link
        className={cn(buttonVariants({ variant: "outline" }), "w-full")}
        to="/login"
      >
        {m.auth_back_to_login()}
      </Link>
    </AuthCard>
  );
}

/** Replaces the form while registration is closed. */
function RegistrationClosed({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <AuthCard
      className={className}
      {...props}
      description={m.auth_registration_closed_description()}
      title={m.auth_registration_closed_title()}
    >
      <Link
        className={cn(buttonVariants({ variant: "outline" }), "w-full")}
        to="/login"
      >
        {m.auth_back_to_login()}
      </Link>
    </AuthCard>
  );
}
