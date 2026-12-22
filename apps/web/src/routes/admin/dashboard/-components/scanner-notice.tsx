import { IconShieldOff } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import { formatNumber } from "@tessera/ui/lib/format";

import { Notice } from "@/components/admin/notice";
import { useScanner } from "@/hooks/admin/use-scanner";
import { getLocale } from "@/lib/locale";
import * as m from "@/paraglide/messages";

/**
 * Shown only while a configured scanner is not answering. Uploads are served
 * unscanned meanwhile (the scanner fails open), and nothing else on the
 * dashboard would show it.
 *
 * Needs `settings:read`, so the caller mounts it only for accounts that hold it.
 */
export function ScannerNotice() {
  const scanner = useScanner();

  if (!scanner.data?.enabled || scanner.data.reachable) {
    return null;
  }

  return (
    <Notice
      className="px-4 py-1.5 sm:px-5"
      icon={<IconShieldOff />}
      tone="danger"
    >
      {m.dashboard_scanner_unreachable({
        deferred: formatNumber(scanner.data.deferred, getLocale()),
      })}{" "}
      <Link
        className="whitespace-nowrap underline underline-offset-4"
        to="/admin/settings/scan"
      >
        {m.dashboard_scanner_check()}
      </Link>
    </Notice>
  );
}
