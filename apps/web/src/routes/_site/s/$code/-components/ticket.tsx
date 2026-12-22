import { cn } from "@tessera/ui/lib/utils";
import { motion } from "motion/react";

import { EASE_OUT } from "@/lib/motion";

/**
 * The surface every state of the share page sits on: the ticket from the logo.
 * The body holds what was shared, the stub below the perforation holds what to
 * do with it.
 *
 * The notches are real holes cut with a mask, so the page background shows
 * through in every theme. A mask cuts the border too, so `EDGE` draws it back
 * along the curve.
 */
const NOTCH = 9;
const HOLE = `#0000 ${NOTCH - 0.5}px, #000 ${NOTCH}px`;
const LINE =
  "color-mix(in oklab, var(--color-foreground) 12%, var(--color-card))";
const EDGE = `#0000 ${NOTCH - 0.5}px, ${LINE} ${NOTCH}px, ${LINE} ${NOTCH + 0.5}px, #0000 ${NOTCH + 1}px`;

function notched(edge: "top" | "bottom") {
  const y = edge === "top" ? "0%" : "100%";
  const halves = (stops: string) =>
    [
      `radial-gradient(circle at 0% ${y}, ${stops}) left / 51% 100% no-repeat`,
      `radial-gradient(circle at 100% ${y}, ${stops}) right / 51% 100% no-repeat`,
    ].join(", ");
  return { edge: { background: halves(EDGE) }, mask: { mask: halves(HOLE) } };
}

const BODY = notched("bottom");
const STUB = notched("top");

/** A row of paper teeth, left where the stub was torn away. */
const TOOTH = 5;
const TORN = {
  edge: {
    background: `radial-gradient(circle at 50% 0%, #0000 ${TOOTH - 1}px, ${LINE} ${TOOTH - 0.5}px, ${LINE} ${TOOTH}px, #0000 ${TOOTH + 0.5}px) bottom / ${TOOTH * 2}px ${TOOTH}px round no-repeat`,
    backgroundRepeat: "round no-repeat",
  },
  mask: {
    mask: `linear-gradient(#000 0 0) top / 100% calc(100% - ${TOOTH - 0.5}px) no-repeat, radial-gradient(circle at 50% 0%, #000 ${TOOTH - 0.5}px, #0000 ${TOOTH}px) bottom / ${TOOTH * 2}px ${TOOTH}px round no-repeat`,
  },
};

export type TicketWidth = "narrow" | "media" | "text";

const WIDTHS: Record<TicketWidth, string> = {
  media: "max-w-xl",
  narrow: "max-w-md",
  text: "max-w-2xl",
};

export function Ticket({
  children,
  width = "narrow",
}: {
  children: React.ReactNode;
  width?: TicketWidth;
}) {
  return (
    <motion.article
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "w-full text-card-foreground transition-[max-width] duration-300 ease-out motion-reduce:transition-none",
        WIDTHS[width]
      )}
      initial={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.5, ease: EASE_OUT }}
    >
      {children}
    </motion.article>
  );
}

/**
 * What the body ends in: a perforation with a stub under it, the edge left
 * where the stub was torn off (a share that is used up), or nothing.
 */
type TicketFoot = "stub" | "torn" | "whole";

const FEET = { stub: BODY, torn: TORN, whole: { edge: {}, mask: {} } };

export function TicketBody({
  children,
  foot = "stub",
}: {
  children: React.ReactNode;
  foot?: TicketFoot;
}) {
  const cut = FEET[foot];
  return (
    <div
      className={cn(
        "relative overflow-hidden border bg-card",
        foot === "whole" ? "rounded-2xl" : "rounded-t-2xl border-b-0"
      )}
      style={{ ...cut.mask, borderColor: LINE }}
    >
      {children}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-px top-0 bottom-0"
        style={cut.edge}
      />
    </div>
  );
}

export function TicketStub({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="relative -mt-px rounded-b-2xl border border-t-0 bg-card"
      style={{ ...STUB.mask, borderColor: LINE }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-px top-0 bottom-0"
        style={STUB.edge}
      />
      <svg
        aria-hidden="true"
        className="absolute inset-x-5 top-0 h-0.5 w-[calc(100%-2.5rem)] text-foreground/20 sm:inset-x-6 sm:w-[calc(100%-3rem)]"
      >
        <line
          stroke="currentColor"
          strokeDasharray="5 6"
          strokeWidth="2"
          x1="0"
          x2="100%"
          y1="1"
          y2="1"
        />
      </svg>
      <div className="flex flex-col gap-3.5 p-5 sm:p-6">{children}</div>
    </div>
  );
}

/** The name of what was shared and one line about it. */
export function TicketHeading({
  children,
  title,
}: {
  children?: React.ReactNode;
  title: string;
}) {
  return (
    <header className="flex min-w-0 flex-col gap-1 px-5 pt-4 pb-5 sm:px-6">
      <h1
        className="line-clamp-3 text-balance font-semibold text-xl leading-snug tracking-tight wrap-anywhere"
        title={title}
      >
        {title}
      </h1>
      {children && (
        <div className="text-muted-foreground text-sm tabular-nums">
          {children}
        </div>
      )}
    </header>
  );
}

/** Holds the ticket's place. It waits a moment, since most lookups finish before anyone would see it. */
export function TicketSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="fade-in w-full max-w-md animate-in fill-mode-both delay-300 duration-300"
    >
      <TicketBody>
        <div className="h-44 border-b bg-muted/60" />
        <div className="flex flex-col gap-2.5 px-5 pt-5 pb-6 sm:px-6">
          <div className="h-5 w-3/5 rounded bg-muted" />
          <div className="h-3.5 w-1/4 rounded bg-muted" />
        </div>
      </TicketBody>
      <TicketStub>
        <div className="h-12 rounded-lg bg-muted" />
        <div className="h-3 w-2/5 rounded bg-muted" />
      </TicketStub>
    </div>
  );
}
