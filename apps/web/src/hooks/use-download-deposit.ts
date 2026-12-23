import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@tessera/api";
import { toast } from "@tessera/ui/components/toast";

import { apiErrorMessage } from "@/lib/api-error";
import { buildTransferUrl } from "@/lib/api/share";
import * as m from "@/paraglide/messages";

import { MY_REQUESTS_KEY } from "./use-requests";
import { MY_SHARES_KEY } from "./use-shares";

/** Downloads everything in a delivery from the list, without opening its page first. */
export function useDownloadDeposit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (code: string) => {
      const { data, error } = await api.POST("/api/v1/shares/{code}/unlock", {
        params: { path: { code } },
      });
      if (error) {
        throw error;
      }
      window.location.href = buildTransferUrl(code, "download", data.ticket);
    },
    onError: (error) =>
      toast.add({
        description: apiErrorMessage(error, m.common_try_again()),
        title: m.received_download_failed(),
        type: "error",
      }),
    // It has been opened now, so it is no longer new
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: MY_SHARES_KEY });
      queryClient.invalidateQueries({ queryKey: MY_REQUESTS_KEY });
    },
  });
}
