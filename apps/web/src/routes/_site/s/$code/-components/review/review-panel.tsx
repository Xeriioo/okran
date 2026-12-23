import { IconX } from "@tabler/icons-react";
import { Button } from "@tessera/ui/components/button";
import { cn } from "@tessera/ui/lib/utils";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { EASE_OUT } from "@/lib/motion";
import * as m from "@/paraglide/messages";
import { SenderName } from "@/routes/_site/-components/sender-name";

import { isPointable } from "../viewed-file";
import type { ViewedFile } from "../viewed-file";
import { Composer } from "./composer";
import { useReviewStore } from "./review-store";
import { ThreadList } from "./thread-list";
import { threadsOf } from "./threads";
import { useAuthor } from "./use-author";
import { useReview } from "./use-review";

/** What is said about the file on screen: beside it, or under it on a phone. */
export function ReviewPanel({
  beside,
  file,
  size,
}: {
  beside: boolean;
  file: ViewedFile;
  /** Its width beside the file, its height under it. */
  size: number;
}) {
  const { data: review } = useReview();
  const { active, setActive, setOpen, spot } = useReviewStore();
  const author = useAuthor();
  // Not taken away as they type it
  // oxlint-disable-next-line react/hook-use-state -- read once
  const [unnamed] = useState(author.name.trim() === "");
  const listRef = useRef<HTMLDivElement>(null);
  const threads = threadsOf(review?.comments ?? []).filter(
    ({ comment }) => comment.file === file.id
  );

  const listed = threads.some(({ comment }) => comment.id === active);

  // A pin was pressed, or a comment just sent
  useEffect(() => {
    const list = listRef.current;
    const thread = list?.querySelector(`[data-thread="${active}"]`);
    if (listed && list && thread) {
      list.scrollBy({
        behavior: "smooth",
        top:
          thread.getBoundingClientRect().top -
          list.getBoundingClientRect().top -
          16,
      });
    }
  }, [active, listed]);

  const away = beside ? { x: size } : { y: size };
  return (
    <motion.aside
      animate={{ x: 0, y: 0 }}
      aria-label={m.review_comments()}
      className={cn(
        "absolute right-0 bottom-0 flex select-text flex-col bg-panel",
        beside ? "top-0 border-l" : "left-0 rounded-t-[1.125rem] border-t"
      )}
      data-review
      data-viewer-own
      exit={away}
      initial={away}
      style={beside ? { width: size } : { height: size }}
      transition={{ duration: 0.32, ease: EASE_OUT }}
    >
      <header className="flex h-14 shrink-0 items-center justify-between pr-3 pl-5">
        <h2 className="text-sm">{m.review_comments()}</h2>
        <Button
          aria-label={m.review_close()}
          className="size-9 rounded-xl text-muted-foreground"
          onClick={() => setOpen(false)}
          size="icon"
          type="button"
          variant="ghost"
        >
          <IconX />
        </Button>
      </header>
      <div
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 [scrollbar-width:thin]"
        ref={listRef}
      >
        {threads.length > 0 ? (
          <ThreadList
            active={active}
            named={false}
            onShow={({ id }) => setActive(id)}
            threads={threads}
            yours={review?.yours ?? false}
          />
        ) : (
          <p className="text-muted-foreground text-sm">
            {m.review_nothing_yet()}
          </p>
        )}
      </div>
      <div className="flex shrink-0 flex-col gap-2 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Hint file={file} pointed={spot?.file === file.id} />
        <Composer
          file={file.id}
          onSent={setActive}
          placeholder={m.review_write()}
          spot={spot?.file === file.id ? spot : null}
        />
        {author.visitor && unnamed && (
          <SenderName
            id="reviewer-name"
            name={author.name}
            onChange={author.setName}
            required
          />
        )}
      </div>
    </motion.aside>
  );
}

function Hint({ file, pointed }: { file: ViewedFile; pointed: boolean }) {
  if (pointed || !isPointable(file)) {
    return null;
  }
  return (
    <p className="px-2 text-muted-foreground text-xs">
      {file.kind === "image"
        ? m.review_point_hint_image()
        : m.review_point_hint_page()}
    </p>
  );
}
