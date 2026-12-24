import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldTitle,
} from "@okran/ui/components/field";
import { cn } from "@okran/ui/lib/utils";
import type { ReactNode } from "react";

import { COLUMNS, ROW_LABEL } from "./row-styles";

/**
 * A setting the panel cannot change.
 *
 * A key that can be read but not written cannot stay in the form:
 * `PUT /admin/settings` validates the changes as one batch, and one rejected key
 * sends back the valid fields with it. Dropping the row entirely would suggest
 * the setting does not exist, so show the current value and why it is fixed.
 */
export function ReadOnlySetting({
  label,
  value,
  description,
  error,
}: {
  label: string;
  /** The value in effect on the server. SECRET keys cannot be read; pass `null` to omit it. */
  value: string | null;
  /** Why it is fixed, and where it is changed instead. */
  description: ReactNode;
  /** What the form refuses about the value, when a rule spans another field. */
  error?: { message?: string };
}) {
  return (
    <Field
      className={cn(
        "gap-x-8 has-[>[data-slot=field-content]]:items-center",
        COLUMNS
      )}
      orientation="horizontal"
    >
      <FieldContent className="min-w-0">
        <FieldTitle className={ROW_LABEL}>{label}</FieldTitle>
        <FieldDescription className="max-w-[62ch] text-pretty [&_code]:wrap-anywhere [&_code]:font-mono [&_code]:text-xs">
          {description}
        </FieldDescription>
        {error && <FieldError errors={[error]} />}
      </FieldContent>
      {value !== null && (
        // A URL or a list is longer than the column: it wraps, one entry a line.
        <output className="wrap-anywhere min-w-0 max-w-1/2 whitespace-pre-line text-sm tabular-nums @2xl/field-group:max-w-none">
          {value}
        </output>
      )}
    </Field>
  );
}
