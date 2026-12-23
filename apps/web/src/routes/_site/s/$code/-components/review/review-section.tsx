import { IconArrowBackUp, IconCheck } from "@tabler/icons-react";
import { Button } from "@tessera/ui/components/button";
import { cn } from "@tessera/ui/lib/utils";
import { useRef } from "react";

import { giveVerdict } from "@/lib/api/review";
import type { Comment, Verdict } from "@/lib/api/review";
import { timeSince } from "@/lib/expiry-label";
import * as m from "@/paraglide/messages";
import { SenderName } from "@/routes/_site/-components/sender-name";

import { isPointable } from "../viewed-file";
import type { ViewedFile } from "../viewed-file";
import { Composer } from "./composer";
import { useReviewStore } from "./review-store";
import { ThreadList } from "./thread-list";
import { threadsOf } from "./threads";
import { useAuthor } from "./use-author";
import { useReview, useReviewAction } from "./use-review";

/** Under a share open to comments: who approves it, what was said, and a place to say more. */
export function ReviewSection({
  files,
  named,
  onView,
}: {
  /** Those the page can show. */
  files: ViewedFile[];
  /** Visitors already give their name above, with the files they add. */
  named: boolean;
  /** Opens a file with what is said beside it. */
  onView: (file: string) => void;
}) {
  const { data: review } = useReview();
  const author = useAuthor();
  const composer = useRef<HTMLTextAreaElement>(null);
  const { setActive, setOpen } = useReviewStore();
  if (!review) {
    return null;
  }
  const mine = review.verdicts.find((verdict) => verdict.mine);
  const pointable = files.find(isPointable)?.id;
  const changing = mine?.approved === false && !mine.outdated;

  const view = (file: string, active: string | null) => {
    setOpen(true);
    setActive(active);
    onView(file);
  };
  const handleShow = ({ file, id }: Comment) => {
    if (file) {
      view(file, id);
    }
  };

  return (
    <section
      aria-label={m.review_title()}
      className="flex flex-col gap-3 border-t pt-4"
      data-review
    >
      {!review.yours && (
        <VerdictButtons
          mine={mine}
          onChangeAsked={() => composer.current?.focus()}
        />
      )}
      <Verdicts verdicts={review.verdicts} />
      {review.comments.length > 0 ? (
        <ThreadList
          active={null}
          named
          onShow={handleShow}
          threads={threadsOf(review.comments)}
          yours={review.yours}
        />
      ) : (
        review.yours &&
        review.verdicts.length === 0 && (
          <p className="text-muted-foreground text-sm">
            {m.review_nothing_yet()}
          </p>
        )
      )}
      <Composer
        onPoint={pointable ? () => view(pointable, null) : undefined}
        placeholder={changing ? m.review_write_change() : m.review_write()}
        ref={composer}
      />
      {author.visitor && !named && (
        <SenderName name={author.name} onChange={author.setName} required />
      )}
    </section>
  );
}

function VerdictButtons({
  mine,
  onChangeAsked,
}: {
  mine?: Verdict;
  /** They are asked what is wrong. */
  onChangeAsked: () => void;
}) {
  const author = useAuthor();
  const { pending, run } = useReviewAction();
  const given = mine && !mine.outdated ? mine.approved : null;

  const handleGive = async (from: HTMLElement, approved: boolean) => {
    const signed = author.ask(from);
    if (!signed) {
      return;
    }
    const review = await run((access) =>
      giveVerdict(access, { ...signed, approved })
    );
    if (review && !approved) {
      onChangeAsked();
    }
  };

  const shape =
    "h-11 rounded-[0.875rem] aria-pressed:border-foreground/40 aria-pressed:bg-tile";
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <Button
        aria-pressed={given === true}
        className={shape}
        disabled={pending}
        onClick={(event) => handleGive(event.currentTarget, true)}
        type="button"
        variant="outline"
      >
        <IconCheck />
        {m.review_approve()}
      </Button>
      <Button
        aria-pressed={given === false}
        className={shape}
        disabled={pending}
        onClick={(event) => handleGive(event.currentTarget, false)}
        type="button"
        variant="outline"
      >
        <IconArrowBackUp />
        {m.review_request_change()}
      </Button>
    </div>
  );
}

function Verdicts({ verdicts }: { verdicts: Verdict[] }) {
  if (verdicts.length === 0) {
    return null;
  }
  return (
    <ul className="flex flex-col gap-1.5">
      {verdicts.map((verdict) => (
        <li
          className={cn(
            "flex items-start gap-2.5 text-sm",
            verdict.outdated && "text-muted-foreground"
          )}
          key={`${verdict.author} ${verdict.decided_at}`}
        >
          <span
            className={cn(
              "flex size-5 shrink-0 items-center justify-center rounded-full bg-tile [&_svg]:size-3.5",
              verdict.approved &&
                !verdict.outdated &&
                "bg-primary text-primary-foreground"
            )}
          >
            {verdict.approved ? <IconCheck /> : <IconArrowBackUp />}
          </span>
          <p className="min-w-0 wrap-anywhere">
            {wordsOf(verdict)}
            <span className="text-muted-foreground text-xs">
              {" · "}
              {timeSince(verdict.decided_at)}
              {verdict.outdated && ` · ${m.review_outdated()}`}
            </span>
          </p>
        </li>
      ))}
    </ul>
  );
}

function wordsOf({ approved, author, mine }: Verdict): string {
  if (mine) {
    return approved ? m.review_you_approved() : m.review_you_asked();
  }
  return approved
    ? m.review_approved_by({ name: author })
    : m.review_change_by({ name: author });
}
