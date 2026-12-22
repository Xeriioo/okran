import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "@tanstack/react-router";
import { usePasswordReset } from "@tessera/auth/hooks";
import { Button } from "@tessera/ui/components/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@tessera/ui/components/field";
import { Input } from "@tessera/ui/components/input";
import { toast } from "@tessera/ui/components/toast";
import { useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { AuthCard } from "@/components/auth-card";
import { PasswordRequirements } from "@/components/password-requirements";
import { usePasswordBreach } from "@/hooks/use-password-breach";
import { usePasswordPolicy } from "@/hooks/use-password-policy";
import { apiErrorMessage } from "@/lib/api-error";
import {
  isBreachedPasswordError,
  passwordSchemaFor,
} from "@/lib/api/password-policy";
import * as m from "@/paraglide/messages";

interface ResetFormValues {
  confirmPassword: string;
  password: string;
}

export function PasswordResetForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const navigate = useNavigate();
  const policy = usePasswordPolicy();
  const resetMutation = usePasswordReset();

  const tokenFromUrl = useMemo(() => {
    if (typeof window === "undefined") {
      return null;
    }
    const token = new URLSearchParams(window.location.search).get("token");
    window.history.replaceState({}, "", "/reset-password");
    return token;
  }, []);

  const schema = useMemo(
    () =>
      z
        .object({
          confirmPassword: z.string(),
          password: passwordSchemaFor(policy),
        })
        .refine((data) => data.password === data.confirmPassword, {
          message: m.auth_password_mismatch(),
          path: ["confirmPassword"],
        }),
    [policy]
  );

  const { control, handleSubmit, setError } = useForm<ResetFormValues>({
    defaultValues: { confirmPassword: "", password: "" },
    resolver: zodResolver(schema),
  });
  const password = useWatch({ control, name: "password" });
  const breached = usePasswordBreach(password, policy);

  const onSubmit = handleSubmit((values) => {
    // Already shown under the field; the server would only say it again.
    if (breached) {
      return;
    }
    if (!tokenFromUrl) {
      toast.add({
        // No token and a dead token are the same to the user: this link does not
        // work, request a new one.
        description: m.api_error_reset_link_unusable(),
        title: m.auth_error(),
        type: "error",
      });
      return;
    }

    resetMutation.mutate(
      { password: values.password, token: tokenFromUrl },
      {
        onError: (error) => {
          // Marked on the field like any other refused password: the token
          // is still good, so choosing another one and resubmitting works.
          if (isBreachedPasswordError(error)) {
            setError("password", {
              message: m.auth_password_breached(),
              type: "server",
            });
            return;
          }
          toast.add({
            description: apiErrorMessage(error),
            title: m.auth_error(),
            type: "error",
          });
        },
        onSuccess: () => {
          toast.add({
            description: m.auth_password_reset_success(),
            title: m.auth_success(),
            type: "success",
          });
          navigate({ to: "/login" });
        },
      }
    );
  });

  if (!tokenFromUrl) {
    return (
      <AuthCard
        className={className}
        {...props}
        description={m.auth_password_reset_invalid_link()}
        title={m.auth_error()}
      />
    );
  }

  const formError =
    resetMutation.error && !isBreachedPasswordError(resetMutation.error)
      ? apiErrorMessage(resetMutation.error)
      : null;

  return (
    <AuthCard
      className={className}
      {...props}
      description={m.auth_enter_new_password()}
      title={m.auth_reset_password()}
    >
      <form onSubmit={onSubmit}>
        <FieldGroup>
          <Controller
            control={control}
            name="password"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="password">{m.auth_password()}</FieldLabel>
                <Input
                  {...field}
                  aria-invalid={fieldState.invalid}
                  id="password"
                  placeholder={m.auth_enter_password()}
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

          <Controller
            control={control}
            name="confirmPassword"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="confirmPassword">
                  {m.auth_confirm_password()}
                </FieldLabel>
                <Input
                  {...field}
                  aria-invalid={fieldState.invalid}
                  id="confirmPassword"
                  placeholder={m.auth_confirm_password()}
                  type="password"
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Field>
            {formError && <FieldError>{formError}</FieldError>}

            <Button
              className="w-full"
              disabled={resetMutation.isPending}
              type="submit"
            >
              {resetMutation.isPending
                ? m.auth_resetting()
                : m.auth_reset_password()}
            </Button>

            <FieldDescription className="text-center">
              <Link className="underline-offset-4 hover:underline" to="/login">
                {m.auth_back_to_login()}
              </Link>
            </FieldDescription>
          </Field>
        </FieldGroup>
      </form>
    </AuthCard>
  );
}
