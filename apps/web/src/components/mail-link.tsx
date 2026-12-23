import {
  IconAlertCircle,
  IconCheck,
  IconEye,
  IconMail,
  IconReload,
} from "@tabler/icons-react";
import { useSession } from "@tessera/auth/hooks";
import { Button } from "@tessera/ui/components/button";
import { toast } from "@tessera/ui/components/toast";
import { cn } from "@tessera/ui/lib/utils";
import { useState } from "react";

import { useCapabilities } from "@/hooks/use-capabilities";
import { useMailLink, useRecipients } from "@/hooks/use-recipients";
import type { MailedLink, Recipient } from "@/hooks/use-recipients";
import { apiErrorMessage } from "@/lib/api-error";
import { timeSince } from "@/lib/expiry-label";
import * as m from "@/paraglide/messages";

/** People paste addresses with whatever stood between them. */
function addressesIn(text: string): string[] {
  return text.split(/[\s,;]+/u).filter(Boolean);
}

/**
 * Sends a link to people by mail, and lists who opened it. Shows nothing where
 * the instance does not mail links, or to somebody without an account.
 */
export function MailLink({
  className,
  link,
}: {
  className?: string;
  link: MailedLink;
}) {
  const session = useSession();
  const { data: capabilities } = useCapabilities();
  const offered = Boolean(session.data && capabilities?.invitations);
  const recipients = useRecipients(link, offered);
  const mail = useMailLink(link);
  const [text, setText] = useState("");
  const addresses = addressesIn(text);

  if (!offered) {
    return null;
  }

  const send = (emails: string[]) =>
    mail.mutate(emails, {
      onError: (error) =>
        toast.add({
          description: apiErrorMessage(error, m.common_try_again()),
          title: m.mail_link_failed(),
          type: "error",
        }),
      onSuccess: () => setText(""),
    });

  const rows = recipients.data ?? [];
  return (
    <div className={cn("flex min-w-0 flex-col gap-3", className)}>
      <form
        className="flex h-10 items-center gap-1 rounded-xl border bg-transparent pr-1 pl-3 transition-colors focus-within:border-ring"
        onSubmit={(event) => {
          event.preventDefault();
          if (addresses.length > 0 && !mail.isPending) {
            send(addresses);
          }
        }}
      >
        <IconMail
          aria-hidden="true"
          className="size-4.5 shrink-0 text-muted-foreground"
          stroke={1.6}
        />
        {/* 16px on a phone: iOS zooms the page into anything smaller */}
        <input
          aria-label={m.mail_link_label()}
          autoCapitalize="none"
          autoComplete="off"
          className="h-full min-w-0 flex-1 bg-transparent px-1.5 text-base outline-none placeholder:text-muted-foreground sm:text-sm"
          inputMode="email"
          onChange={(event) => setText(event.target.value)}
          placeholder={m.mail_link_placeholder()}
          spellCheck={false}
          value={text}
        />
        <Button
          className="h-8 rounded-lg px-3"
          disabled={addresses.length === 0 || mail.isPending}
          type="submit"
          variant={addresses.length === 0 ? "ghost" : "default"}
        >
          {mail.isPending ? m.mail_link_sending() : m.mail_link_send()}
        </Button>
      </form>
      {rows.length > 0 && (
        <>
          <ul className="flex flex-col gap-1.5">
            {rows.map((row) => (
              <RecipientRow
                key={row.email}
                kind={link.kind}
                onRetry={() => send([row.email])}
                pending={mail.isPending}
                row={row}
              />
            ))}
          </ul>
          <p className="text-pretty text-muted-foreground text-xs leading-relaxed">
            {link.kind === "share"
              ? m.mail_link_reminder_share()
              : m.mail_link_reminder_request()}
          </p>
        </>
      )}
    </div>
  );
}

function RecipientRow({
  kind,
  onRetry,
  pending,
  row,
}: {
  kind: MailedLink["kind"];
  onRetry: () => void;
  pending: boolean;
  row: Recipient;
}) {
  return (
    <li className="flex min-h-7 min-w-0 items-center justify-between gap-3 text-sm">
      <span className="min-w-0 truncate" title={row.email}>
        {row.email}
      </span>
      {row.sent_at ? (
        <Reached kind={kind} row={row} sentAt={row.sent_at} />
      ) : (
        <span className="flex shrink-0 items-center gap-1.5 text-destructive">
          <IconAlertCircle aria-hidden="true" size={15} stroke={1.8} />
          {m.mail_link_state_refused()}
          <Button
            aria-label={m.mail_link_retry_aria({ email: row.email })}
            disabled={pending}
            onClick={onRetry}
            size="icon-sm"
            title={m.upload_retry()}
            type="button"
            variant="ghost"
          >
            <IconReload />
          </Button>
        </span>
      )}
    </li>
  );
}

/** The furthest they got, and when. */
function Reached({
  kind,
  row,
  sentAt,
}: {
  kind: MailedLink["kind"];
  row: Recipient;
  sentAt: string;
}) {
  if (row.done_at) {
    return (
      <span
        className="flex shrink-0 items-center gap-1.5 text-success"
        title={timeSince(row.done_at)}
      >
        <IconCheck aria-hidden="true" size={15} stroke={2} />
        {kind === "share"
          ? m.mail_link_state_downloaded()
          : m.mail_link_state_answered()}
      </span>
    );
  }
  if (row.opened_at) {
    return (
      <span
        className="flex shrink-0 items-center gap-1.5"
        title={timeSince(row.opened_at)}
      >
        <IconEye aria-hidden="true" size={15} stroke={1.8} />
        {m.mail_link_state_opened()}
      </span>
    );
  }
  return (
    <span className="shrink-0 text-muted-foreground tabular-nums">
      {m.mail_link_state_sent({ when: timeSince(sentAt) })}
    </span>
  );
}
