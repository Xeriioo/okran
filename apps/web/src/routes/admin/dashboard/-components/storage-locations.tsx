import { IconPlugConnectedX } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import type { components } from "@tessera/api/schema";
import { Skeleton } from "@tessera/ui/components/skeleton";
import { formatBytes, formatNumber } from "@tessera/ui/lib/format";

import { LoadError } from "@/components/admin/list-state";
import { Notice } from "@/components/admin/notice";
import { Section, SECTION_LINK } from "@/components/admin/section";
import {
  UsageBar,
  UsedBytes,
  usagePercent,
  WARN_PERCENT,
} from "@/components/admin/usage-bar";
import { useStats } from "@/hooks/admin/use-stats";
import { useStorageBackends } from "@/hooks/admin/use-storage-backends";
import { getLocale } from "@/lib/locale";
import * as m from "@/paraglide/messages";

type Backend = components["schemas"]["BackendResponse"];

/** Where content lives: a backend, or the database itself. */
interface StorageLocation {
  kind: "backend" | "database";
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
        <>
          <BackendNotices backends={backends.data} />
          <LocationList
            locations={buildLocations(backends.data, stats.data?.stored_bytes)}
          />
        </>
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
    kind: "backend",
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
  const { capacityBytes, usedBytes } = location;
  const detail = locationDetail(location, isSplit, total);

  return (
    <li className="flex flex-col gap-1.5 py-2.5 text-sm">
      <div className="flex items-baseline justify-between gap-4">
        <span className="truncate font-medium">{location.name}</span>
        <span className="shrink-0 text-muted-foreground tabular-nums">
          <UsedBytes total={capacityBytes} used={usedBytes} />
          {" / "}
          {capacityBytes === null
            ? m.settings_storage_backends_capacity_unlimited()
            : formatBytes(capacityBytes)}
        </span>
      </div>
      {capacityBytes !== null && (
        <UsageBar total={capacityBytes} used={usedBytes} />
      )}
      {(detail.length > 0 || location.reachable === false) && (
        <p className="text-muted-foreground text-xs">
          {location.reachable === false && (
            <span className="font-medium text-foreground">
              {m.settings_storage_backends_unreachable_badge()}
              {detail.length > 0 && " · "}
            </span>
          )}
          {detail.join(" · ")}
        </p>
      )}
    </li>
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

/**
 * Unreachable backends first: their shares all answer 503 while everything else looks
 * normal, so without a flag no one notices. Nearly full ones next.
 */
function BackendNotices({ backends }: { backends: Backend[] }) {
  const unreachable = backends.filter((backend) => !backend.reachable);
  const nearlyFull = backends.filter(
    (backend) =>
      backend.capacity_bytes !== null &&
      backend.capacity_bytes !== undefined &&
      usagePercent(backend.used_bytes, backend.capacity_bytes) >= WARN_PERCENT
  );

  if (unreachable.length === 0 && nearlyFull.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2">
      {unreachable.map((backend) => (
        <Notice
          icon={<IconPlugConnectedX />}
          key={`unreachable-${backend.name}`}
          tone="danger"
        >
          {m.dashboard_storage_backend_unreachable({ name: backend.name })}
        </Notice>
      ))}
      {nearlyFull.map((backend) => (
        <Notice key={`full-${backend.name}`} tone="warning">
          {m.dashboard_storage_backend_nearly_full({
            name: backend.name,
            percent: usagePercent(
              backend.used_bytes,
              backend.capacity_bytes ?? 0
            ),
          })}
        </Notice>
      ))}
    </div>
  );
}
