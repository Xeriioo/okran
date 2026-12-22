import { createFileRoute } from "@tanstack/react-router";

import * as m from "@/paraglide/messages";

import { MailSettingsForm } from "./-components/mail-settings-form";
import { SettingsPage } from "./-components/settings-page";

export const Route = createFileRoute("/admin/settings/mail")({
  component: MailSettingsRoute,
  staticData: { title: m.nav_settings_mail },
});

function MailSettingsRoute() {
  return (
    <SettingsPage>
      <MailSettingsForm />
    </SettingsPage>
  );
}
