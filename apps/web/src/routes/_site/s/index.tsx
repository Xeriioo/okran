import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { InputOTP } from "@tessera/ui/components/input-otp";
import { REGEXP_ONLY_DIGITS_AND_CHARS } from "input-otp";
import { useState } from "react";

import { AuthCard } from "@/components/auth-card";
import { CodeSlots } from "@/components/code-slots";
import { useCapabilities } from "@/hooks/use-capabilities";
import * as m from "@/paraglide/messages";

export const Route = createFileRoute("/_site/s/")({
  component: RouteComponent,
});

// Used until `/capabilities` answers, and when it fails: the server default.
const DEFAULT_CODE_LENGTH = 8;

function RouteComponent() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const { data: capabilities } = useCapabilities();
  const codeLength = capabilities?.code_length ?? DEFAULT_CODE_LENGTH;

  const goToShare = (value: string) => {
    if (value.length !== codeLength) {
      return;
    }
    navigate({ params: { code: value }, to: "/s/$code" });
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    goToShare(code);
  };

  const handleChange = (value: string) => {
    const upper = value.toUpperCase().slice(0, codeLength);
    setCode(upper);
    if (upper.length === codeLength) {
      goToShare(upper);
    }
  };

  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <AuthCard
        description={m.share_retrieve_description()}
        title={m.share_retrieve_title()}
      >
        <form onSubmit={handleSubmit}>
          <InputOTP
            aria-label={m.share_code_label()}
            autoCapitalize="characters"
            autoCorrect="off"
            autoFocus
            containerClassName="gap-2"
            inputMode="url"
            key={codeLength}
            lang="en"
            maxLength={codeLength}
            onChange={handleChange}
            pattern={REGEXP_ONLY_DIGITS_AND_CHARS}
            value={code}
          >
            <CodeSlots length={codeLength} />
          </InputOTP>
        </form>
      </AuthCard>
    </div>
  );
}
