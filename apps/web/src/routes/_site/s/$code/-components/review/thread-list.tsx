import { IconChevronRight } from "@tabler/icons-react";
import { Button } from "@tessera/ui/components/button";
import { cn } from "@tessera/ui/lib/utils";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

import { removeComment, settleComment } from "@/lib/api/review";
import type { Comment } from "@/lib/api/review";
import { timeSince } from "@/lib/expiry-label";
import { EASE_OUT } from "@/lib/motion";
import * as m from "@/paraglide/messages";

import { Composer } from "./composer";
import type { Thread } from "./threads";
import { useReviewAction } from "./use-review";

interface ThreadListProps {
  active: string | null;
  className?: string;
  /** Whether each says which file it is about: not beside that file. */
  named: boolean;
  /** Shows what a comment is about. */
  onShow: (comment: Comment) => void;
  threads: Thread[];
  /** The owner settles and removes what anybody wrote. */
  yours: boolean;
}

/** What was said, oldest first, with what is dealt with folded away under it. */
export function ThreadList({ className, threads, ...item }: ThreadListProps) {
  const [unfolded, setUnfolded] = useState(false);
  const open = threads.filter(({ comment }) => !comment.resolved);
  const done = threads.filter(({ comment }) => comment.resolved);
  const showDone =
    unfolded || done.some(({ comment }) => comment.id === item.active);

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <Threads threads={open} {...item} />
      {done.length > 0 && (
        <>
          <Button
            aria-expanded={showDone}
            className="-mx-2 h-9 self-start px-2 text-muted-foreground"
            onClick={() => setUnfolded(!showDone)}
            type="button"
            variant="ghost"
          >
            <IconChevronRight
              className={cn("transition-transform", showDone && "rotate-90")}
            />
            {m.review_resolved_count({ count: done.length })}
          </Button>
          {showDone && <Threads threads={done} {...item} />}
        </>
      )}
    </div>
  );
}

function Threads({ threads, ...item }: Omit<ThreadListProps, "className">) {
  return (
    <ul className="-mx-2.5 flex flex-col empty:hidden">
      <AnimatePresence initial={false}>
        {threads.map((thread) => (
          <motion.li
            animate={{ height: "auto", opacity: 1 }}
            className="overflow-hidden"
            exit={{ height: 0, opacity: 0 }}
            initial={{ height: 0, opacity: 0 }}
            key={thread.comment.id}
            transition={{ duration: 0.28, ease: EASE_OUT }}
          >
            <ThreadItem thread={thread} {...item} />
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

function ThreadItem({
  active,
  named,
  onShow,
  thread: { answers, comment, number },
  yours,
}: Omit<ThreadListProps, "className" | "threads"> & { thread: Thread }) {
  const [answering, setAnswering] = useState(false);
  const { pending, run } = useReviewAction();
  const place = placeOf(comment, named);

  return (
    <article
      className={cn(
        "flex flex-col gap-2 rounded-[0.875rem] px-2.5 py-2.5 transition-colors",
        active === comment.id && "bg-tile/60"
      )}
      data-thread={comment.id}
    >
      <Said comment={comment} number={number}>
        {place &&
          (comment.file ? (
            <button
              className="max-w-full truncate rounded-sm text-left text-muted-foreground text-xs underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => onShow(comment)}
              type="button"
            >
              {place}
            </button>
          ) : (
            <p className="truncate text-muted-foreground text-xs">{place}</p>
          ))}
      </Said>
      {answers.length > 0 && (
        <ul className="ml-3 flex flex-col gap-2.5 border-l pl-4.5">
          {answers.map((answer) => (
            <li key={answer.id}>
              <Said comment={answer} />
              {(yours || answer.mine) && (
                <div className="-ml-2">
                  <Act
                    disabled={pending}
                    label={m.common_delete()}
                    onClick={() =>
                      run((access) => removeComment(access, answer.id))
                    }
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {answering ? (
        <Composer
          autoFocus
          onSent={() => setAnswering(false)}
          parent={comment.id}
          placeholder={m.review_write_answer()}
        />
      ) : (
        <div className="-my-1 ml-5.5 flex flex-wrap">
          <Act label={m.review_answer()} onClick={() => setAnswering(true)} />
          {(yours || comment.mine) && (
            <>
              <Act
                disabled={pending}
                label={
                  comment.resolved ? m.review_reopen() : m.review_resolve()
                }
                onClick={() =>
                  run((access) =>
                    settleComment(access, comment.id, !comment.resolved)
                  )
                }
              />
              <Act
                disabled={pending}
                label={m.common_delete()}
                onClick={() =>
                  run((access) => removeComment(access, comment.id))
                }
              />
            </>
          )}
        </div>
      )}
    </article>
  );
}

function Said({
  children,
  comment,
  number,
}: {
  children?: React.ReactNode;
  comment: Comment;
  number?: number;
}) {
  return (
    <div className="flex gap-2.5">
      {!comment.parent && (
        <span
          aria-hidden="true"
          className={cn(
            "mt-px flex size-5 shrink-0 items-center justify-center rounded-full text-[0.6875rem] tabular-nums",
            number
              ? "rounded-bl-none bg-primary text-primary-foreground"
              : "bg-tile text-muted-foreground"
          )}
        >
          {number ?? comment.author.slice(0, 1).toUpperCase()}
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="flex items-baseline gap-2 text-sm">
          <span className="truncate">{comment.author}</span>
          <span className="shrink-0 text-muted-foreground text-xs">
            {comment.by_owner && `${m.review_owner()} · `}
            {timeSince(comment.created_at)}
          </span>
        </p>
        {children}
        <p className="whitespace-pre-line text-pretty text-sm leading-relaxed wrap-anywhere">
          {comment.body}
        </p>
      </div>
    </div>
  );
}

function Act({
  disabled,
  label,
  onClick,
}: {
  disabled?: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      className="h-8 rounded-lg px-2 text-muted-foreground text-xs"
      disabled={disabled}
      onClick={onClick}
      type="button"
      variant="ghost"
    >
      {label}
    </Button>
  );
}

/** "poster.pdf · page 2", or only the page beside the file itself. */
function placeOf(comment: Comment, named: boolean): string | null {
  const { file, filename, page } = comment;
  if (!file) {
    return filename ? m.review_earlier_file({ name: filename }) : null;
  }
  const parts = [named && filename, page && m.review_page({ page })];
  return parts.filter(Boolean).join(" · ") || null;
}
