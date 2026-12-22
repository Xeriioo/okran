import { Link } from "@tanstack/react-router";
import type { components } from "@tessera/api/schema";
import { Skeleton } from "@tessera/ui/components/skeleton";
import { formatBytes, formatNumber } from "@tessera/ui/lib/format";
import { cn } from "@tessera/ui/lib/utils";

import { RowList } from "@/components/admin/item-row";
import { LoadError } from "@/components/admin/list-state";
import { SECTION_LINK, SurfaceBar } from "@/components/admin/section";
import { StorageRow, storageKind } from "@/components/admin/storage-row";
import type { StorageKind } from "@/components/admin/storage-row";
import {
  isCritical,
  UsageBar,
  usagePercent,
} from "@/components/admin/usage-bar";
import { PanelBase, PanelTop } from "@/components/panel";
import { useStats } from "@/hooks/admin/use-stats";
import { useStorageBackends } from "@/hooks/admin/use-storage-backends";
import { getLocale } from "@/lib/locale";
import * as m from "@/paraglide/messages";

import { NoQuotaWarning } from "./no-quota-warning";

type Backend = components["schemas"]["BackendResponse"];

/** Where content lives: a backend, or the database itself. */
interface StorageLocation {
  kind: StorageKind;
  name: string;
  usedBytes: number;
  /** `null` means no limit. Always `null` for the database row. */
  capacityBytes: number | null;
  /** The database row has none of these flags. */
  isDefault?: boolean;
  readOnly?: boolean;
  reachable?: boolean;
  directAccess?: boolean;
}

/**
 * How full the instance is, on the raised layer, over where that content is stored. An
 * account without `settings:read` gets the figure alone.
 */
export function StoragePanel({
  canReadSettings,
}: {
  canReadSettings: boolean;
}) {
  return (
    <section aria-label={m.dashboard_storage_title()}>
      <PanelTop className="px-4 pt-4 pb-5 sm:px-5">
        <Total canReadSettings={canReadSettings} />
      </PanelTop>
      {canReadSettings && (
        <PanelBase className="gap-1 pt-3 pb-3 sm:pt-3 sm:pb-3">
          <Locations />
        </PanelBase>
      )}
    </section>
  );
}

function Total({ canReadSettings }: { canReadSettings: boolean }) {
  const stats = useStats();

  if (stats.isError) {
    return <LoadError>{m.dashboard_stats_load_error()}</LoadError>;
  }
  if (!stats.data) {
    return <Skeleton className="h-24" />;
  }

  const { stored_bytes: used } = stats.data;
  const quota = stats.data.quota_bytes ?? null;

  return (
    <div className="flex flex-col">
      <h2 className="text-muted-foreground text-sm">
        {m.dashboard_stats_stored()}
      </h2>
      <p className="mt-1 mb-2 text-[2rem] leading-10 tracking-tight tabular-nums">
        {formatBytes(used)}
      </p>
      {/* `null` means no quota is set: said plainly, not drawn as a ratio against 0. */}
      {quota === null ? (
        <p className="text-muted-foreground text-sm">
          {m.dashboard_stats_stored_no_quota()}
        </p>
      ) : (
        <>
          <UsageBar
            name={m.dashboard_stats_stored()}
            total={quota}
            used={used}
          />
          <p
            className={cn(
              "mt-0.5 text-sm tabular-nums",
              isCritical(used, quota)
                ? "text-destructive"
                : "text-muted-foreground"
            )}
          >
            {m.dashboard_stats_stored_quota({
              amount: formatBytes(quota),
              percent: formatNumber(usagePercent(used, quota), getLocale()),
            })}
          </p>
        </>
      )}
      {canReadSettings && <NoQuotaWarning />}
    </div>
  );
}

function Locations() {
  const backends = useStorageBackends();
  const stats = useStats();

  return (
    <>
      <SurfaceBar
        action={
          <Link className={SECTION_LINK} to="/admin/settings/storage">
            {m.dashboard_storage_manage()}
          </Link>
        }
      >
        <h3 className="text-muted-foreground text-sm">
          {m.settings_storage_backends_card_title()}
        </h3>
      </SurfaceBar>
      {backends.isPending && <Skeleton className="h-16" />}
      {backends.isError && (
        <LoadError>{m.settings_storage_backends_load_error()}</LoadError>
      )}
      {backends.data && (
        <LocationList
          locations={buildLocations(backends.data, stats.data?.stored_bytes)}
        />
      )}
    </>
  );
}

/**
 * Each backend, plus the database.
 *
 * Text and files under `share.inline_threshold_bytes` are stored in the database, on
 * no backend, but count toward the total. No endpoint reports that figure, so it is
 * derived as total minus backends. Uploads in progress are already on a backend but
 * not yet in the total, which can make it negative; it is then treated as 0 and not
 * drawn.
 */
function buildLocations(
  backends: Backend[],
  storedBytes: number | undefined
): StorageLocation[] {
  const locations: StorageLocation[] = backends.map((backend) => ({
    capacityBytes: backend.capacity_bytes ?? null,
    directAccess: backend.direct_access,
    isDefault: backend.is_default,
    kind: storageKind(backend.url),
    name: backend.name,
    reachable: backend.reachable,
    readOnly: backend.read_only,
    usedBytes: backend.used_bytes,
  }));
  if (storedBytes === undefined) {
    return locations;
  }
  const onBackends = backends.reduce(
    (sum, backend) => sum + backend.used_bytes,
    0
  );
  const inDatabase = storedBytes - onBackends;
  if (inDatabase > 0) {
    locations.push({
      capacityBytes: null,
      kind: "database",
      name: m.dashboard_storage_database(),
      usedBytes: inDatabase,
    });
  }
  return locations;
}

function LocationList({ locations }: { locations: StorageLocation[] }) {
  const total = locations.reduce(
    (sum, location) => sum + location.usedBytes,
    0
  );
  const isSplit = total > 0 && locations.length > 1;

  return (
    <RowList>
      {locations.map((location) => (
        <StorageRow
          capacity={location.capacityBytes}
          detail={locationDetail(location, isSplit, total)}
          key={location.name}
          kind={location.kind}
          name={location.name}
          problem={
            // Its shares all answer 503 while everything else looks normal.
            location.reachable === false
              ? m.dashboard_storage_backend_unreachable({ name: location.name })
              : null
          }
          used={location.usedBytes}
        />
      ))}
    </RowList>
  );
}

/** What sets this location apart. "Default" means something only beside another one. */
function locationDetail(
  location: StorageLocation,
  isSplit: boolean,
  total: number
): string[] {
  if (location.kind === "database") {
    return [m.dashboard_storage_backends_note()];
  }
  const detail: string[] = [];
  if (location.capacityBytes === null && isSplit) {
    detail.push(
      m.dashboard_storage_location_of_total({
        percent: formatNumber(
          usagePercent(location.usedBytes, total),
          getLocale()
        ),
      })
    );
  }
  if (location.isDefault && isSplit) {
    detail.push(m.settings_storage_backends_default_badge());
  }
  if (location.readOnly) {
    detail.push(m.settings_storage_backends_read_only_badge());
  }
  if (location.directAccess) {
    detail.push(m.settings_storage_backends_direct_access_badge());
  }
  return detail;
}
