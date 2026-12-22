import type { components } from "@tessera/api/schema";
import { Skeleton } from "@tessera/ui/components/skeleton";
import { formatNumber } from "@tessera/ui/lib/format";

import { LoadError } from "@/components/admin/list-state";
import { useScanner } from "@/hooks/admin/use-scanner";
import { useDateTimeFormatter } from "@/hooks/use-date-time-formatter";
import { getLocale } from "@/lib/locale";
import * as m from "@/paraglide/messages";

import { SettingsNotice } from "./form-fields";
import { SettingsCard } from "./settings-page";

type Scanner = components["schemas"]["ScannerResponse"];

/**
 * Whether the scanner answered the last time it was asked, and how much is
 * waiting on it. Hidden while `scan.url` is empty: the server then says nothing
 * about a scanner, and the form above already says scanning is off.
 *
 * A saved `scan.url` is not probed, so a wrong address shows up here as the
 * scanner not answering, not as an error on the form.
 */
export function ScannerStatusCard() {
  const scanner = useScanner();
  const locale = getLocale();

  if (scanner.data && !scanner.data.enabled) {
    return null;
  }

  return (
    <SettingsCard
      description={m.settings_scanner_status_description()}
      title={m.settings_scanner_status_title()}
    >
      {scanner.isPending && <Skeleton className="h-16" />}
      {scanner.isError && (
        <LoadError>{m.settings_scanner_status_load_error()}</LoadError>
      )}
      {scanner.data && (
        <div className="mt-1.5 flex flex-col gap-2">
          <Reachability scanner={scanner.data} />
          <dl className="flex flex-col text-sm">
            <Count
              label={m.settings_scanner_status_pending()}
              value={formatNumber(scanner.data.pending, locale)}
            />
            <Count
              label={m.settings_scanner_status_deferred()}
              value={formatNumber(scanner.data.deferred, locale)}
            />
          </dl>
        </div>
      )}
    </SettingsCard>
  );
}

/** A plain line while it answers; only a scanner that is down gets a notice. */
function Reachability({ scanner }: { scanner: Scanner }) {
  const formatDateTime = useDateTimeFormatter();
  const checked = scanner.last_checked_at
    ? m.settings_scanner_status_last_checked({
        time: formatDateTime(scanner.last_checked_at),
      })
    : null;

  if (scanner.reachable) {
    return (
      <p className="text-sm">
        {m.settings_scanner_status_ok()}
        <span className="block text-muted-foreground">
          {checked ?? m.settings_scanner_status_not_checked()}
        </span>
      </p>
    );
  }

  return (
    <SettingsNotice title={m.settings_scanner_status_down()} tone="danger">
      <p>{m.settings_scanner_status_down_body()}</p>
      {scanner.last_error && (
        <p className="mt-1 break-words font-mono text-xs">
          {scanner.last_error}
        </p>
      )}
      {checked && <p className="mt-1 text-xs">{checked}</p>}
    </SettingsNotice>
  );
}

function Count({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
