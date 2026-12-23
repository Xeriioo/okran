import { api } from "@tessera/api";

/**
 * Tells whoever mailed this link that it was opened, or that its reader has what
 * they came for. A link that was not mailed to anybody says nothing.
 *
 * Failures are left alone: the reader has no use for them, and nothing they came
 * to do depends on it.
 */
export function reportMailedLink(kind: "done" | "opened"): void {
  const token = new URLSearchParams(window.location.search).get("to");
  if (!token) {
    return;
  }
  void send(token, kind);
}

async function send(token: string, kind: "done" | "opened"): Promise<void> {
  try {
    await api.POST("/api/v1/recipients/{token}/events", {
      body: { kind },
      // A download can take the page with it
      keepalive: true,
      params: { path: { token } },
    });
  } catch {
    // Said above: the reader has no use for it
  }
}
