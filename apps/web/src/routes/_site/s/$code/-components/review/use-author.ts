import { useSession } from "@tessera/auth/hooks";

import { rememberName } from "@/routes/_site/-components/sender-name";
import { useSenderNameStore } from "@/stores/sender-name";

/** Who speaks: an account by its name, a visitor by the one they give. */
export function useAuthor() {
  const { data: session, isPending } = useSession();
  const { name, setName } = useSenderNameStore();
  const visitor = !(isPending || session);
  return {
    /**
     * The name to sign with, or `null` after leading them to the field, which
     * is beside `from` or, on an album, with the files they add.
     */
    ask: (from: HTMLElement | null): { author?: string } | null => {
      if (!visitor) {
        return {};
      }
      const author = rememberName(name);
      if (author) {
        return { author };
      }
      const near = from?.closest("[data-review]");
      const field =
        near?.querySelector<HTMLElement>("[data-sender-name]") ??
        document.querySelector<HTMLElement>("[data-sender-name]");
      field?.focus();
      return null;
    },
    name,
    setName,
    visitor,
  };
}
