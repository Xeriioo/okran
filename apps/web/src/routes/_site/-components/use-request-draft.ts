import { useSession } from "@tessera/auth/hooks";
import { toast } from "@tessera/ui/components/toast";
import { useState } from "react";

import { useCreateRequest } from "@/hooks/use-requests";
import { apiErrorMessage } from "@/lib/api-error";
import * as m from "@/paraglide/messages";

const HOURS_PER_DAY = 24;

interface Fields {
  days: number;
  /** The largest file taken; `null` for whatever the account allows. */
  maxBytes: number | null;
  message: string;
  password: string;
  title: string;
}

const EMPTY: Fields = {
  days: 7,
  maxBytes: null,
  message: "",
  password: "",
  title: "",
};

export type RequestDraft = ReturnType<typeof useRequestDraft>;

/** A request link being filled in, then the one that was made. */
export function useRequestDraft() {
  const session = useSession();
  const create = useCreateRequest();
  const [fields, setFields] = useState(EMPTY);

  const submit = () => {
    const title = fields.title.trim();
    if (title === "" || create.isPending) {
      return;
    }
    create.mutate(
      {
        expires_in_hours: fields.days * HOURS_PER_DAY,
        max_file_bytes: fields.maxBytes ?? undefined,
        message: fields.message.trim() || undefined,
        password: fields.password.trim() || undefined,
        title,
      },
      {
        onError: (error) =>
          toast.add({
            description: apiErrorMessage(error, m.common_try_again()),
            title: m.request_create_failed(),
            type: "error",
          }),
      }
    );
  };

  return {
    /** What is received belongs to an account, so there has to be one. */
    allowed: Boolean(session.data),
    change: (next: Partial<Fields>) =>
      setFields((current) => ({ ...current, ...next })),
    created: create.data ?? null,
    fields,
    pending: create.isPending,
    ready: fields.title.trim() !== "",
    reset: () => {
      create.reset();
      setFields(EMPTY);
    },
    submit,
  };
}
