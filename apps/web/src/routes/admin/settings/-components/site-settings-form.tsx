import { zodResolver } from "@hookform/resolvers/zod";
import type { components } from "@okran/api/schema";
import { FieldGroup } from "@okran/ui/components/field";
import { Controller } from "react-hook-form";

import { readSetting } from "@/hooks/admin/use-settings";
import { useSettingsForm } from "@/hooks/admin/use-settings-form";
import type { SettingsKeyMap } from "@/hooks/admin/use-settings-form";
import {
  SITE_DESCRIPTION_MAX,
  SITE_LANGUAGES,
  SITE_TITLE_MAX,
  siteSettingsSchema,
} from "@/lib/admin/settings-schema";
import type { SiteSettingsValues } from "@/lib/admin/settings-schema";
import { asEnum, asString } from "@/lib/admin/settings-values";
import * as m from "@/paraglide/messages";

import { SelectField, TextAreaField, TextField } from "./form-fields";
import { SettingsForm } from "./locked-setting";
import { SettingsFormFooter } from "./settings-form-footer";
import { SettingsLoader } from "./settings-loader";
import { SETTINGS_FORM, SettingsCard } from "./settings-page";

type Settings = components["schemas"]["SettingsResponse"];

const DEFAULT_TITLE = "Okran";

const KEYS = {
  description: "site.description",
  language: "site.language",
  title: "site.title",
} satisfies SettingsKeyMap<SiteSettingsValues>;

/**
 * Each language is named in that language: someone looking for French
 * recognises "Français", not necessarily "French".
 */
const LANGUAGE_OPTIONS = [
  { label: "English", value: "en" },
  { label: "Français", value: "fr" },
] as const;

/**
 * Site information: `site.title`, `site.description`, `site.language`.
 *
 * Like `appearance.*`, written into `index.html` before it is sent, so the tab
 * title and link previews do not wait for scripts. A share page uses its own
 * description and is not overridden by this one.
 */
export function SiteSettingsForm() {
  return (
    <SettingsLoader>
      {(settings) => (
        <SiteSettingsFields defaultValues={initialValues(settings)} />
      )}
    </SettingsLoader>
  );
}

function initialValues(settings: Settings): SiteSettingsValues {
  return {
    description: asString(readSetting(settings, KEYS.description), ""),
    language: asEnum(
      readSetting(settings, KEYS.language),
      SITE_LANGUAGES,
      "en"
    ),
    title: asString(readSetting(settings, KEYS.title), DEFAULT_TITLE),
  };
}

function SiteSettingsFields({
  defaultValues,
}: {
  defaultValues: SiteSettingsValues;
}) {
  const form = useSettingsForm<SiteSettingsValues>({
    defaultValues,
    keys: KEYS,
    resolver: zodResolver(siteSettingsSchema),
  });

  return (
    <SettingsForm
      className={SETTINGS_FORM}
      locked={form.locked}
      onSubmit={form.submit}
    >
      <SettingsCard>
        <FieldGroup>
          <Controller
            control={form.control}
            name="title"
            render={({ field, fieldState }) => (
              <TextField
                description={m.settings_site_form_title_description({
                  max: SITE_TITLE_MAX,
                })}
                field={field}
                fieldState={fieldState}
                id="site-title"
                label={m.settings_site_form_title_label()}
                placeholder={DEFAULT_TITLE}
              />
            )}
          />

          <Controller
            control={form.control}
            name="description"
            render={({ field, fieldState }) => (
              <TextAreaField
                description={m.settings_site_form_description_description({
                  max: SITE_DESCRIPTION_MAX,
                })}
                field={field}
                fieldState={fieldState}
                id="site-description"
                label={m.settings_site_form_description_label()}
                rows={3}
              />
            )}
          />

          <Controller
            control={form.control}
            name="language"
            render={({ field, fieldState }) => (
              <SelectField
                description={m.settings_site_language_description()}
                field={field}
                fieldState={fieldState}
                id="site-language"
                label={m.settings_site_form_language_label()}
                options={LANGUAGE_OPTIONS}
              />
            )}
          />
        </FieldGroup>
      </SettingsCard>

      <SettingsFormFooter form={form} />
    </SettingsForm>
  );
}
