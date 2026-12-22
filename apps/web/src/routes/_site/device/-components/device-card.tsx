import { useNavigate } from "@tanstack/react-router";
import { Button } from "@tessera/ui/components/button";
import { InputOTP } from "@tessera/ui/components/input-otp";
import { REGEXP_ONLY_CHARS } from "input-otp";
import { ShieldAlert } from "lucide-react";
import { useState } from "react";

import { AuthCard } from "@/components/auth-card";
import { CodeSlots } from "@/components/code-slots";
import { useDateTimeFormatter } from "@/hooks/use-date-time-formatter";
import {
  useAnswerDeviceAuthorization,
  useDeviceAuthorization,
} from "@/hooks/use-device-authorization";
import { apiErrorMessage } from "@/lib/api-error";
import * as m from "@/paraglide/messages";

/** Letters in a code, without its dash; `USER_CODE_LEN` on the server. */
const CODE_LENGTH = 8;
const HALF = CODE_LENGTH / 2;

/** `wdjb-mjht` → `WDJBMJHT`, the way the server reads it too. */
function normalize(code: string): string {
  return code.replaceAll(/[^a-z]/giu, "").toUpperCase();
}

export function DeviceCard({ code }: { code: string | undefined }) {
  const normalized = code === undefined ? "" : normalize(code);
  if (normalized.length !== CODE_LENGTH) {
    return <EnterCode />;
  }
  // Keyed on the code so entering another one starts from a clean slate.
  return <Confirm code={normalized} key={normalized} />;
}

function EnterCode() {
  const navigate = useNavigate();
  const [value, setValue] = useState("");

  const handleChange = (next: string) => {
    const upper = normalize(next).slice(0, CODE_LENGTH);
    setValue(upper);
    if (upper.length === CODE_LENGTH) {
      navigate({
        search: { code: `${upper.slice(0, HALF)}-${upper.slice(HALF)}` },
        to: "/device",
      });
    }
  };

  return (
    <AuthCard
      description={m.device_enter_description()}
      title={m.device_title()}
    >
      <InputOTP
        aria-label={m.device_code_label()}
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect="off"
        autoFocus
        containerClassName="gap-2"
        lang="en"
        maxLength={CODE_LENGTH}
        onChange={handleChange}
        pattern={REGEXP_ONLY_CHARS}
        value={value}
      >
        <CodeSlots length={CODE_LENGTH} />
      </InputOTP>
    </AuthCard>
  );
}

function Confirm({ code }: { code: string }) {
  const navigate = useNavigate();
  const formatDate = useDateTimeFormatter();
  const request = useDeviceAuthorization(code);
  const answer = useAnswerDeviceAuthorization();

  const enterAnother = () => navigate({ search: {}, to: "/device" });

  if (answer.isSuccess) {
    return answer.data ? (
      <AuthCard
        description={m.device_approved_description()}
        title={m.device_approved_title()}
      />
    ) : (
      <AuthCard
        description={m.device_denied_description()}
        title={m.device_denied_title()}
      />
    );
  }

  if (request.isError) {
    return (
      <AuthCard description={m.device_not_found()} title={m.device_title()}>
        <Button className="w-full" onClick={enterAnother} variant="outline">
          {m.device_try_another()}
        </Button>
      </AuthCard>
    );
  }

  const pending = request.data;
  const display = `${code.slice(0, HALF)}-${code.slice(HALF)}`;

  return (
    <AuthCard
      aria-busy={request.isPending}
      description={m.device_confirm_description()}
      title={m.device_confirm_title()}
    >
      <div className="flex flex-col gap-5">
        <p className="rounded-md border bg-muted/40 py-4 text-center font-mono text-2xl tracking-widest">
          {display}
        </p>
        <div>
          <p className="truncate font-medium">{pending?.client_name ?? "…"}</p>
          <p className="mt-0.5 text-muted-foreground text-sm tabular-nums">
            {pending
              ? `${pending.requested_from} · ${formatDate(pending.created_at)}`
              : "…"}
          </p>
        </div>
        <p className="flex items-start gap-2 text-muted-foreground text-sm">
          <ShieldAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {m.device_warning()}
        </p>
        {answer.isError ? (
          <p className="text-destructive text-sm" role="alert">
            {apiErrorMessage(answer.error, m.common_try_again())}
          </p>
        ) : null}
        <div className="flex gap-2">
          <Button
            className="flex-1"
            disabled={!pending || answer.isPending}
            onClick={() => answer.mutate({ approve: false, code })}
            size="lg"
            variant="outline"
          >
            {m.device_deny()}
          </Button>
          <Button
            className="flex-1"
            disabled={!pending || answer.isPending}
            onClick={() => answer.mutate({ approve: true, code })}
            size="lg"
          >
            {m.device_approve()}
          </Button>
        </div>
      </div>
    </AuthCard>
  );
}
