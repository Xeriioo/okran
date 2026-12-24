import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@okran/ui/components/field";
import { Input } from "@okran/ui/components/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@okran/ui/components/select";
import { Switch } from "@okran/ui/components/switch";
import { Textarea } from "@okran/ui/components/textarea";
import { cn } from "@okran/ui/lib/utils";
import type { ReactNode } from "react";
import type { ControllerRenderProps, FieldValues, Path } from "react-hook-form";

import type { NoticeTone } from "@/components/admin/notice";
import { Notice } from "@/components/admin/notice";
import * as m from "@/paraglide/messages";

import { LockedSetting, useLocked } from "./locked-setting";
import { COLUMNS, ROW_LABEL } from "./row-styles";

interface FieldStateLike {
  invalid: boolean;
  error?: { message?: string };
}

/** An invalid row keeps its label in ink: the message and the input's edge are enough. */
const ROW = "gap-x-8 data-[invalid=true]:text-foreground";

/** The left side of a row: what the setting is, what it does, what is wrong with it. */
function RowText({
  id,
  label,
  description,
  error,
}: {
  id?: string;
  label: ReactNode;
  description?: ReactNode;
  error?: { message?: string };
}) {
  return (
    <FieldContent className="min-w-0">
      <FieldLabel className={ROW_LABEL} htmlFor={id}>
        {label}
      </FieldLabel>
      {description && (
        <FieldDescription className="max-w-[62ch] text-pretty">
          {description}
        </FieldDescription>
      )}
      {error && <FieldError errors={[error]} />}
    </FieldContent>
  );
}

/**
 * One setting row: title and description on the left, a narrow control on the right
 * (number, switch, select).
 *
 * Side by side only inside `FieldGroup`, a container query that puts them in a row when
 * there is room and stacks them on phones. Fields that need width, such as URLs or
 * multi-line text, use `WideRow` instead.
 */
export function SettingRow({
  id,
  label,
  description,
  error,
  controlClassName,
  children,
}: {
  id?: string;
  label: string;
  description?: ReactNode;
  error?: { message?: string };
  /** Width of the control, `w-56` by default. */
  controlClassName?: string;
  children: ReactNode;
}) {
  return (
    <Field
      className={cn(
        ROW,
        COLUMNS,
        "@md/field-group:has-[>[data-slot=field-content]]:items-center"
      )}
      data-invalid={error !== undefined}
      orientation="responsive"
    >
      <RowText description={description} error={error} id={id} label={label} />
      <div
        className={cn(
          "flex shrink-0 flex-col gap-1 @md/field-group:w-56",
          controlClassName
        )}
      >
        {children}
      </div>
    </Field>
  );
}

/**
 * A row whose control needs width. It only goes side by side in a wide group, so in a
 * dialog or a side panel the input keeps the full width.
 */
export function WideRow({
  id,
  label,
  description,
  error,
  align = "center",
  children,
}: {
  id?: string;
  label: ReactNode;
  description?: ReactNode;
  error?: { message?: string };
  /** `start` for a control taller than one line. */
  align?: "center" | "start";
  children: ReactNode;
}) {
  return (
    <Field
      className={cn(
        ROW,
        COLUMNS,
        align === "center" && "@2xl/field-group:items-center"
      )}
      data-invalid={error !== undefined}
    >
      <RowText description={description} error={error} id={id} label={label} />
      <div className="min-w-0">{children}</div>
    </Field>
  );
}

/** A text `Controller` field. Pairs with `NumberField`, minus the number conversion. */
export function TextField<TValues extends FieldValues>({
  field,
  fieldState,
  id,
  label,
  description,
  placeholder,
}: {
  field: ControllerRenderProps<TValues, Path<TValues>>;
  fieldState: FieldStateLike;
  id: string;
  label: string;
  description?: ReactNode;
  placeholder?: string;
}) {
  if (useLocked(field.name)) {
    return (
      <LockedSetting
        description={description}
        error={fieldState.error}
        label={label}
        value={field.value ?? ""}
      />
    );
  }

  return (
    <WideRow
      description={description}
      error={fieldState.invalid ? fieldState.error : undefined}
      id={id}
      label={label}
    >
      <Input
        {...field}
        aria-invalid={fieldState.invalid}
        id={id}
        placeholder={placeholder}
        value={field.value ?? ""}
      />
    </WideRow>
  );
}

