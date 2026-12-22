import { Link } from "@tanstack/react-router";

import { Notice } from "@/components/admin/notice";
import { readSetting, useSettings } from "@/hooks/admin/use-settings";
import { useStats } from "@/hooks/admin/use-stats";
import * as m from "@/paraglide/messages";

/**
 * No `storage.max_total_bytes` with guest uploads on (both defaults) is an unlimited
 * network drive for anyone who can reach the instance, and the first sign is writes
 * failing on a full disk. A missing limit alone needs no warning: instances where only
 * members upload are normal.
 *
 * Needs `settings:read`, so the caller mounts it only for accounts that hold it.
 */
export function NoQuotaWarning() {
  const settings = useSettings();
  const stats = useStats();
  const hasQuota =
    stats.data?.quota_bytes !== null && stats.data?.quota_bytes !== undefined;

  if (
    !stats.data ||
    hasQuota ||
    readSetting(settings.data, "features.anonymous_upload") !== true
  ) {
    return null;
  }

  return (
    <Notice className="mt-3" tone="warning">
      {m.dashboard_storage_no_quota_warning()}{" "}
      <Link
        className="whitespace-nowrap underline underline-offset-4"
        to="/admin/settings/upload"
      >
        {m.dashboard_storage_set_quota()}
      </Link>
    </Notice>
  );
}
