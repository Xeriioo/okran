import { createFileRoute } from "@tanstack/react-router";

import * as m from "@/paraglide/messages";

import { SettingsPage } from "./-components/settings-page";
import { ShareSettingsForm } from "./-components/share-settings-form";

export const Route = createFileRoute("/admin/settings/share")({
  component: ShareSettingsRoute,
  staticData: { title: m.nav_settings_share },
});

function ShareSettingsRoute() {
  return (
    <SettingsPage>
      <ShareSettingsForm />
    </SettingsPage>
  );
}
