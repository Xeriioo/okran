import { Link } from "@tanstack/react-router";

import { useShareKeysStore } from "@/stores/share-keys";

import type { Share } from "./share-fields";

/**
 * A link to a share's own page. A link-encrypted share opens only with the key
 * after `#`, which this browser has if it uploaded the share.
 */
export function ShareLink({
  share,
  ...props
}: Omit<React.ComponentProps<"a">, "href"> & { share: Share }) {
  const key = useShareKeysStore((state) =>
    share.encryption === "link" ? state.keys[share.code] : undefined
  );

  return (
    <Link hash={key} params={{ code: share.code }} to="/s/$code" {...props} />
  );
}
