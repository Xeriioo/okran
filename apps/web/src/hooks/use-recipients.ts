import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api } from "@tessera/api";
import type { components } from "@tessera/api/schema";

export type Recipient = components["schemas"]["RecipientResponse"];

/** The link that was mailed: a share to fetch, or a request to answer. */
export interface MailedLink {
  code: string;
  kind: "request" | "share";
}

/** Somebody may open their mail while the list is on screen. */
const WATCH_MS = 30_000;

function recipientsQueryOptions({ code, kind }: MailedLink) {
  return queryOptions({
    queryFn: async (): Promise<Recipient[]> => {
      const params = { path: { code } };
      const { data, error } =
        kind === "share"
          ? await api.GET("/api/v1/shares/{code}/recipients", { params })
          : await api.GET("/api/v1/requests/{code}/recipients", { params });
      if (error) {
        throw error;
      }
      return data.data;
    },
    queryKey: ["recipients", kind, code],
    refetchInterval: WATCH_MS,
  });
}

/** Who a link was mailed to, and what each of them did with it. */
export function useRecipients(link: MailedLink, enabled: boolean) {
  return useQuery({ ...recipientsQueryOptions(link), enabled });
}

export function useMailLink(link: MailedLink) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (emails: string[]): Promise<Recipient[]> => {
      const options = {
        body: { emails },
        params: { path: { code: link.code } },
      };
      const { data, error } =
        link.kind === "share"
          ? await api.POST("/api/v1/shares/{code}/recipients", options)
          : await api.POST("/api/v1/requests/{code}/recipients", options);
      if (error) {
        throw error;
      }
      return data.data;
    },
    onSuccess: (recipients) =>
      queryClient.setQueryData(
        recipientsQueryOptions(link).queryKey,
        recipients
      ),
  });
}
