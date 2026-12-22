import type { components } from "@tessera/api/schema";

import { useDateTimeFormatter } from "@/hooks/use-date-time-formatter";
import { ownerLabel } from "@/lib/admin/admin-shares";
import type { AdminShare } from "@/lib/admin/admin-shares";
import * as m from "@/paraglide/messages";

type AdminShareStatus = components["schemas"]["AdminShareStatus"];

/**
 * The line under a share's name: who uploaded it, then why it can no longer be opened
 * and when its record goes ("why is this expired one still here": the row is kept
 * until that date).
 *
 * Expiring is the normal lifecycle, so it is only words. A share the malware scanner
 * disabled needs someone to act: its line turns red and names what was found.
 */
export function ShareDetail({ share }: { share: AdminShare }) {
  const formatDate = useDateTimeFormatter();
  const { status } = share;

  if (status === "available") {
    return (
      <>
        {ownerLabel(share)}
        <span className="sr-only"> · {m.all_shares_status_available()}</span>
      </>
    );
  }

  const parts = [
    statusLabel(status),
    scanLabel(share),
    share.purges_at &&
      m.all_shares_purges_at({ date: formatDate(share.purges_at) }),
  ];
  const line = [ownerLabel(share), ...parts].filter(Boolean).join(" · ");

  return status === "disabled" ? (
    <span className="text-destructive">{line}</span>
  ) : (
    line
  );
}

/** The scanner's name for what it found, so the admin knows what was caught. */
function scanLabel(share: AdminShare): string | null {
  if (share.scan_state !== "infected") {
    return null;
  }
  return share.scan_detail
    ? m.all_shares_scan_infected({ threat: share.scan_detail })
    : m.all_shares_scan_infected_unknown();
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
