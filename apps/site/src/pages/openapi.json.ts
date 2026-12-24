import type { APIRoute } from "astro";

import description from "../../../../openapi.json?raw";

/** The description of the API, for a client or a generator to import. */
export const GET: APIRoute = () => new Response(description);
