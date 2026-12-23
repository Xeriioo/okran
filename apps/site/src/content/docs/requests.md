---
title: Ask for files
description: Make a link that lets someone send you files, without giving them an account.
---

A request link is the reverse of a share: you send the link, the other person sends files, and only you can open what arrives. You need an account. The sender does not, even when anonymous uploads are off.

![The files received through four request links](../../assets/received.png)

## Create a request link

Signed in, choose "Receive" on the upload page, or "New link" under Received files. Give it a title that says what you need, then optionally:

- a message with more detail
- how long it takes files (7 days by default, 90 at most)
- the largest file and the file types accepted
- a list of the items you expect (up to 30), which the sender fills one by one
- a password (at least 4 characters)

The link looks like `https://share.example.com/r/CODE`. Send it, by mail straight from the result screen if the instance is set up for it.

From a shell:

```sh
okran request new "Signed contract" --item "Contract" --item "ID" --accept pdf,jpg --expires 14d
```

`okran` can also cap how many times the link can be used, with `--max-answers`.

## Sending files to a request

Open the link, give your name, pick the files and send. You can send more later while the link is open. Or:

```sh
okran send --to https://share.example.com/r/CODE --from "Ada" contract.pdf
```

Deliveries are not end-to-end encrypted.

## Where deliveries arrive

Under Received files, grouped by link. Each delivery shows who sent it, and each link shows which expected items are still missing. If the instance can send mail and your address is confirmed, you also get a message when something arrives.

Delivered files count against your [quota](/docs/users#quotas) and follow your file size limit.

A delivery is private to you. To pass it on, use "Allow anyone with the link" on it, or:

```sh
okran edit <share> --publish
```

## Close a link

Close it to stop new deliveries, and reopen it later if needed. Deleting a link keeps what you already received.

```sh
okran request ls
okran request close <link>
okran request open <link>
okran request rm <link>
```
