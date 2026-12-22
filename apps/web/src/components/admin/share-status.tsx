import { IconAlertTriangle } from "@tabler/icons-react";
import type { components } from "@tessera/api/schema";
import { cn } from "@tessera/ui/lib/utils";

import { ALERT_TEXT } from "@/components/admin/tone";
import * as m from "@/paraglide/messages";

type AdminShare = components["schemas"]["AdminShareResponse"];
type AdminShareStatus = components["schemas"]["AdminShareStatus"];

/**
 * A share's state as plain text. Expiring or running out of downloads is the normal
 * lifecycle, so those are only words; being disabled by the malware scanner needs
 * someone to act, so that one alone is red.
 *
 * `quietAvailable` leaves "Available" to screen readers, for the phone list where it
 * would be repeated under every row.
 */
export function ShareStatus({
  share,
  quietAvailable = false,
}: {
  share: Pick<AdminShare, "status" | "scan_state" | "scan_detail">;
  quietAvailable?: boolean;
}) {
  const { status } = share;
  const label = statusLabel(status);
  const threat = share.scan_state === "infected" ? share.scan_detail : null;

  if (status === "available" && quietAvailable) {
    return <span className="sr-only">{label}</span>;
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5">
      <span
        className={cn(
          "inline-flex items-center gap-1.5",
          status === "available" && "text-muted-foreground",
          status === "disabled" && ["font-medium", ALERT_TEXT]
        )}
      >
        {status === "disabled" && (
          <IconAlertTriangle className="size-3.5 shrink-0" />
        )}
        {label}
      </span>
      {/* The scanner's name for what it found, so the admin knows what was caught. */}
      {share.scan_state === "infected" && (
        <span className="font-mono text-xs">
          {threat
            ? m.all_shares_scan_infected({ threat })
            : m.all_shares_scan_infected_unknown()}
        </span>
      )}
    </span>
  );
}

function statusLabel(status: AdminShareStatus): string {
  switch (status) {
    case "available": {
      return m.all_shares_status_available();
    }
    case "disabled": {
      return m.all_shares_status_disabled();
    }
    case "expired": {
      return m.all_shares_status_expired();
    }
    case "exhausted": {
      return m.all_shares_status_exhausted();
    }
    default: {
      return status;
    }
  }
}
