---
title: Email
description: Connect an SMTP relay for password resets, sign-up confirmation, invitations and notifications.
---

Mail is off until you set it up. Okran is not a mail server: it needs an SMTP relay, such as your provider's or a transactional mail service.

## Set it up

In the panel, under Settings, Email. Or in the environment:

```sh
OKRAN_MAIL__HOST=smtp.example.com
OKRAN_MAIL__PORT=587
OKRAN_MAIL__USERNAME=okran@example.com
OKRAN_MAIL__PASSWORD=...
OKRAN_MAIL__FROM=okran@example.com
OKRAN_MAIL__PUBLIC_URL=https://share.example.com
```

`mail.host`, `mail.from` and `mail.public_url` go together: set all three or none, or the server refuses the configuration. `mail.public_url` is the start of the links in messages, usually the same as `server.public_url`.

`mail.tls` is `auto` by default: TLS from the start on port 465, STARTTLS on any other port. `starttls` and `implicit` force one of the two. `none` sends without encryption and only works if the relay's address is private or loopback.

## What it turns on

| Mail | Sent to | Setting |
| --- | --- | --- |
| Sign-up confirmation | the address signing up | `mail.registration_ttl_hours` (24) |
| Password reset | the account's address | `mail.reset_ttl_minutes` (30) |
| Address verification | the account's address | `mail.registration_ttl_hours` |
| Files arrived on a request link | the link's owner | `mail.deposit_notices` |
| Comments and approvals | the share's owner | `mail.review_notices` |
| A share or request link | addresses the sender types | `mail.invitations` |

The last three only work for accounts with a confirmed address. The first administrator's address is `admin@localhost.invalid`: change it on your account page and confirm it.

- With mail set up, a new account is created when the person follows the confirmation link.
- An account can mail links to 60 addresses a day. Someone who has not opened or answered gets one reminder the day before the link ends.
- Arrival notices are sent once per delivery, at most 6 an hour for one request link.
- Comment notices go out 5 minutes after the first comment, with all of them in one message.

Without mail, reset a forgotten password from the server with [`reset-password`](/docs/server-cli#reset-password).

Who received what is covered in [the privacy notes](/docs/internals/privacy).
