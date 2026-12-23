import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api } from "@tessera/api";
import type { components } from "@tessera/api/schema";
import { passwordHeader } from "@tessera/upload";

export type FileRequest = components["schemas"]["RequestResponse"];
export type PublicFileRequest = components["schemas"]["PublicRequestResponse"];
type NewRequest = components["schemas"]["CreateRequestRequest"];
type RequestPatch = components["schemas"]["PatchRequestRequest"];

export const MY_REQUESTS_KEY = ["requests", "mine"] as const;

/** More than anybody keeps open at once; the server caps a page at 200. */
const LISTED = 100;

/** How often the page of received files looks for new ones while it is open. */
const WATCH_MS = 30_000;

/** The request links of the signed-in account, newest first. */
export function useMyRequests({
  enabled = true,
  watch = false,
}: {
  enabled?: boolean;
  /** Keeps asking, for the page where new files are waited for. */
  watch?: boolean;
} = {}) {
  return useQuery({
    enabled,
    queryFn: async () => {
      const { data, error } = await api.GET("/api/v1/requests", {
        params: { query: { limit: LISTED } },
      });
      if (error) {
        throw error;
      }
      return data;
    },
    queryKey: MY_REQUESTS_KEY,
    refetchInterval: watch ? WATCH_MS : false,
  });
}

export function useCreateRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      password,
      ...body
    }: NewRequest & { password?: string }): Promise<FileRequest> => {
      const { data, error } = await api.POST("/api/v1/requests", {
        body,
        params: {
          header: password
            ? { "X-Share-Password": passwordHeader(password) }
            : undefined,
        },
      });
      if (error) {
        throw error;
      }
      return data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: MY_REQUESTS_KEY }),
  });
}

export function usePatchRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ code, ...body }: RequestPatch & { code: string }) => {
      const { error } = await api.PATCH("/api/v1/requests/{code}", {
        body,
        params: { path: { code } },
      });
      if (error) {
        throw error;
      }
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: MY_REQUESTS_KEY }),
  });
}

/** What was received through it stays. */
export function useDeleteRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (code: string) => {
      const { error } = await api.DELETE("/api/v1/requests/{code}", {
        params: { path: { code } },
      });
      if (error) {
        throw error;
      }
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: MY_REQUESTS_KEY }),
  });
}

export function publicRequestQueryOptions(code: string, password?: string) {
  return queryOptions({
    queryFn: async (): Promise<PublicFileRequest> => {
      const { data, error } = await api.GET("/api/v1/requests/{code}", {
        params: {
          header: password
            ? { "X-Request-Password": passwordHeader(password) }
            : undefined,
          path: { code },
        },
      });
      if (error) {
        throw error;
      }
      return data;
    },
    queryKey: ["request", code, password ?? null],
    // A refetch on focus could swap the page while files are being chosen
    refetchOnWindowFocus: false,
    retry: false,
  });
}

/** A request link as whoever answers it sees it. */
export function usePublicRequest(code: string, password?: string) {
  return useQuery(publicRequestQueryOptions(code, password));
}
