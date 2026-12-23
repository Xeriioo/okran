import type { FileRequest } from "@/hooks/use-requests";
import { isExpired } from "@/lib/expiry-label";

/** Stands in for a code in the address: everything received, whichever link it came through. */
export const ALL_RECEIVED = "all";

/** It has taken as many answers as it was made for. */
export function isFull(request: FileRequest): boolean {
  return (
    typeof request.max_deposits === "number" &&
    request.deposit_count >= request.max_deposits
  );
}

/** Whether it no longer takes files, whatever the reason. */
export function isOver(request: FileRequest): boolean {
  return request.closed || isExpired(request.expires_at) || isFull(request);
}
