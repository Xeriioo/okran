import { Link } from "@tanstack/react-router";
import { Button, buttonVariants } from "@tessera/ui/components/button";
import { RotateCcw } from "lucide-react";

import { AnimatedQRCode } from "@/components/animated-qr-code";
import { MailLink } from "@/components/mail-link";
import { Panel, PanelBase, PanelHeading, PanelTop } from "@/components/panel";
import type { FileRequest } from "@/hooks/use-requests";
import { expiryLabel } from "@/lib/expiry-label";
import * as m from "@/paraglide/messages";

import { HandOver } from "./hand-over";

/** A request link that was just made, ready to be handed over. */
export function RequestResult({
  onReset,
  request,
}: {
  onReset: () => void;
  request: FileRequest;
}) {
  const url = new URL(request.path, window.location.origin).toString();
  return (
    <Panel>
      <PanelTop>
        <div className="flex justify-center pt-8" data-tile-hero>
          {/* Dark on white in dark mode too: some scanners cannot read an inverted one */}
          <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-foreground/8">
            <AnimatedQRCode size={168} value={url} />
          </div>
        </div>
        <PanelHeading message={request.message} title={request.title}>
          <p>{expiryLabel(request.expires_at)}</p>
        </PanelHeading>
      </PanelTop>
      <PanelBase>
        <p
          className="truncate pt-1 pb-1.5 text-center font-mono text-muted-foreground text-xs"
          title={url}
        >
          {url}
        </p>
        <HandOver title={request.title} url={url} />
        <MailLink link={{ code: request.code, kind: "request" }} />
      </PanelBase>
      <div
        className="mt-3 flex items-center justify-between gap-2"
        data-calm-sea
      >
        <Button
          className="h-10"
          onClick={onReset}
          type="button"
          variant="ghost"
        >
          <RotateCcw />
          {m.request_another()}
        </Button>
        <Link
          className={buttonVariants({
            className: "h-10 text-muted-foreground",
            variant: "ghost",
          })}
          search={{ page: 1, request: request.code }}
          to="/received"
        >
          {m.received_title()}
        </Link>
      </div>
    </Panel>
  );
}
