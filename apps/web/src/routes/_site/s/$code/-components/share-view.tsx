import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import {
  Panel,
  PanelTop,
  PanelHeading,
  PanelSkeleton,
  PanelBase,
} from "@/components/panel";
import { PanelButton } from "@/components/panel-button";
import { usePasswordKey } from "@/hooks/use-password-key";
import { useShare } from "@/hooks/use-share";
import type { PublicShare } from "@/hooks/use-share";
import { reportMailedLink } from "@/lib/mailed-link";
import * as m from "@/paraglide/messages";
import { TileHero } from "@/routes/_site/-components/file-tile";

import { EncryptedShare } from "./encrypted-share";
import { LinkShare } from "./link-share";
import { PasswordForm } from "./password-form";
import { RevealedShare } from "./revealed-share";
import { StatusCard } from "./status-card";

interface ApiError {
  status?: number;
}

export function ShareView({ code }: { code: string }) {
  const navigate = useNavigate();
  const [password, setPassword] = useState<string | undefined>();
  const unlock = usePasswordKey(code, setPassword);
  const share = useShare(code, password);

  useMailedReports(share.data);

  // Only the first lookup. While a password is being checked the form stays up,
  // or a wrong one would come back to an empty field.
  if (share.isPending && password === undefined) {
    return <PanelSkeleton />;
  }

  const status =
    share.isError && isApiError(share.error) ? share.error.status : undefined;

  // A wrong password re-triggers the same 401 the initial locked lookup
  // gets, so the only way to tell them apart is whether a password was
  // already tried.
  const wrongPassword = status === 401 && password !== undefined;

  if (share.isError && !wrongPassword) {
    if (status === 429) {
      return (
        <StatusCard
          action={
            <PanelButton
              label={m.share_back_home()}
              onClick={() => navigate({ to: "/s" })}
              variant="secondary"
            />
          }
          description={m.share_rate_limited_description()}
          mark="waiting"
          title={m.share_rate_limited_title()}
        />
      );
    }
    if (status === 410) {
      return (
        <StatusCard
          action={
            <PanelButton
              label={m.share_back_home()}
              onClick={() => navigate({ to: "/s" })}
              variant="secondary"
            />
          }
          description={m.share_gone_description()}
          mark="waiting"
          title={m.share_gone_title()}
        />
      );
    }
    return (
      <StatusCard
        action={
          <PanelButton
            label={m.share_back_home()}
            onClick={() => navigate({ to: "/s" })}
            variant="secondary"
          />
        }
        description={m.share_not_found_description()}
        mark="missing"
        title={m.share_not_found_title()}
      />
    );
  }

  const { data } = share;
  const locked =
    wrongPassword || (data ? data.has_password && !data.unlocked : true);

  if (locked) {
    return (
      <LockedCard
        deriving={unlock.deriving}
        error={wrongPassword}
        onSubmit={unlock.submit}
        pending={share.isFetching}
      />
    );
  }

  if (!data) {
    return null;
  }

  // Until a verdict, download and unlock answer 423. `useShare` polls and
  // swaps in the normal view once the scan is done.
  if (data.scanning) {
    return (
      <StatusCard
        description={m.share_scanning_description()}
        mark="scanning"
        title={m.share_scanning_title()}
      />
    );
  }

  if (data.kind === "link") {
    return <LinkShare code={code} data={data} password={password} />;
  }

  if (data.encryption) {
    return (
      <EncryptedShare
        code={code}
        data={data}
        password={password}
        passwordKey={unlock.key}
      />
    );
  }

  return <RevealedShare code={code} data={data} password={password} />;
}

/** Tells whoever mailed this link that it was opened, once there is a share to see. */
function useMailedReports(data: PublicShare | undefined) {
  const open = data?.unlocked === true;
  // A note is had by reading it; nothing says so later
  const read = open && data.kind === "text";
  useEffect(() => {
    if (open) {
      reportMailedLink("opened");
    }
  }, [open]);
  useEffect(() => {
    if (read) {
      reportMailedLink("done");
    }
  }, [read]);
}

function isApiError(error: unknown): error is ApiError {
  return typeof error === "object" && error !== null && "status" in error;
}

function LockedCard({
  deriving,
  error,
  onSubmit,
  pending,
}: {
  deriving: boolean;
  error: boolean;
  onSubmit: (password: string) => void;
  pending: boolean;
}) {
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
          error={error && !deriving}
          onSubmit={onSubmit}
          pending={pending || deriving}
          pendingLabel={deriving ? m.share_deriving_key() : undefined}
        />
      </PanelBase>
    </Panel>
  );
}
