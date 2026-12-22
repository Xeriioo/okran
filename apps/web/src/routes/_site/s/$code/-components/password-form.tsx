import { Field, FieldError } from "@tessera/ui/components/field";
import { Input } from "@tessera/ui/components/input";
import { Eye, EyeOff } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";

import * as m from "@/paraglide/messages";
import { StubButton } from "@/routes/_site/-components/stub-button";

/**
 * Share passwords have no fixed length (the backend only requires at least 4
 * characters), so this is a normal password input, not a fixed-cell OTP input.
 */
export function PasswordForm({
  error,
  onSubmit,
  pending,
  pendingLabel,
}: {
  error: boolean;
  onSubmit: (password: string) => void;
  pending: boolean;
  /** What the button says while busy, when it is not just unlocking. */
  pendingLabel?: string;
}) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onSubmit(password);
  };

  return (
    <form className="flex flex-col gap-3" onSubmit={handleSubmit}>
      <Field data-invalid={error}>
        <motion.div
          animate={{ x: error ? [0, -6, 5, -3, 0] : 0 }}
          className="relative"
          transition={{ duration: 0.32, ease: "easeOut" }}
        >
          {/* 16px text: iOS zooms the page into any input smaller than that */}
          <Input
            aria-invalid={error}
            aria-label={m.share_password_placeholder()}
            autoComplete="off"
            autoFocus
            className="h-12 rounded-lg pr-12 pl-3.5 text-base"
            onChange={(event) => setPassword(event.target.value)}
            placeholder={m.share_password_placeholder()}
            type={showPassword ? "text" : "password"}
            value={password}
          />
          <button
            aria-label={
              showPassword
                ? m.upload_result_password_hide()
                : m.upload_result_password_show()
            }
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            onClick={() => setShowPassword((value) => !value)}
            type="button"
          >
            {showPassword ? (
              <EyeOff className="size-4.5" />
            ) : (
              <Eye className="size-4.5" />
            )}
          </button>
        </motion.div>
        {error && (
          <FieldError className="text-sm">
            {m.share_password_incorrect()}
          </FieldError>
        )}
      </Field>
      <StubButton
        disabled={pending || password.length === 0}
        label={
          pending ? (pendingLabel ?? m.share_unlocking()) : m.share_unlock()
        }
        type="submit"
      />
    </form>
  );
}
