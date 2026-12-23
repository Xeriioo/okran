---
title: Share something
description: Send files, folders, code, notes and links, and decide who can open them and for how long.
---

Open your instance, add what you want to share, and copy the link you get back. The link looks like `https://share.example.com/s/CODE`. Anyone who has it can open it, so send it the way you would send the content.

You may need to sign in first: the operator decides whether anonymous uploads are allowed.

To share from a shell, see [terminal](/docs/terminal).

![A share of photos, as its recipient sees it](../../assets/share.png)

## Files and folders

Drop files on the page, paste them, or choose them. Choose a folder to send everything in it. Several files become one link with a list; the recipient takes one file or downloads all of them as a ZIP.

The page shows the largest file the instance accepts. That limit applies to each file.

Images, PDFs, video, audio and text can be previewed on the share page. JPEG, PNG and WebP photos have their location and camera details removed before they are sent, unless you turn on "Keep photo location and camera info".

If you installed the web app on a phone, it also appears in the system share menu.

## Code and notes

On the Code tab, paste or type text and send it. A language is picked for highlighting and you can change it. The recipient reads it on the page or downloads it as a file.

## Short links

On the Link tab, paste a long address and choose "Shorten link". Whoever opens the short link sees that it leads to another website and clicks through.

## Lifetime

Choose "Expires in" before or after sending. Unless the operator changed it, a share lasts 7 days and can last up to 30.

"Burn after reading" lets the link be opened once. Opening a note, or downloading a file, uses it up.

Once a share expires or is used up, nobody can open it and its files are removed from the server within the hour. For a week after that, its link says that the share is gone.

For files that should stay and change over time, use a [space](/docs/collaborate#spaces).

## Password

Set a password on the share and send it separately from the link. It needs at least 4 characters. The server checks it before serving anything.

A password controls who the server answers. To stop the server from reading the content as well, use [end-to-end encryption](/docs/encryption).

## After sending

The result screen lets you copy the link, show it as a QR code, change its expiry and password, or delete it.

- With a password set, you can also give the link a readable name such as `/s/holidays` (3 to 48 lower case letters, digits and hyphens).
- If the instance can send mail and your address is confirmed, you can send the link to email addresses from there. Each shows as sent, opened or downloaded, and gets one reminder the day before the link expires.

Signed in, your shares are listed under My shares, on every device. Without an account, the browser you uploaded from remembers them on the home page. Clearing its data, or using another browser, loses the ability to change or delete them; they still expire on time.

## Downloading

Open the link and choose Download. An interrupted download can be resumed, and resuming does not use up another download.

If someone gave you only a code, enter it at `https://share.example.com/s`.

## Interrupted uploads

The web app sends each file in one request: if the connection drops, send it again. For large files on a poor line use [`okran send`](/docs/terminal#send), which picks up where it stopped when you run the same command again.
