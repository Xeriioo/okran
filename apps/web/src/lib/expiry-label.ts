import { getLocale } from "@/lib/locale";
import * as m from "@/paraglide/messages";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** Whether the expiry has passed, to colour the label. */
export function isExpired(expiresAt: string | null | undefined): boolean {
  return !!expiresAt && new Date(expiresAt).getTime() <= Date.now();
}

/**
 * A relative phrase like "expires in 3 days". The list is a snapshot, checked
 * against the server only when management opens.
 */
export function expiryLabel(expiresAt: string | null | undefined): string {
  if (!expiresAt) {
    return m.recent_shares_never_expires();
  }
  if (isExpired(expiresAt)) {
    return m.recent_shares_expired();
  }
  return m.recent_shares_expires({ when: timeUntil(expiresAt) });
}

/** How far away a future moment is, as in "in 3 days", under a heading that says what happens then. */
export function timeUntil(moment: string): string {
  return distance(new Date(moment).getTime() - Date.now(), 1);
}

/** How long ago a past moment was, as in "3 days ago". */
export function timeSince(moment: string): string {
  return distance(Date.now() - new Date(moment).getTime(), -1);
}

/** Never under a minute, so a moment does not read as "in 0 minutes". */
function distance(length: number, direction: 1 | -1): string {
  const format = new Intl.RelativeTimeFormat(getLocale(), { numeric: "auto" });
  if (length >= DAY_MS) {
    return format.format(direction * Math.round(length / DAY_MS), "day");
  }
  if (length >= HOUR_MS) {
    return format.format(direction * Math.round(length / HOUR_MS), "hour");
  }
  return format.format(
    direction * Math.max(1, Math.round(length / MINUTE_MS)),
    "minute"
  );
}
