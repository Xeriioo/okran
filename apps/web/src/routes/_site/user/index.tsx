import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Tabs, TabsList, TabsTrigger } from "@tessera/ui/components/tabs";
import * as z from "zod/mini";

import { PageHeader, PageShell } from "@/components/page-header";
import { requireAuth } from "@/lib/route-guard";
import { orElse } from "@/lib/search-schema";
import * as m from "@/paraglide/messages";

import { AccountTab } from "./-components/account-tab";
import { PreferencesTab } from "./-components/preferences-tab";

const TABS = ["account", "preferences"] as const;

/** The tab lives in search, not the path, so reloads and shared links return to the same tab. */
const searchSchema = z.object({
  /**
   * Error code the backend sends back when linking a provider fails; same name
   * as on the login page.
   */
  oidc_error: z.optional(z.string()),
  tab: orElse(z.enum(TABS), "account"),
});

export const Route = createFileRoute("/_site/user/")({
  beforeLoad: ({ context, location }) =>
    requireAuth(context.queryClient, location.href),
  component: UserPage,
  validateSearch: searchSchema,
});

function UserPage() {
  const { tab } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });

  const handleTabChange = (value: unknown) => {
    // Drop oidc_error on tab switch: it is about the last link attempt and
    // should not follow the user around.
    navigate({ search: { tab: value as (typeof TABS)[number] } });
  };

  return (
    <PageShell>
      <PageHeader title={m.user_page_title()} />

      <Tabs className="mt-6" onValueChange={handleTabChange} value={tab}>
        <TabsList>
          <TabsTrigger value="account">{m.user_tab_account()}</TabsTrigger>
          <TabsTrigger value="preferences">
            {m.user_tab_preferences()}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="mt-6">
        {tab === "account" ? <AccountTab /> : <PreferencesTab />}
      </div>
    </PageShell>
  );
}
