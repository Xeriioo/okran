import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod/mini";

import { PageHeader, PageShell } from "@/components/page-header";
import { requireAuth } from "@/lib/route-guard";
import { lenient, pageNumber } from "@/lib/search-schema";
import * as m from "@/paraglide/messages";

import { MyShares } from "./-components/my-shares";

/**
 * The page number lives in search, not the path, so a reload or a saved link returns
 * to the same page. A 1-based `page` instead of `offset` keeps the URL readable.
 */
const searchSchema = z.object({
  // Anything else is all of them, like leaving it out
  only: lenient(z.literal("spaces")),
  page: pageNumber,
});

export const Route = createFileRoute("/_site/shares/")({
  beforeLoad: ({ context, location }) =>
    requireAuth(context.queryClient, location.href),
  component: SharesPage,
  validateSearch: searchSchema,
});

function SharesPage() {
  const { only, page } = Route.useSearch();

  return (
    <PageShell>
      <PageHeader title={m.shares_page_title()} />
      <div className="mt-6">
        <MyShares only={only} page={page} />
      </div>
    </PageShell>
  );
}
