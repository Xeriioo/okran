import { useState } from "react";

import {
  Panel,
  PanelBase,
  PanelHeading,
  PanelSkeleton,
  PanelTop,
} from "@/components/panel";
import { usePublicRequest } from "@/hooks/use-requests";
import { apiErrorCode } from "@/lib/api-error";
import * as m from "@/paraglide/messages";
import { TileHero } from "@/routes/_site/-components/file-tile";
import { PasswordForm } from "@/routes/_site/s/$code/-components/password-form";
import { StatusCard } from "@/routes/_site/s/$code/-components/status-card";

import { AnswerRequest } from "./answer-request";

/** The page a request link opens: what is asked for, and where to drop it. */
export function RequestView({ code }: { code: string }) {
  const [password, setPassword] = useState<string>();
  const request = usePublicRequest(code, password);

  if (request.isPending && password === undefined) {
    return <PanelSkeleton />;
  }

  const wrong = apiErrorCode(request.error) === "request_password_incorrect";
  if (request.isError && !wrong) {
    return <Refusal error={request.error} />;
  }

  const { data } = request;
  if (!data?.unlocked) {
    return (
      <Panel>
        <PanelTop>
          <TileHero mark="locked" />
          <PanelHeading title={m.share_locked_title()}>
            <p>{m.share_locked_description()}</p>
          </PanelHeading>
        </PanelTop>
        <PanelBase>
          <PasswordForm
            error={wrong}
            onSubmit={setPassword}
            pending={request.isFetching}
          />
        </PanelBase>
      </Panel>
    );
  }
  return <AnswerRequest password={password} request={data} />;
}

/** Why it takes nothing. There is no button: nothing here is theirs to do. */
function Refusal({ error }: { error: unknown }) {
  switch (apiErrorCode(error)) {
    case "too_many_requests": {
      return (
        <StatusCard
          description={m.share_rate_limited_description()}
          mark="waiting"
          title={m.share_rate_limited_title()}
        />
      );
    }
    case "request_closed":
    case "request_expired":
    case "request_full": {
      return (
        <StatusCard
          description={m.request_over_description()}
          mark="waiting"
          title={m.request_over_title()}
        />
      );
    }
    default: {
      return (
        <StatusCard
          description={m.request_missing_description()}
          mark="missing"
          title={m.request_missing_title()}
        />
      );
    }
  }
}