/** Several lines of text: a description, or a list with one entry per line (`mono`). */
export function TextAreaField<TValues extends FieldValues>({
  field,
  fieldState,
  id,
  label,
  description,
  placeholder,
  rows,
  mono = false,
}: {
  field: ControllerRenderProps<TValues, Path<TValues>>;
  fieldState: FieldStateLike;
  id: string;
  label: string;
  description?: ReactNode;
  placeholder?: string;
  rows: number;
  mono?: boolean;
}) {
  if (useLocked(field.name)) {
    return (
      <LockedSetting
        description={description}
        error={fieldState.error}
        label={label}
        value={field.value ?? ""}
      />
    );
  }

  return (
    <WideRow
      align="start"
      description={description}
      error={fieldState.invalid ? fieldState.error : undefined}
      id={id}
      label={label}
    >
      <Textarea
        {...field}
        aria-invalid={fieldState.invalid}
        className={mono ? "font-mono" : undefined}
        id={id}
        placeholder={placeholder}
        rows={rows}
      />
    </WideRow>
  );
}

/**
 * A SEALED field (`*.client_secret`, `mail.username`, `mail.password`).
 *
 * `GET /admin/settings` only says whether it is set, never the value, so the input
 * always starts empty: empty means unchanged, filled means overwrite. The usual "load
 * the value and edit" would wipe an existing secret to an empty string on save.
 */
export function SealedField<TValues extends FieldValues>({
  field,
  fieldState,
  id,
  label,
  isSet,
  description,
}: {
  field: ControllerRenderProps<TValues, Path<TValues>>;
  fieldState: FieldStateLike;
  id: string;
  label: string;
  /** Whether the server has a value for this key. */
  isSet: boolean;
  description?: ReactNode;
}) {
  if (useLocked(field.name)) {
    return (
      <LockedSetting
        description={description}
        error={fieldState.error}
        label={label}
        value={isSet ? m.settings_locked_set() : ""}
      />
    );
  }

  return (
    <WideRow
      description={
        <>
          {isSet
            ? m.settings_form_fields_sealed_description_set()
            : m.settings_form_fields_sealed_description_unset()}
          {description && <> {description}</>}
        </>
      }
      error={fieldState.invalid ? fieldState.error : undefined}
      id={id}
      label={label}
    >
      <Input
        {...field}
        aria-invalid={fieldState.invalid}
        autoComplete="off"
        id={id}
        placeholder={
          isSet
            ? m.settings_form_fields_sealed_placeholder_set()
            : m.settings_form_fields_sealed_placeholder_unset()
        }
        type="password"
        value={field.value ?? ""}
      />
    </WideRow>
  );
}

export function SwitchField<TValues extends FieldValues>({
  field,
  id,
  label,
  description,
}: {
  field: ControllerRenderProps<TValues, Path<TValues>>;
  id: string;
  label: string;
  description?: ReactNode;
}) {
  if (useLocked(field.name)) {
    return (
      <LockedSetting
        description={description}
        label={label}
        value={
          field.value === true
            ? m.settings_locked_on()
            : m.settings_locked_off()
        }
      />
    );
  }

  return (
    <Field
      className={cn(
        ROW,
        COLUMNS,
        "has-[>[data-slot=field-content]]:items-center"
      )}
      orientation="horizontal"
    >
      <RowText description={description} id={id} label={label} />
      <Switch
        checked={field.value === true}
        id={id}
        onCheckedChange={field.onChange}
      />
    </Field>
  );
}

/** An option's value is the string the server accepts. */
export function SelectField<TValues extends FieldValues>({
  field,
  fieldState,
  id,
  label,
  description,
  options,
  placeholder,
}: {
  field: ControllerRenderProps<TValues, Path<TValues>>;
  fieldState: FieldStateLike;
  id: string;
  label: string;
  description?: ReactNode;
  options: readonly { value: string; label: string }[];
  placeholder?: string;
}) {
  if (useLocked(field.name)) {
    return (
      <LockedSetting
        description={description}
        error={fieldState.error}
        label={label}
        value={
          options.find((option) => option.value === field.value)?.label ??
          String(field.value)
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
      <Select onValueChange={field.onChange} value={field.value}>
        <SelectTrigger className="w-full" id={id}>
          {/* The trigger shows the raw value by default; show the translated label instead. */}
          <SelectValue placeholder={placeholder}>
            {(value: string) =>
              options.find((option) => option.value === value)?.label ?? value
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          <SelectGroup>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </SettingRow>
  );
}

/**
 * A notice inside a form. `warning` means "this setting will cause trouble", `danger`
 * means "saving this locks you out", `info` is extra explanation. In a `FieldGroup` it
 * belongs to the row above it.
 */
export function SettingsNotice({
  tone = "info",
  title,
  icon,
  children,
}: {
  tone?: NoticeTone;
  title?: string;
  icon?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Notice icon={icon} title={title} tone={tone}>
      {children}
    </Notice>
  );
}
