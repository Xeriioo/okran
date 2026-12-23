---
title: End-to-end encryption
description: Encrypt a share before it leaves your machine, so the server stores bytes it cannot read.
---

With end-to-end encryption your browser, or `okran`, encrypts the content before sending it. The server, its database and its storage provider only hold encrypted bytes.

It is off unless the operator turns it on with `features.encryption`.

## Make an encrypted share

On the upload page, turn on "End-to-end encryption" and send as usual. From a shell:

```sh
okran send --encrypt report.pdf
```

## The key after the `#`

The link looks like `https://share.example.com/s/CODE#KEY`. Browsers never send the part after `#` to a server, so the server sees which share is asked for and never the key.

Send the whole link. Without the part after `#` nobody can open the share, and nobody can recover it for you. Anyone who gets the whole link can read the content.

## A password instead

Turn on "Use a password as the key", or:

```sh
okran send --encrypt --password report.pdf
```

The key is then derived from the password. The link has no `#` part, so you can read the code and the password out over the phone.

- The password needs at least 12 characters.
- It cannot be changed or removed later.
- Someone who obtains the stored bytes can try passwords against them at leisure, so use a long one that you do not use anywhere else.

## What is hidden

| Hidden from the server      | Visible to the server                   |
| --------------------------- | --------------------------------------- |
| file contents and note text | the size of each file                   |
| file names and types        | how many files there are                |
| the share's title           | when it was made and when it expires    |
| a note's language           | how often it is fetched, and from where |

## Limits

- No thumbnails or content description in link previews.
- No ZIP download: files are fetched one at a time.
- No malware scanning.
- No albums, no comments and approval, no message to the recipient.
- Short links are never encrypted, and [request links](/docs/requests) do not take encrypted files.
- `okran add` cannot add files to an encrypted share.

## How far to trust it

In a browser, the code that encrypts is JavaScript sent by the same server. A dishonest operator could serve a page that leaks the key. Encryption protects what is stored, against anyone who reads the database or the bucket later, but it cannot protect you from the page itself. `okran` does not have this gap, since it does not take its code from the server.

The format is described in [the encryption notes](/docs/internals/encryption).
