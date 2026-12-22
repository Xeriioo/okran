import { createFileRoute } from "@tanstack/react-router";

import * as m from "@/paraglide/messages";

import { SettingsPage } from "./-components/settings-page";
import { SiteSettingsForm } from "./-components/site-settings-form";

export const Route = createFileRoute("/admin/settings/site")({
  component: SiteSettingsRoute,
  staticData: { title: m.nav_settings_site },
});

function SiteSettingsRoute() {
  return (
    <SettingsPage>
      <SiteSettingsForm />
    </SettingsPage>
  );
}
