import { Button } from "@tessera/ui/components/button";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@tessera/ui/components/responsive-dialog";

import { useDeleteRequest } from "@/hooks/use-requests";
import type { FileRequest } from "@/hooks/use-requests";
import { apiErrorMessage } from "@/lib/api-error";
import * as m from "@/paraglide/messages";

export function DeleteRequestDialog({
  onClose,
  onDeleted,
  request,
}: {
  onClose: () => void;
  onDeleted: () => void;
  request: FileRequest | null;
}) {
  const remove = useDeleteRequest();

  const handleConfirm = () => {
    if (request) {
      remove.mutate(request.code, {
        onSuccess: () => {
          onClose();
          onDeleted();
        },
      });
    }
  };
  const handleOpenChange = (open: boolean) => {
    if (!open) {
      remove.reset();
      onClose();
    }
  };

  return (
    <ResponsiveDialog
      alert
      onOpenChange={handleOpenChange}
      open={request !== null}
    >
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>
            {m.request_delete_title()}
          </ResponsiveDialogTitle>
          <ResponsiveDialogDescription>
            {m.request_delete_description()}
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        {remove.isError && (
          <p className="text-destructive text-sm" role="alert">
            {apiErrorMessage(remove.error, m.common_try_again())}
          </p>
        )}
        <ResponsiveDialogFooter>
          <Button onClick={onClose} type="button" variant="outline">
            {m.common_cancel()}
          </Button>
          <Button
            disabled={remove.isPending}
            onClick={handleConfirm}
            type="button"
            variant="destructive"
          >
            {remove.isPending ? m.common_deleting() : m.common_delete()}
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
