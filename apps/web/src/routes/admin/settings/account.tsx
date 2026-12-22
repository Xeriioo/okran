import { createFileRoute } from "@tanstack/react-router";

import * as m from "@/paraglide/messages";

import { AccountSettingsForm } from "./-components/account-settings-form";
import { SettingsPage } from "./-components/settings-page";

export const Route = createFileRoute("/admin/settings/account")({
  component: AccountSettingsRoute,
  staticData: { title: m.nav_settings_account },
});

function AccountSettingsRoute() {
  return (
    <SettingsPage>
      <AccountSettingsForm />
    </SettingsPage>
  );
}
