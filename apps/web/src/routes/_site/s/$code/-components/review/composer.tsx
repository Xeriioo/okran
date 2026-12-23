import { IconArrowUp, IconMapPin, IconX } from "@tabler/icons-react";
import { Button } from "@tessera/ui/components/button";
import { cn } from "@tessera/ui/lib/utils";
import { useEffect, useRef, useState } from "react";

import { addComment } from "@/lib/api/review";
import * as m from "@/paraglide/messages";

import { useReviewStore } from "./review-store";
import type { Spot } from "./review-store";
import { useAuthor } from "./use-author";
import { useReviewAction } from "./use-review";

/** As much as the server takes. */
const MAX_LENGTH = 2000;

/** Where a comment is written, about the share, one of its files, or another comment. */
export function Composer({
  autoFocus = false,
  className,
  file,
  onPoint,
  onSent,
  parent,
  placeholder,
  ref,
  spot,
}: {
  autoFocus?: boolean;
  className?: string;
  file?: string;
  /** Goes and shows the file, to choose a spot on it. */
  onPoint?: () => void;
  onSent?: (id: string | null) => void;
  parent?: string;
  placeholder: string;
  ref?: React.RefObject<HTMLTextAreaElement | null>;
  /** The place chosen on the file. */
  spot?: Spot | null;
}) {
  const own = useRef<HTMLTextAreaElement>(null);
  const field = ref ?? own;
  const [body, setBody] = useState("");
  const author = useAuthor();
  const { pending, run } = useReviewAction();
  const setSpot = useReviewStore((state) => state.setSpot);
  const empty = body.trim() === "";

  useEffect(() => {
    if (autoFocus || spot) {
      field.current?.focus({ preventScroll: true });
    }
  }, [autoFocus, field, spot]);

  const send = async () => {
    const signed = empty || pending ? null : author.ask(field.current);
    if (!signed) {
      return;
    }
    const review = await run((access) =>
      addComment(access, {
        ...signed,
        body: body.trim(),
        file,
        page: spot?.page,
        parent,
        x: spot?.x,
        y: spot?.y,
      })
    );
    if (review) {
      setBody("");
      setSpot(null);
      onSent?.(review.added ?? null);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void send();
    }
    // In the viewer Escape would close everything, words included
    if (event.key === "Escape") {
      event.preventDefault();
      field.current?.blur();
    }
  };

  return (
    <form
      className={cn(
        "rounded-[0.875rem] bg-tile transition-shadow focus-within:ring-2 focus-within:ring-ring/40",
        className
      )}
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      {/* 16px on a phone: iOS zooms the page into anything smaller */}
      <textarea
        aria-label={placeholder}
        className="field-sizing-content block max-h-40 min-h-11 w-full resize-none bg-transparent px-3.5 pt-3 pb-1 text-base outline-none placeholder:text-muted-foreground sm:text-sm"
        maxLength={MAX_LENGTH}
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        ref={field}
        rows={1}
        value={body}
      />
      <div className="flex min-h-11 items-center gap-1 px-1.5 pb-1.5">
        {spot ? (
          <Button
            aria-label={m.review_spot_clear()}
            className="h-8 rounded-lg px-2 text-muted-foreground"
            onClick={() => setSpot(null)}
            type="button"
            variant="ghost"
          >
            <IconMapPin />
            {m.review_spot()}
            <IconX className="size-3.5" />
          </Button>
        ) : (
          onPoint && (
            <Button
              className="h-8 rounded-lg px-2 text-muted-foreground"
              onClick={onPoint}
              type="button"
              variant="ghost"
            >
              <IconMapPin />
              {m.review_point()}
            </Button>
          )
        )}
        <Button
          aria-label={m.review_send()}
          className="ml-auto size-8 rounded-[0.625rem]"
          disabled={empty || pending}
          size="icon"
          type="submit"
        >
          <IconArrowUp />
        </Button>
      </div>
    </form>
  );
}
