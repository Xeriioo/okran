import { SheetHero } from "@/routes/_site/-components/file-sheet";
import type { SheetMark } from "@/routes/_site/-components/file-sheet";
import {
  Ticket,
  TicketBody,
  TicketHeading,
  TicketStub,
} from "@/routes/_site/-components/ticket";

/** A share page that has something to say instead of content to show. */
export function StatusCard({
  action,
  description,
  mark,
  title,
  torn = false,
}: {
  action?: React.ReactNode;
  description: string;
  mark: SheetMark;
  title: string;
  /** The share was used up: its stub is gone, and the action sits below the ticket. */
  torn?: boolean;
}) {
  const stub = action && !torn;
  const plainFoot = torn ? "torn" : "whole";
  return (
    <Ticket>
      <TicketBody foot={stub ? "stub" : plainFoot}>
        <SheetHero mark={mark} />
        <TicketHeading title={title}>
          <p className="text-pretty">{description}</p>
        </TicketHeading>
      </TicketBody>
      {stub && <TicketStub>{action}</TicketStub>}
      {torn && action && <div className="mt-4">{action}</div>}
    </Ticket>
  );
}
