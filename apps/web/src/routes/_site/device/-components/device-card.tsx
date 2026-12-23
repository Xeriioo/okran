import { IconBan, IconCheck, IconTerminal2 } from "@tabler/icons-react";
import { useNavigate } from "@tanstack/react-router";
import { InputOTP } from "@tessera/ui/components/input-otp";
import { REGEXP_ONLY_CHARS } from "input-otp";
import { useState } from "react";

import { AuthCard } from "@/components/auth-card";
import { CodeSlots } from "@/components/code-slots";
import { PanelButton } from "@/components/panel-button";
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
      icon={IconTerminal2}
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
        icon={IconCheck}
        title={m.device_approved_title()}
        tone="success"
      />
    ) : (
      <AuthCard
        description={m.device_denied_description()}
        icon={IconBan}
        title={m.device_denied_title()}
      />
    );
  }

  if (request.isError) {
    return (
      <AuthCard
        description={m.device_not_found()}
        icon={IconTerminal2}
        title={m.device_title()}
      >
        <PanelButton
          label={m.device_try_another()}
          onClick={enterAnother}
          variant="secondary"
        />
      </AuthCard>
    );
  }

  const pending = request.data;
  const display = `${code.slice(0, HALF)}-${code.slice(HALF)}`;

  return (
    <AuthCard
      aria-busy={request.isPending}
      description={m.device_confirm_description()}
      icon={IconTerminal2}
      title={m.device_confirm_title()}
    >
      <p className="pt-1 text-center font-medium font-mono text-3xl leading-tight tracking-wide">
        {display}
      </p>
      <div className="text-center text-sm">
        <p className="truncate">{pending?.client_name ?? "…"}</p>
        <p className="text-muted-foreground tabular-nums">
          {pending
            ? `${pending.requested_from} · ${formatDate(pending.created_at)}`
            : "…"}
        </p>
      </div>
      <p className="mt-1.5 text-balance border-t pt-5 text-center text-muted-foreground text-sm">
        {m.device_warning()}
      </p>
      {answer.isError ? (
        <p className="text-destructive text-sm" role="alert">
          {apiErrorMessage(answer.error, m.common_try_again())}
        </p>
      ) : null}
      <div className="flex gap-2">
        <PanelButton
          className="w-auto flex-1"
          disabled={!pending || answer.isPending}
          label={m.device_deny()}
          onClick={() => answer.mutate({ approve: false, code })}
          variant="outline"
        />
        <PanelButton
          className="w-auto flex-1"
          disabled={!pending || answer.isPending}
          label={m.device_approve()}
          onClick={() => answer.mutate({ approve: true, code })}
        />
      </div>
    </AuthCard>
  );
}
