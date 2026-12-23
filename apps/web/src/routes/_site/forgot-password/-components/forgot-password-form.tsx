import { zodResolver } from "@hookform/resolvers/zod";
import { IconMail, IconMailForward } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import type { PasswordResetRequestError } from "@tessera/auth/hooks";
import { useRequestPasswordReset } from "@tessera/auth/hooks";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@tessera/ui/components/field";
import { Input } from "@tessera/ui/components/input";
import { Controller, useForm } from "react-hook-form";

import { AuthCard } from "@/components/auth-card";
import { PanelButton } from "@/components/panel-button";
import { useCapabilities } from "@/hooks/use-capabilities";
import { apiErrorMessage } from "@/lib/api-error";
import type { ForgotPasswordFormValues } from "@/lib/api/auth-schema";
import { forgotPasswordSchema } from "@/lib/api/auth-schema";
import * as m from "@/paraglide/messages";

const SECONDS_PER_MINUTE = 60;

function errorDescription(error: PasswordResetRequestError): string {
  switch (error.code) {
    case "too_many_requests": {
      const minutes = Math.max(
        1,
        Math.ceil(
          (error.retryAfterSeconds ?? SECONDS_PER_MINUTE) / SECONDS_PER_MINUTE
        )
      );
      return m.auth_reset_request_throttled({ minutes });
    }
    // 404: this instance has no mail configured. capabilities should already hide the
    // link; this guards against a stale cache.
    case "not_found": {
      return m.auth_reset_request_unavailable();
    }
    default: {
      return apiErrorMessage(error, m.common_try_again());
    }
  }
}

export function ForgotPasswordForm() {
  const { data: capabilities } = useCapabilities();
  const requestReset = useRequestPasswordReset();
  const { control, handleSubmit } = useForm<ForgotPasswordFormValues>({
    defaultValues: { email: "" },
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = handleSubmit((values) => {
    requestReset.mutate(values);
  });

  const formError = requestReset.isError
    ? errorDescription(requestReset.error as PasswordResetRequestError)
    : null;

  return (
    <AuthCard
      description={
        requestReset.isSuccess
          ? m.auth_reset_link_sent_description()
          : m.auth_forgot_password_description()
      }
      footer={<Link to="/login">{m.auth_back_to_login()}</Link>}
      icon={requestReset.isSuccess ? IconMailForward : IconMail}
      title={
        requestReset.isSuccess
          ? m.auth_reset_link_sent_title()
          : m.auth_forgot_password_title()
      }
    >
      {requestReset.isSuccess ? null : (
        <form onSubmit={onSubmit}>
          <FieldGroup>
            <Controller
              control={control}
              name="email"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="email">{m.auth_email()}</FieldLabel>
                  <Input
                    {...field}
                    aria-invalid={fieldState.invalid}
                    id="email"
                    type="email"
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            <Field>
              {formError && <FieldError>{formError}</FieldError>}

              <PanelButton
                disabled={
                  requestReset.isPending ||
                  capabilities?.password_reset === false
                }
                label={
                  requestReset.isPending
                    ? m.auth_sending_reset_link()
                    : m.auth_send_reset_link()
                }
                type="submit"
              />
            </Field>
          </FieldGroup>
        </form>
      )}
    </AuthCard>
  );
}
