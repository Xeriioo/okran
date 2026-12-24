import { zodResolver } from "@hookform/resolvers/zod";
import type { components } from "@okran/api/schema";
import { Button } from "@okran/ui/components/button";
import { FieldGroup } from "@okran/ui/components/field";
import { Input } from "@okran/ui/components/input";
import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Controller } from "react-hook-form";
import type {
  ControllerFieldState,
  ControllerRenderProps,
} from "react-hook-form";

import { CHIP } from "@/components/admin/controls";
import { readSetting, useSettings } from "@/hooks/admin/use-settings";
import { useSettingsForm } from "@/hooks/admin/use-settings-form";
import type { SettingsKeyMap } from "@/hooks/admin/use-settings-form";
import { bytesToMbps, mbpsToBytes, suggestedMbps } from "@/lib/admin/bandwidth";
import { bandwidthSettingsSchema } from "@/lib/admin/settings-schema";
import type { BandwidthSettingsValues } from "@/lib/admin/settings-schema";
import { asNumber } from "@/lib/admin/settings-values";
import { loadLastSpeedTest } from "@/lib/speed-test-last";
import type { LastSpeedTest } from "@/lib/speed-test-last";
import * as m from "@/paraglide/messages";

import { SettingRow, SettingsNotice } from "./form-fields";
import { LockedSetting, SettingsForm, useLocked } from "./locked-setting";
import { SettingsFormFooter } from "./settings-form-footer";
import { SettingsLoader } from "./settings-loader";
import { SETTINGS_FORM, SettingsCard } from "./settings-page";

type Settings = components["schemas"]["SettingsResponse"];
type FieldName = keyof BandwidthSettingsValues;

const KEYS = {
  download: "bandwidth.download",
  downloadPerTransfer: "bandwidth.download_per_transfer",
  upload: "bandwidth.upload",
  uploadPerTransfer: "bandwidth.upload_per_transfer",
} satisfies SettingsKeyMap<BandwidthSettingsValues>;

const ENCODERS = {
  download: mbpsToBytes,
  downloadPerTransfer: mbpsToBytes,
  upload: mbpsToBytes,
  uploadPerTransfer: mbpsToBytes,
};

export function BandwidthSettingsForm() {
  return (
    <SettingsLoader>
      {(settings) => (
        <BandwidthSettingsFields defaultValues={initialValues(settings)} />
      )}
    </SettingsLoader>
  );
}

function initialValues(settings: Settings): BandwidthSettingsValues {
  const read = (key: string) =>
    bytesToMbps(asNumber(readSetting(settings, key), 0));
  return {
    download: read(KEYS.download),
    downloadPerTransfer: read(KEYS.downloadPerTransfer),
    upload: read(KEYS.upload),
    uploadPerTransfer: read(KEYS.uploadPerTransfer),
  };
}

