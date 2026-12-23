import type { Comment } from "@/lib/api/review";

/** A comment and what was answered to it. */
export interface Thread {
  answers: Comment[];
  comment: Comment;
  /** What its pin says, counted within the file it points into. */
  number?: number;
}

export function threadsOf(comments: Comment[]): Thread[] {
  const pinned = new Map<string, number>();
  return comments
    .filter(({ parent }) => !parent)
    .map((comment) => {
      const answers = comments.filter(({ parent }) => parent === comment.id);
      if (!(comment.file && hasSpot(comment))) {
        return { answers, comment };
      }
      const number = (pinned.get(comment.file) ?? 0) + 1;
      pinned.set(comment.file, number);
      return { answers, comment, number };
    });
}

export function openIn(threads: Thread[], file?: string): Thread[] {
  return threads.filter(
    ({ comment }) =>
      !comment.resolved && (file === undefined || comment.file === file)
  );
}

function hasSpot({ x, y }: Comment): boolean {
  return typeof x === "number" && typeof y === "number";
}
