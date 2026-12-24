import { Button } from "@okran/ui/components/button";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@okran/ui/components/responsive-dialog";
import { cn } from "@okran/ui/lib/utils";
import { IconAlertTriangle, IconCheck } from "@tabler/icons-react";
import { useBlocker } from "@tanstack/react-router";

import { ACTION, CHIP } from "@/components/admin/controls";
import { LoadError } from "@/components/admin/list-state";
import type { Consequence } from "@/lib/admin/consequences";
import { consequenceText } from "@/lib/admin/consequences";
import * as m from "@/paraglide/messages";

import { SettingsNotice } from "./form-fields";

const SURFACE_CLASS = {
  page: "bottom-4 rounded-[1.125rem] border border-raised-border bg-raised py-2.5 pr-2.5 pl-4 shadow-sm sm:pl-5",
  sheet:
    "bottom-0 -mx-4 mt-6 border-t bg-popover px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:-mx-6 md:px-6",
} as const;

/** The part of `useSettingsForm`'s return value this footer needs. */
interface FooterForm {
  canWrite: boolean;
  lockedWhole: boolean;
  isDirty: boolean;
  isPending: boolean;
  isSaved: boolean;
  errorMessage: string | null;
  discard: () => void;
  /** Set while a save waits for the admin to accept what it deletes. */
  confirmation?: {
    consequences: Consequence[];
    isPending: boolean;
    confirm: () => void;
    cancel: () => void;
  } | null;
}

/**
 * The save bar at the bottom of every settings form.
 *
 * Sticky, so a change at the top of a long form can be saved without scrolling
 * to the end. On a page it is hidden until there is something to say or save, but
 * always keeps its place at the end of the form, so nothing moves when it shows.
 *
 * Leaving the page with unsaved changes (sidebar, back, closing the tab) asks
 * first: filling in a whole page and losing it is the most common complaint.
 *
 * `surface="sheet"` is for the provider side panel, whose scroll area has no
 * bottom padding so the bar sits flush with the screen's bottom edge. It is always
 * visible there: a panel without its Save button looks unfinished. Except when the
 * server's configuration locks every field: then nothing can ever be saved.
 */
export function SettingsFormFooter({
  form,
  surface = "page",
}: {
  form: FooterForm;
  surface?: keyof typeof SURFACE_CLASS;
}) {
  const { canWrite, isDirty, isPending, isSaved, errorMessage, discard } = form;
  const isIdle = !(
    isDirty ||
    isPending ||
    isSaved ||
    errorMessage ||
    !canWrite
  );

  const blocker = useBlocker({
    enableBeforeUnload: isDirty,
    shouldBlockFn: () => isDirty,
    withResolver: true,
  });

  if (form.lockedWhole) {
    return surface === "sheet" ? <div className="h-6" /> : null;
  }

  return (
    <>
      <div
        className={cn(
          "sticky z-10 flex min-h-14 flex-wrap items-center justify-end gap-x-2 gap-y-2",
          SURFACE_CLASS[surface],
          isIdle && surface === "page" && "invisible"
        )}
      >
        <FooterStatus
          canWrite={canWrite}
          errorMessage={errorMessage}
          isDirty={isDirty}
          isSaved={isSaved}
        />
        {canWrite && isDirty && (
          <Button
            className={cn(CHIP, "border-transparent")}
            disabled={isPending}
            onClick={discard}
            type="button"
            variant="ghost"
          >
            {m.settings_form_footer_discard()}
          </Button>
        )}
        {canWrite && (
          <Button
            className={ACTION}
            disabled={!isDirty || isPending}
            type="submit"
          >
            {isPending
              ? m.settings_form_footer_saving()
              : m.settings_form_footer_save()}
          </Button>
        )}
      </div>

      <ResponsiveDialog
        alert
        onOpenChange={(open) => {
          if (!open) {
            blocker.reset?.();
          }
        }}
        open={blocker.status === "blocked"}
      >
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>
              {m.settings_form_footer_leave_title()}
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              {m.settings_form_footer_leave_description()}
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <ResponsiveDialogFooter>
            <Button
              onClick={() => blocker.reset?.()}
              type="button"
              variant="outline"
            >
              {m.settings_form_footer_leave_stay()}
            </Button>
            <Button
              onClick={() => blocker.proceed?.()}
              type="button"
              variant="destructive"
            >
              {m.settings_form_footer_leave_discard()}
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      <ConfirmChangesDialog
        confirmation={form.confirmation ?? null}
        errorMessage={form.errorMessage}
      />
    </>
  );
}

/**
 * The sentence on the left of the save bar: why it cannot save, what failed,
 * unsaved changes, or just saved.
 */
function FooterStatus({
  canWrite,
  isDirty,
  isSaved,
  errorMessage,
}: {
  canWrite: boolean;
  isDirty: boolean;
  isSaved: boolean;
  errorMessage: string | null;
}) {
  const className = "mr-auto min-w-0 text-sm";

  if (!canWrite) {
    return (
      <p className={cn(className, "text-muted-foreground")}>
        {m.settings_form_footer_read_only()}
      </p>
    );
  }
  if (errorMessage) {
    return (
      <p className={cn(className, "text-destructive")} role="alert">
        {errorMessage}
      </p>
    );
  }
  if (isDirty) {
    return (
      <p className={cn(className, "text-muted-foreground")}>
        {m.settings_form_footer_unsaved()}
      </p>
    );
  }
  if (isSaved) {
    return (
      <output
        className={cn(
          className,
          "flex items-center gap-1.5 text-muted-foreground"
        )}
      >
        <IconCheck className="size-4" />
        {m.settings_form_footer_saved()}
      </output>
    );
  }
  return null;
}

/**
 * Shown when the server refuses a save until it is confirmed: a shorter
 * retention period applies to what is already stored, and the next sweep
 * deletes it. The numbers come from the server's preview, since "are you
 * sure?" with no numbers is a button everyone clicks.
 *
 * Cancel keeps the edits in the form, unsaved.
 */
function ConfirmChangesDialog({
  confirmation,
  errorMessage,
}: {
  confirmation: FooterForm["confirmation"];
  errorMessage: string | null;
}) {
  return (
    <ResponsiveDialog
      alert
      onOpenChange={(open) => {
        if (!open) {
          confirmation?.cancel();
        }
      }}
      open={Boolean(confirmation)}
    >
      <ResponsiveDialogContent>
        {confirmation && (
          <>
            <ResponsiveDialogHeader>
              <ResponsiveDialogTitle>
                {m.settings_confirm_title()}
              </ResponsiveDialogTitle>
              <ResponsiveDialogDescription>
                {m.settings_confirm_description()}
              </ResponsiveDialogDescription>
            </ResponsiveDialogHeader>
            <SettingsNotice icon={<IconAlertTriangle />} tone="danger">
              <ul className="flex flex-col gap-1">
                {confirmation.consequences.map((consequence) => (
                  <li key={consequence.key}>{consequenceText(consequence)}</li>
                ))}
              </ul>
            </SettingsNotice>
            {errorMessage && <LoadError>{errorMessage}</LoadError>}
            <ResponsiveDialogFooter>
              <Button
                onClick={confirmation.cancel}
                type="button"
                variant="outline"
              >
                {m.common_cancel()}
              </Button>
              <Button
                disabled={confirmation.isPending}
                onClick={confirmation.confirm}
                type="button"
                variant="destructive"
              >
                {confirmation.isPending
                  ? m.settings_form_footer_saving()
                  : m.settings_confirm_save()}
              </Button>
            </ResponsiveDialogFooter>
          </>
        )}
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
