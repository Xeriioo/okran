/**
 * What okran.app answers itself: the counting of visits, at `/t/`. The rest of
 * the site is files, which Cloudflare serves without running this.
 *
 * The counts are kept by an Umami of our own. Going through here keeps its
 * address out of the pages, and hands it the visitor's address, which it uses
 * to tell visits apart and to find the country, and does not keep.
 */
interface Env {
  /** Where Umami is. Without it nothing is counted, and nothing breaks. */
  STATS_ORIGIN?: string;
}

const LARGEST = 64 * 1024;
const nothing = () => new Response(null, { status: 204 });

async function script(origin: string): Promise<Response> {
  const from = await fetch(`${origin}/x.js`, {
    cf: { cacheEverything: true, cacheTtl: 3600 },
    signal: AbortSignal.timeout(5000),
  } as RequestInit);
  if (!from.ok) {
    return nothing();
  }
  return new Response(from.body, {
    headers: {
      "cache-control": "public, max-age=3600",
      "content-type": "text/javascript; charset=utf-8",
      "x-content-type-options": "nosniff",
    },
  });
}

async function send(request: Request, origin: string): Promise<Response> {
  const text = await request.text();
  if (text.length > LARGEST) {
    return new Response(null, { status: 413 });
  }
  const body = JSON.parse(text);
  // The demo passes its visitors on from its own server, and names them itself
  body.payload.ip ??= request.headers.get("cf-connecting-ip");
  const headers = new Headers({
    "content-type": "application/json",
    "user-agent": request.headers.get("user-agent") ?? "",
  });
  const visit = request.headers.get("x-umami-cache");
  if (visit) {
    headers.set("x-umami-cache", visit);
  }
  const answer = await fetch(`${origin}/send`, {
    body: JSON.stringify(body),
    headers,
    method: "POST",
    signal: AbortSignal.timeout(5000),
  });
  return answer.ok
    ? new Response(answer.body, {
        headers: { "content-type": "application/json" },
      })
    : nothing();
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    const origin = env.STATS_ORIGIN;
    try {
      if (origin && request.method === "GET" && pathname === "/t/x.js") {
        return await script(origin);
      }
      if (origin && request.method === "POST" && pathname === "/t/send") {
        return await send(request, origin);
      }
    } catch {
      // Umami is away or the body is not one of ours: the page must not notice
    }
    return nothing();
  },
};