function BandwidthSettingsFields({
  defaultValues,
}: {
  defaultValues: BandwidthSettingsValues;
}) {
  const form = useSettingsForm<BandwidthSettingsValues>({
    defaultValues,
    encoders: ENCODERS,
    keys: KEYS,
    resolver: zodResolver(bandwidthSettingsSchema),
  });
  // Read once: a test run on another tab shows up on the next visit.
  const lastTest = useMemo(() => loadLastSpeedTest(), []);
  // From the live settings, not the mount-time defaults: saving or clearing
  // the limits changes the notice at once.
  const { data: settings } = useSettings();
  const limited = Object.values(
    settings ? initialValues(settings) : defaultValues
  ).some((value) => value > 0);

  // A locked limit keeps the server's value: the suggestion passes over it, and with both
  // locked there is nothing to suggest.
  const canApply = !form.locked.has("download") || !form.locked.has("upload");

  const handleApplySuggestion = (test: LastSpeedTest) => {
    const options = { shouldDirty: true, shouldValidate: true };
    if (!form.locked.has("download")) {
      form.setValue("download", suggestedMbps(test.downloadMbps), options);
    }
    if (!form.locked.has("upload")) {
      form.setValue("upload", suggestedMbps(test.uploadMbps), options);
    }
  };

  return (
    <SettingsForm
      className={SETTINGS_FORM}
      locked={form.locked}
      onSubmit={form.submit}
    >
      {canApply && (
        <SettingsCard
          description={m.settings_bandwidth_suggest_description()}
          title={m.settings_bandwidth_suggest_title()}
        >
          <div className="flex flex-col gap-4">
            {lastTest ? (
              <div className="flex flex-col gap-3 @md:flex-row @md:items-center @md:justify-between">
                <p className="text-sm">
                  {m.settings_bandwidth_suggest_measured({
                    download: lastTest.downloadMbps.toFixed(1),
                    upload: lastTest.uploadMbps.toFixed(1),
                  })}
                  <br />
                  <span className="text-muted-foreground">
                    {m.settings_bandwidth_suggest_values({
                      download: suggestedMbps(lastTest.downloadMbps),
                      upload: suggestedMbps(lastTest.uploadMbps),
                    })}
                  </span>
                </p>
                <div className="flex shrink-0 gap-2">
                  <Button
                    className={CHIP}
                    nativeButton={false}
                    render={<Link to="/admin/speed" />}
                    variant="ghost"
                  >
                    {m.settings_bandwidth_suggest_rerun()}
                  </Button>
                  <Button
                    className={CHIP}
                    onClick={() => handleApplySuggestion(lastTest)}
                    type="button"
                    variant="outline"
                  >
                    {m.settings_bandwidth_suggest_apply()}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3 @md:flex-row @md:items-center @md:justify-between">
                <p className="text-muted-foreground text-sm">
                  {m.settings_bandwidth_suggest_none()}
                </p>
                <Button
                  className={CHIP}
                  nativeButton={false}
                  render={<Link to="/admin/speed" />}
                  variant="outline"
                >
                  {m.settings_bandwidth_suggest_run()}
                </Button>
              </div>
            )}
            <SettingsNotice>
              <p>{m.settings_bandwidth_suggest_headroom()}</p>
              <p>{m.settings_bandwidth_suggest_caveat()}</p>
              {limited && <p>{m.settings_bandwidth_suggest_limited()}</p>}
            </SettingsNotice>
          </div>
        </SettingsCard>
      )}

      <SettingsCard
        description={m.settings_bandwidth_server_description()}
        title={m.settings_bandwidth_server_title()}
      >
        <FieldGroup>
          <MbpsController
            description={m.settings_bandwidth_download_description()}
            form={form}
            label={m.settings_bandwidth_download_label()}
            name="download"
          />
          <MbpsController
            description={m.settings_bandwidth_upload_description()}
            form={form}
            label={m.settings_bandwidth_upload_label()}
            name="upload"
          />
        </FieldGroup>
      </SettingsCard>

      <SettingsCard
        description={m.settings_bandwidth_transfer_description()}
        title={m.settings_bandwidth_transfer_title()}
      >
        <FieldGroup>
          <MbpsController
            form={form}
            label={m.settings_bandwidth_download_per_transfer_label()}
            name="downloadPerTransfer"
          />
          <MbpsController
            form={form}
            label={m.settings_bandwidth_upload_per_transfer_label()}
            name="uploadPerTransfer"
          />
        </FieldGroup>
      </SettingsCard>

      <SettingsFormFooter form={form} />
    </SettingsForm>
  );
}

function MbpsController({
  form,
  name,
  label,
  description,
}: {
  form: ReturnType<typeof useSettingsForm<BandwidthSettingsValues>>;
  name: FieldName;
  label: string;
  description?: string;
}) {
  return (
    <Controller
      control={form.control}
      name={name}
      render={({ field, fieldState }) => (
        <MbpsField
          description={description}
          field={field}
          fieldState={fieldState}
          id={`bandwidth-${name}`}
          label={label}
        />
      )}
    />
  );
}

/** A rate in Mbit/s; empty or 0 is unlimited. */
function MbpsField({
  field,
  fieldState,
  id,
  label,
  description,
}: {
  field: ControllerRenderProps<BandwidthSettingsValues, FieldName>;
  fieldState: ControllerFieldState;
  id: string;
  label: string;
  description?: string;
}) {
  const { value } = field;
  // What was typed, kept as text: "0." and "0.0" are steps towards 0.05, and
  // turning them into numbers on every keystroke eats the point.
  const [typed, setTyped] = useState(() => formatMbps(value));
  const shown = parseMbps(typed) === value ? typed : formatMbps(value);
  if (useLocked(field.name)) {
    return (
      <LockedSetting
        description={description}
        error={fieldState.error}
        label={label}
        value={
          value === 0
            ? m.settings_bandwidth_unlimited()
            : `${formatMbps(value)} ${m.settings_bandwidth_unit()}`
        }
      />
    );
  }
  return (
    <SettingRow
      description={description}
      error={fieldState.invalid ? fieldState.error : undefined}
      id={id}
      label={label}
    >
      <div className="relative">
        <Input
          {...field}
          aria-invalid={fieldState.invalid}
          className="pr-16 tabular-nums"
          id={id}
          inputMode="decimal"
          onChange={(event) => {
            setTyped(event.target.value);
            field.onChange(parseMbps(event.target.value));
          }}
          placeholder={m.settings_bandwidth_unlimited()}
          type="text"
          value={shown}
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground text-sm">
          {m.settings_bandwidth_unit()}
        </span>
      </div>
    </SettingRow>
  );
}

/** Empty is unlimited; text that is not a number is NaN, which the schema refuses. */
function parseMbps(text: string): number {
  const trimmed = text.trim();
  return trimmed === "" ? 0 : Number(trimmed);
}

function formatMbps(mbps: number): string {
  return mbps === 0 ? "" : String(mbps);
}
