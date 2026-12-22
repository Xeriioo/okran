import type { components } from "@tessera/api/schema";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useState } from "react";

import { useShareTicket } from "@/hooks/use-share";
import { buildTransferUrl } from "@/lib/api/share";
import * as m from "@/paraglide/messages";
import { SheetHero } from "@/routes/_site/-components/file-sheet";
import { StubButton } from "@/routes/_site/-components/stub-button";
import {
  Ticket,
  TicketBody,
  TicketHeading,
  TicketStub,
} from "@/routes/_site/-components/ticket";

import { OneTimeNotice } from "./one-time-notice";
import { ShareTerms } from "./share-terms";

type PublicShare = components["schemas"]["PublicShareResponse"];

/**
 * A link share only lands here with a password or a retrieval limit; otherwise the
 * server answers with a 302.
 *
 * No ticket is fetched and `/raw` is not read to show the destination: both spend a
 * retrieval, and a crawler such as Discord's unfurling the URL would use up a one-time
 * link. So a limited link is spent only when someone presses "Go". With a password,
 * typing it was the intent, so unlocking redirects straight away.
 */
export function LinkShare({
  code,
  data,
  password,
}: {
  code: string;
  data: PublicShare;
  password?: string;
}) {
  const [requested, setRequested] = useState(data.has_password);
  const ticket = useShareTicket(code, password, requested);

  useEffect(() => {
    if (ticket.data) {
      window.location.href = buildTransferUrl(
        code,
        "download",
        ticket.data.ticket
      );
    }
  }, [ticket.data, code]);

  const going = ticket.isFetching || ticket.isSuccess;

  // After a failure the query is still enabled, so setting it again does not refetch.
  const handleGo = () => {
    if (requested) {
      ticket.refetch();
      return;
    }
    setRequested(true);
  };

  return (
    <Ticket>
      <TicketBody>
        <SheetHero mark="link" />
        <TicketHeading title={data.title || m.share_link_title()}>
          <p>{m.share_link_description()}</p>
        </TicketHeading>
      </TicketBody>
      <TicketStub>
        {data.uses_remaining === 1 && (
          <OneTimeNotice>{m.share_one_time_text()}</OneTimeNotice>
        )}
        <StubButton
          disabled={going}
          icon={<ArrowUpRight />}
          label={going ? m.share_link_redirecting() : m.share_link_go()}
          onClick={handleGo}
        />
        <ShareTerms
          expiresAt={data.expires_at}
          usesRemaining={data.uses_remaining}
        />
      </TicketStub>
    </Ticket>
  );
}
