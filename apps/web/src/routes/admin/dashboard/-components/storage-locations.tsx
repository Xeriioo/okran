import { Link } from "@tanstack/react-router";
import type { components } from "@tessera/api/schema";
import { Skeleton } from "@tessera/ui/components/skeleton";
import { formatNumber } from "@tessera/ui/lib/format";

import { LoadError } from "@/components/admin/list-state";
import { Section, SECTION_LINK } from "@/components/admin/section";
import { StorageRow, storageKind } from "@/components/admin/storage-row";
import type { StorageKind } from "@/components/admin/storage-row";
import { usagePercent, WARN_PERCENT } from "@/components/admin/usage-bar";
import { useStats } from "@/hooks/admin/use-stats";
import { useStorageBackends } from "@/hooks/admin/use-storage-backends";
import { getLocale } from "@/lib/locale";
import * as m from "@/paraglide/messages";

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
 * Where the instance's content is stored, a row for each place.
 *
 * Needs `/admin/storage/backends` (`settings:read`), so the caller mounts it only for
 * accounts that hold it.
 */
export function StorageLocations() {
  const backends = useStorageBackends();
  const stats = useStats();

  return (
    <Section
      action={
        <Link className={SECTION_LINK} to="/admin/settings/storage">
          {m.dashboard_storage_manage()}
        </Link>
      }
      title={m.dashboard_storage_title()}
    >
      {backends.isPending && <Skeleton className="h-16" />}
      {backends.isError && (
        <LoadError>{m.settings_storage_backends_load_error()}</LoadError>
      )}
      {backends.data && (
        <LocationList
          locations={buildLocations(backends.data, stats.data?.stored_bytes)}
        />
      )}
    </Section>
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
    <ul className="divide-y border-t">
      {locations.map((location) => (
        <LocationRow
          isSplit={isSplit}
          key={location.name}
          location={location}
          total={total}
        />
      ))}
    </ul>
  );
}

function LocationRow({
  location,
  isSplit,
  total,
}: {
  location: StorageLocation;
  /** Whether content is in more than one place, so shares of the total mean something. */
  isSplit: boolean;
  total: number;
}) {
  return (
    <StorageRow
      broken={location.reachable === false}
      capacity={location.capacityBytes}
      detail={locationDetail(location, isSplit, total)}
      kind={location.kind}
      name={location.name}
      problem={locationProblem(location)}
      used={location.usedBytes}
    />
  );
}

/**
 * An unreachable backend's shares all answer 503 while everything else looks normal, so
 * its row says so in full. Then the ones that are nearly full.
 */
function locationProblem(location: StorageLocation): string | null {
  const { capacityBytes, name, reachable, usedBytes } = location;
  if (reachable === false) {
    return m.dashboard_storage_backend_unreachable({ name });
  }
  if (capacityBytes === null) {
    return null;
  }
  const percent = usagePercent(usedBytes, capacityBytes);
  return percent >= WARN_PERCENT
    ? m.dashboard_storage_backend_nearly_full({ name, percent })
    : null;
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
  const locale = getLocale();
  const { capacityBytes, usedBytes } = location;
  const detail: string[] = [];
  if (capacityBytes !== null) {
    detail.push(
      m.dashboard_storage_location_of_capacity({
        percent: formatNumber(usagePercent(usedBytes, capacityBytes), locale),
      })
    );
  } else if (isSplit) {
    detail.push(
      m.dashboard_storage_location_of_total({
        percent: formatNumber(usagePercent(usedBytes, total), locale),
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
