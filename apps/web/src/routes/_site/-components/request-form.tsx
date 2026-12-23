import { Input } from "@tessera/ui/components/input";
import { Label } from "@tessera/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@tessera/ui/components/select";
import { formatBytes } from "@tessera/ui/lib/format";

import { PanelButton } from "@/components/panel-button";
import { useCapabilities } from "@/hooks/use-capabilities";
import { FILE_TYPE_SETS } from "@/lib/file-types";
import type { FileTypeSet } from "@/lib/file-types";
import { getLocale } from "@/lib/locale";
import * as m from "@/paraglide/messages";

import { ExpectedItemsField } from "./expected-items-field";
import type { RequestDraft } from "./use-request-draft";

const DAYS = [1, 7, 30, 90] as const;
const MIB = 1024 * 1024;
const SIZES = [100 * MIB, 1024 * MIB, 5 * 1024 * MIB] as const;
const ANY_SIZE = "any";

const TYPE_NAMES: Record<FileTypeSet, () => string> = {
  any: m.request_types_any,
  documents: m.request_types_documents,
  images: m.request_types_images,
  pdf: m.request_types_pdf,
  scans: m.request_types_scans,
};

const FIELD =
  "field-sizing-content w-full resize-none rounded-[0.625rem] bg-transparent px-2.5 py-1.5 outline-none transition-colors placeholder:text-muted-foreground hover:bg-tile/60 focus:bg-tile";

/** What is being asked for, typed large as whoever answers will read it. */
export function RequestFields({ request }: { request: RequestDraft }) {
  return (
    <>
      <div className="flex min-h-34 flex-col gap-0.5">
        <textarea
          aria-label={m.share_title_label()}
          autoFocus
          className={`${FIELD} text-lg leading-snug wrap-anywhere`}
          maxLength={191}
          onChange={(event) =>
            request.change({
              title: event.target.value.replaceAll(/\s*\n\s*/gu, " "),
            })
          }
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              request.submit();
            }
          }}
          placeholder={m.request_title_placeholder()}
          rows={1}
          value={request.fields.title}
        />
        <textarea
          aria-label={m.share_message_label()}
          className={`${FIELD} flex-1 text-base leading-relaxed wrap-anywhere sm:text-sm`}
          maxLength={500}
          onChange={(event) => request.change({ message: event.target.value })}
          placeholder={m.share_message_placeholder()}
          rows={2}
          value={request.fields.message}
        />
      </div>
      <ExpectedItemsField
        items={request.fields.items}
        onChange={(items) => request.change({ items })}
      />
    </>
  );
}

/** How long it stays open, what it takes, and the button that makes it. */
export function RequestBase({ request }: { request: RequestDraft }) {
  const { fields } = request;
  const { data: capabilities } = useCapabilities();
  const allowed = capabilities?.max_upload_bytes ?? Number.POSITIVE_INFINITY;

  return (
    <>
      <div className="flex flex-col gap-2.5">
        <Choice
          id="request-days"
          label={m.upload_settings_expiry_label()}
          name={(value) => dayCount(Number(value))}
          onChange={(value) => request.change({ days: Number(value) })}
          options={DAYS.map(String)}
          value={String(fields.days)}
        />
        <Choice
          id="request-types"
          label={m.request_types()}
          name={(value) => TYPE_NAMES[value as FileTypeSet]()}
          onChange={(value) => request.change({ types: value as FileTypeSet })}
          options={Object.keys(FILE_TYPE_SETS)}
          value={fields.types}
        />
        <Choice
          id="request-size"
          label={m.request_max_size()}
          name={(value) =>
            value === ANY_SIZE
              ? m.request_any_size()
              : formatBytes(Number(value)).replace(".0 ", " ")
          }
          onChange={(value) =>
            request.change({
              maxBytes: value === ANY_SIZE ? null : Number(value),
            })
          }
          options={[
            ...SIZES.filter((size) => size < allowed).map(String),
            ANY_SIZE,
          ]}
          value={fields.maxBytes === null ? ANY_SIZE : String(fields.maxBytes)}
        />
        <div className="flex items-center justify-between gap-4">
          <Label
            className="shrink-0 font-normal text-sm"
            htmlFor="request-password"
          >
            {m.share_password_placeholder()}
          </Label>
          <Input
            autoComplete="off"
            className="h-7 max-w-40 text-right placeholder:text-right"
            id="request-password"
            onChange={(event) =>
              request.change({ password: event.target.value })
            }
            placeholder={m.request_optional()}
            value={fields.password}
          />
        </div>
      </div>
      <PanelButton
        disabled={!request.ready || request.pending}
        label={m.request_create()}
        onClick={request.submit}
      />
    </>
  );
}

function Choice({
  id,
  label,
  name,
  onChange,
  options,
  value,
}: {
  id: string;
  label: string;
  name: (value: string) => string;
  onChange: (value: string) => void;
  options: string[];
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Label className="font-normal text-sm" htmlFor={id}>
        {label}
      </Label>
      <Select
        onValueChange={(next) => next !== null && onChange(next)}
        value={value}
      >
        <SelectTrigger id={id} size="sm">
          <SelectValue>{name}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option} value={option}>
              {name(option)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function dayCount(days: number): string {
  return new Intl.NumberFormat(getLocale(), {
    style: "unit",
    unit: "day",
    unitDisplay: "long",
  }).format(days);
}
