import { LockKeyhole } from "lucide-react";
import { useState } from "react";

import { useDateTimeFormatter } from "@/hooks/use-date-time-formatter";
import { getLocale } from "@/lib/locale";
import * as m from "@/paraglide/messages";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
/** Past this "in 74 days" says less than the date does. */
const RELATIVE_DAYS = 30;

/**
 * The small print at the foot of the stub: only the terms that apply. A share
 * that never expires, or can be opened any number of times, has nothing to say.
 */
export function ShareTerms({
  encrypted = false,
  expiresAt,
  usesRemaining,
}: {
  encrypted?: boolean;
  expiresAt?: string | null;
  usesRemaining?: number | null;
}) {
  // The last retrieval gets its own notice beside the button
  const limited =
    usesRemaining !== null && usesRemaining !== undefined && usesRemaining > 1;
  if (!(encrypted || expiresAt || limited)) {
    return null;
  }
  return (
    <ul className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-muted-foreground text-xs">
      {expiresAt && (
        <li>
          <Expiry expiresAt={expiresAt} />
        </li>
      )}
      {limited && <li>{m.share_uses_remaining({ count: usesRemaining })}</li>}
      {encrypted && (
        <li className="flex items-center gap-1">
          <LockKeyhole aria-hidden="true" className="size-3" />
          {m.share_encrypted_badge()}
        </li>
      )}
    </ul>
  );
}

function Expiry({ expiresAt }: { expiresAt: string }) {
  const formatDate = useDateTimeFormatter();
  // oxlint-disable-next-line react/hook-use-state -- read once: the wording does not need to tick while the page is open
  const [now] = useState(() => Date.now());
  const exact = formatDate(expiresAt);
  const date = relativeTime(Date.parse(expiresAt) - now) ?? exact;
  return (
    <time dateTime={expiresAt} title={exact}>
      {m.share_expires_at({ date })}
    </time>
  );
}

/** "in 7 days", or nothing when the plain date is clearer. */
function relativeTime(remaining: number): string | null {
  if (remaining > RELATIVE_DAYS * DAY_MS) {
    return null;
  }
  const format = new Intl.RelativeTimeFormat(getLocale());
  if (remaining >= 2 * DAY_MS) {
    return format.format(Math.round(remaining / DAY_MS), "day");
  }
  if (remaining >= 2 * HOUR_MS) {
    return format.format(Math.round(remaining / HOUR_MS), "hour");
  }
  return format.format(
    Math.max(Math.round(remaining / MINUTE_MS), 1),
    "minute"
  );
}
