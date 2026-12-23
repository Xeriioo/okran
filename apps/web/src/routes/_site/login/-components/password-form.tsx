import { Link } from "@tanstack/react-router";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@tessera/ui/components/field";
import { Input } from "@tessera/ui/components/input";
import { Controller } from "react-hook-form";
import type { Control } from "react-hook-form";

import { PanelButton } from "@/components/panel-button";
import type { LoginFormValues } from "@/lib/api/auth-schema";
import * as m from "@/paraglide/messages";

/** The name and password half of the sign-in page. Its values live in the caller, so they outlast it. */
export function PasswordForm({
  autoFocus = false,
  control,
  error,
  main,
  offersReset,
  onSubmit,
  pending,
}: {
  /** It was just asked for, so typing can start. */
  autoFocus?: boolean;
  control: Control<LoginFormValues>;
  error: string | null;
  /** No single provider comes first, so its button is the main action. */
  main: boolean;
  offersReset: boolean;
  onSubmit: React.FormEventHandler;
  pending: boolean;
}) {
  return (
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
                autoComplete="username"
                autoFocus={autoFocus}
                id="identifier"
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
        <Controller
          control={control}
          name="password"
          render={({ field, fieldState }) => (
            <Field className="relative" data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="password">{m.auth_password()}</FieldLabel>
              <Input
                {...field}
                aria-invalid={fieldState.invalid}
                autoComplete="current-password"
                id="password"
                type="password"
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              {/*
                After the input in the DOM so Tab goes identifier -> password ->
                this link, but drawn on the label row.
              */}
              {offersReset && (
                <Link
                  className="absolute top-0 right-0 w-auto! text-muted-foreground text-sm leading-snug underline-offset-4 hover:text-foreground hover:underline"
                  to="/forgot-password"
                >
                  {m.auth_forgot_password()}
                </Link>
              )}
            </Field>
          )}
        />
        <Field>
          {error && <FieldError>{error}</FieldError>}
          <PanelButton
            disabled={pending}
            label={pending ? m.auth_signing_in() : m.auth_sign_in()}
            type="submit"
            variant={main ? "default" : "secondary"}
          />
        </Field>
      </FieldGroup>
    </form>
  );
}
