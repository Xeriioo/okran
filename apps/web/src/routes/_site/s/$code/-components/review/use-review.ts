import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "@tessera/ui/components/toast";
import { useEffect } from "react";

import { apiErrorMessage } from "@/lib/api-error";
import { readReview } from "@/lib/api/review";
import type { Review, ReviewAccess } from "@/lib/api/review";
import * as m from "@/paraglide/messages";

import { useReviewStore } from "./review-store";

/** How often to look for what the others said. */
const POLL_MS = 15_000;

/** Opens the review of the share on the page to everything under it. */
export function useReviewAccess(
  reviewed: boolean,
  code: string,
  password: string | undefined,
  ticket: string | undefined
) {
  const setAccess = useReviewStore((state) => state.setAccess);
  useEffect(() => {
    setAccess(reviewed ? { code, password, ticket } : null);
  }, [code, password, reviewed, setAccess, ticket]);
  useEffect(() => () => setAccess(null), [setAccess]);
}

export function useReview() {
  const access = useReviewStore((state) => state.access);
  return useQuery({
    queryFn: access ? () => readReview(access) : skipToken,
    queryKey: ["review", access?.code],
    refetchInterval: POLL_MS,
  });
}

/**
 * Says or changes something. Every answer is the whole review, which takes the
 * place of the one on the page. Resolves to nothing when it was refused, which
 * the visitor has then been told.
 */
export function useReviewAction() {
  const access = useReviewStore((state) => state.access);
  const queryClient = useQueryClient();
  const queryKey = ["review", access?.code];
  const { isPending, mutateAsync } = useMutation({
    mutationFn: (act: (access: ReviewAccess) => Promise<Review>) => {
      if (!access) {
        throw new Error("no share is open to comments");
      }
      return act(access);
    },
    onError: (error) =>
      toast.add({
        description: apiErrorMessage(error, m.common_try_again()),
        title: m.review_failed(),
        type: "error",
      }),
    // One on its way would bring back what was there before
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    onSuccess: (review) => queryClient.setQueryData(queryKey, review),
  });
  return {
    pending: isPending,
    run: async (act: (access: ReviewAccess) => Promise<Review>) => {
      try {
        return await mutateAsync(act);
      } catch {
        return null;
      }
    },
  };
}
