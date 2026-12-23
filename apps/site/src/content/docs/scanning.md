---
title: Malware scanning
description: Check uploads with ClamAV or your own scanner before they can be downloaded.
---

Scanning is off until `scan.url` points at a scanner. Okran does not include one.

## ClamAV

Add ClamAV next to Okran in your Compose file and point Okran at it:

```yaml
services:
  okran:
    environment:
      OKRAN_SCAN__URL: clamd://clamav:3310
  clamav:
    image: clamav/clamav:latest
    restart: unless-stopped
```

Or set `scan.url` in the panel under Settings, Malware scanning.

ClamAV's `StreamMaxLength` is 100 MiB in that image. Larger files are served unscanned. To scan them, raise it in `clamd.conf`.

## Your own scanner

Set `scan.url` to an `http://` or `https://` address. Okran sends the file as the body of a `POST` and expects `200` with one of:

```json
{ "clean": true }
```

```json
{ "clean": false, "threat": "Eicar-Signature" }
```

Answer `413` for a file too large to scan. `scan.authorization`, when set, is sent as the `Authorization` header.

## What happens to an upload

Files are scanned after they are stored. Until there is a verdict the share cannot be downloaded, and being refused does not use up a retrieval. Most files take less than a second.

| Verdict | Result |
| --- | --- |
| clean | served |
| infected | the share is disabled and answers as not found; the threat's name is recorded |
| too large | served unscanned |
| scanner unreachable | served, and scanned once the scanner is back |

> **Warning.** Scanning fails open: while the scanner is down, files are served unscanned. [End-to-end encrypted](/docs/encryption) files are never scanned, so leave `features.encryption` off if everything must be.

The panel shows the state of each share, and `GET /api/v1/admin/scanner` reports whether the scanner answered last time.

More in [the scanning notes](/docs/internals/scanning).
