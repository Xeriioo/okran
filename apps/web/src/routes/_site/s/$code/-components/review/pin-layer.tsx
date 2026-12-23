import { cn } from "@tessera/ui/lib/utils";
import { AnimatePresence, motion, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";
import { useEffect, useRef } from "react";

import * as m from "@/paraglide/messages";

import { useReviewStore } from "./review-store";
import { threadsOf } from "./threads";
import { useReview } from "./use-review";

const POP = { bounce: 0.35, duration: 0.35, type: "spring" } as const;

/** The places a picture or a page is commented at. Nothing until the comments are open beside it. */
export function PinLayer({
  children,
  file,
  page,
}: {
  /** Under the pins. */
  children?: React.ReactNode;
  file: string;
  page?: number;
}) {
  const { active, open, setActive, spot } = useReviewStore();
  const { data: review } = useReview();
  if (!open) {
    return null;
  }
  const pinned = threadsOf(review?.comments ?? []).filter(
    ({ comment, number }) =>
      number !== undefined &&
      comment.file === file &&
      (comment.page ?? undefined) === page &&
      (!comment.resolved || comment.id === active)
  );
  const draft = spot?.file === file && spot.page === page ? spot : null;

  return (
    <>
      {children}
      <AnimatePresence>
        {pinned.map(({ comment, number }) => (
          <Pin
            active={comment.id === active}
            key={comment.id}
            label={m.review_pin({ name: comment.author, number: number ?? 0 })}
            onClick={() => setActive(comment.id)}
            x={comment.x ?? 0}
            y={comment.y ?? 0}
          >
            {number}
          </Pin>
        ))}
        {draft && (
          <Pin
            active
            key={`${draft.x} ${draft.y}`}
            label={m.review_new_pin()}
            x={draft.x}
            y={draft.y}
          />
        )}
      </AnimatePresence>
    </>
  );
}

/** The pins of a picture, which stay their size as it is zoomed. */
export function PicturePins({
  file,
  scale,
}: {
  file: string;
  scale: MotionValue<number>;
}) {
  const steady = useTransform(scale, (now) => 1 / now);
  return (
    <motion.div
      className="pointer-events-none absolute inset-0"
      // Read by each pin: one value for all of them
      style={
        { "--steady": steady } as React.ComponentProps<
          typeof motion.div
        >["style"]
      }
    >
      <PinLayer file={file} />
    </motion.div>
  );
}

/** The pins of one page of a document, which take the click that places another. */
export function PagePins({ file, page }: { file: string; page: number }) {
  const setSpot = useReviewStore((state) => state.setSpot);
  const active = useReviewStore((state) => state.active);
  const layerRef = useRef<HTMLDivElement>(null);

  // Chosen in the list: the document goes to it
  useEffect(() => {
    const pin = layerRef.current?.querySelector('[data-active="true"]');
    const scroller = pin?.closest('[role="document"]');
    if (active && pin && scroller) {
      const { height, top } = scroller.getBoundingClientRect();
      scroller.scrollBy({
        behavior: "smooth",
        top: pin.getBoundingClientRect().top - top - height / 2,
      });
    }
  }, [active]);

  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    const { height, left, top, width } =
      event.currentTarget.getBoundingClientRect();
    setSpot({
      file,
      page,
      x: (event.clientX - left) / width,
      y: (event.clientY - top) / height,
    });
  };

  return (
    <div className="absolute inset-0" ref={layerRef}>
      <PinLayer file={file} page={page}>
        {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- a place on a page is chosen with a pointer; the comment itself can be written without one */}
        <div
          className="absolute inset-0 cursor-crosshair"
          onClick={handleClick}
        />
      </PinLayer>
    </div>
  );
}

/** Its bottom left corner is the point. */
function Pin({
  active,
  children,
  label,
  onClick,
  x,
  y,
}: {
  active: boolean;
  children?: React.ReactNode;
  label: string;
  onClick?: () => void;
  x: number;
  y: number;
}) {
  return (
    <div
      className="pointer-events-none absolute size-0"
      data-active={active}
      style={{
        left: `${x * 100}%`,
        top: `${y * 100}%`,
        transform: "scale(var(--steady, 1))",
        zIndex: active ? 1 : 0,
      }}
    >
      <motion.button
        animate={{ opacity: 1, scale: active ? 1.2 : 1 }}
        aria-label={label}
        className={cn(
          "pointer-events-auto absolute bottom-0 left-0 flex size-7 origin-bottom-left items-center justify-center rounded-full rounded-bl-none bg-primary text-primary-foreground text-xs tabular-nums shadow-md outline-none ring-2 ring-background focus-visible:ring-ring",
          !onClick && "pointer-events-none"
        )}
        exit={{ opacity: 0, scale: 0.4 }}
        initial={{ opacity: 0, scale: 0.4 }}
        onClick={onClick}
        tabIndex={onClick ? 0 : -1}
        transition={POP}
        type="button"
      >
        {children}
      </motion.button>
    </div>
  );
}
